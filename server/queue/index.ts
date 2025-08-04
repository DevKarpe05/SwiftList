import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { BotRegistry } from '../bots';
import { storage } from '../storage';

// Redis connection
const redis = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null, // Required by BullMQ
  lazyConnect: true,
});

// Create queue for cross-posting jobs
export const crosspostQueue = new Queue('crosspost', {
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

// Worker to process cross-posting jobs
export const crosspostWorker = new Worker(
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
    concurrency: 2, // Process up to 2 jobs simultaneously
  }
);

// Queue job for posting to marketplace
export async function queueMarketplacePost(
  listingId: string, 
  platform: 'olx' | 'quikr' | 'facebook', 
  postId: string
) {
  const job = await crosspostQueue.add('post', {
    listingId,
    platform,
    postId,
  });
  
  console.log(`Queued ${platform} post job ${job.id} for listing ${listingId}`);
  return job;
}

// Retry failed job
export async function retryMarketplacePost(postId: string) {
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

// Setup event listeners
crosspostWorker.on('completed', (job) => {
  console.log(`Job ${job.id} completed successfully`);
});

crosspostWorker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

crosspostWorker.on('error', (err) => {
  console.error('Worker error:', err);
});

export { redis };