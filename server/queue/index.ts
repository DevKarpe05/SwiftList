import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { BotRegistry } from '../bots';
import { storage } from '../storage';

// Redis connection with error handling
let redis: IORedis | null = null;
let isRedisConnected = false;

try {
  redis = new IORedis({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    maxRetriesPerRequest: null, // Required by BullMQ
    lazyConnect: true,
    connectTimeout: 5000,
  });

  redis.on('connect', () => {
    console.log('Redis connected successfully');
    isRedisConnected = true;
  });

  redis.on('error', (err) => {
    console.warn('Redis connection error:', err.message);
    isRedisConnected = false;
  });
} catch (error) {
  console.warn('Failed to initialize Redis:', error);
}

// Create queue for cross-posting jobs only if Redis is available
export let crosspostQueue: Queue | null = null;

if (redis) {
  try {
    crosspostQueue = new Queue('crosspost', {
      connection: redis,
      defaultJobOptions: {
        removeOnComplete: 10,
        removeOnFail: 50,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 60000, // Start with 1 minute delay
        },
      },
    });
  } catch (error) {
    console.warn('Failed to create BullMQ queue:', error);
  }
}

// Worker to process cross-posting jobs - only if Redis is available
export let crosspostWorker: Worker | null = null;

if (redis && crosspostQueue) {
  try {
    crosspostWorker = new Worker(
      'crosspost',
      async (job) => {
        const { listingId, platform, postId } = job.data;
        
        console.log(`Processing ${platform} post for listing ${listingId}`);
        
        try {
          // Get listing data
          const listing = await storage.getListing(listingId);
          if (!listing) {
            throw new Error(`Listing ${listingId} not found`);
          }
          
          // Get the appropriate bot
          const bot = BotRegistry[platform.toUpperCase()];
          if (!bot) {
            throw new Error(`No bot implemented for platform: ${platform}`);
          }
          
          // Construct image path from listing.imageUrl
          const imagePath = listing.imageUrl.replace(/^\/uploads\//, 'uploads/');
          const fullListing = { ...listing, imagePath };
          
          // Run the bot
          const result = await bot({ listing: fullListing, postId });
          
          if (!result.success) {
            throw new Error(result.failureReason || `${platform} posting failed`);
          }
          
          console.log(`Successfully posted to ${platform}: ${result.url}`);
          return result;
          
        } catch (error: any) {
          console.error(`Failed to post to ${platform}:`, error.message);
          throw error;
        }
      },
      {
        connection: redis,
        concurrency: 5, // Process up to 5 jobs simultaneously for better parallelism
      }
    );
  } catch (error) {
    console.warn('Failed to create BullMQ worker:', error);
  }
}

// Queue job for posting to marketplace (single platform)
export async function queueMarketplacePost(
  listingId: string, 
  platform: 'olx' | 'quikr' | 'facebook', 
  postId: string
) {
  if (!crosspostQueue) {
    console.warn(`Queue not available - simulating ${platform} post for listing ${listingId}`);
    return { id: `sim-${Date.now()}`, data: { listingId, platform, postId } };
  }
  
  const job = await crosspostQueue.add('post', {
    listingId,
    platform,
    postId,
  });
  
  console.log(`Queued ${platform} post job ${job.id} for listing ${listingId}`);
  return job;
}

// NEW: Queue jobs for posting to multiple platforms in PARALLEL
export async function queueMarketplacePostParallel(
  listingId: string, 
  platforms: ('olx' | 'quikr' | 'facebook')[] = ['olx']
): Promise<any[]> {
  if (!crosspostQueue) {
    console.warn(`Queue not available - simulating posts for listing ${listingId}`);
    return platforms.map(platform => ({ 
      id: `sim-${Date.now()}-${platform}`, 
      data: { listingId, platform, postId: `${listingId}-${platform}-${Date.now()}` } 
    }));
  }
  
  try {
    // Queue all platforms simultaneously with different priorities and delays
    const queuePromises = platforms.map((platform, index) => {
      const postId = `${listingId}-${platform}-${Date.now()}`;
      return crosspostQueue!.add('post', {
        listingId,
        platform,
        postId,
      }, {
        priority: 10 - index, // Higher priority for first platforms
        delay: index * 2000, // Stagger by 2 seconds to avoid rate limits
      });
    });
    
    const jobs = await Promise.all(queuePromises);
    console.log(`📬 Queued ${platforms.length} platforms in PARALLEL for listing ${listingId}`);
    return jobs;
  } catch (error) {
    console.error('Failed to queue parallel marketplace posting:', error);
    throw error;
  }
}

// Retry failed job
export async function retryMarketplacePost(postId: string) {
  if (!crosspostQueue) {
    console.warn(`Queue not available - cannot retry post ${postId}`);
    return false;
  }
  
  // Find the failed job and retry it
  const jobs = await crosspostQueue.getFailed();
  const job = jobs.find(j => j.data.postId === postId);
  
  if (job) {
    await job.retry();
    console.log(`Retrying job ${job.id} for post ${postId}`);
    return true;
  }
  
  return false;
}

// Setup event listeners if worker is available
if (crosspostWorker) {
  crosspostWorker.on('completed', (job) => {
    console.log(`Job ${job.id} completed successfully`);
  });

  crosspostWorker.on('failed', (job, err) => {
    console.error(`Job ${job?.id} failed:`, err.message);
  });

  crosspostWorker.on('error', (err) => {
    console.error('Worker error:', err);
  });
}

export { redis };