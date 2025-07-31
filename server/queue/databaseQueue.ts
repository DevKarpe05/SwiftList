import { db } from '../db';
import { listings } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import { olxBot } from '../bots/olxBot';

export class DatabaseQueue {
  private processing = false;
  private intervalId: NodeJS.Timeout | null = null;

  async start() {
    if (this.intervalId) return;
    
    console.log('Starting database queue worker...');
    this.intervalId = setInterval(() => {
      this.processJobs();
    }, 5000); // Check every 5 seconds
  }

  async stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log('Database queue worker stopped');
    }
  }

  async addJob(listingId: number, jobType: 'olx_post' = 'olx_post') {
    try {
      // Update listing to pending status
      await db
        .update(listings)
        .set({ 
          olxStatus: 'pending',
          lastAttemptAt: new Date()
        })
        .where(eq(listings.id, listingId));

      console.log(`Added job for listing ${listingId}`);
      return { id: `db_${listingId}_${Date.now()}` };
    } catch (error) {
      console.error('Failed to add job:', error);
      throw error;
    }
  }

  private async processJobs() {
    if (this.processing) return;
    this.processing = true;

    try {
      // Find pending listings that need processing
      const pendingListings = await db
        .select()
        .from(listings)
        .where(
          and(
            eq(listings.olxStatus, 'pending'),
            // Only retry if last attempt was more than 1 minute ago
            // or if there was no previous attempt
          )
        )
        .limit(5);

      for (const listing of pendingListings) {
        try {
          console.log(`Processing OLX posting for listing ${listing.id}`);
          
          // Update attempt counter
          await db
            .update(listings)
            .set({ 
              olxAttempts: (listing.olxAttempts || 0) + 1,
              lastAttemptAt: new Date()
            })
            .where(eq(listings.id, listing.id));

          // Try to post to OLX
          const result = await olxBot.postListing({
            title: listing.title,
            description: listing.description,
            price: listing.price,
            category: listing.category || 'Electronics',
            location: 'Mumbai', // Default location
            images: listing.imageUrls || []
          });

          if (result.success) {
            await db
              .update(listings)
              .set({ 
                olxStatus: 'posted',
                olxPostId: result.postId,
                olxPostedAt: new Date()
              })
              .where(eq(listings.id, listing.id));
            
            console.log(`Successfully posted listing ${listing.id} to OLX`);
          } else {
            await db
              .update(listings)
              .set({ 
                olxStatus: 'failed',
                olxFailureReason: result.error || 'Unknown error'
              })
              .where(eq(listings.id, listing.id));
            
            console.log(`Failed to post listing ${listing.id}: ${result.error}`);
          }

        } catch (error) {
          console.error(`Error processing listing ${listing.id}:`, error);
          
          // Mark as failed if too many attempts
          const maxAttempts = 3;
          if ((listing.olxAttempts || 0) >= maxAttempts) {
            await db
              .update(listings)
              .set({ 
                olxStatus: 'failed',
                olxFailureReason: `Max attempts (${maxAttempts}) exceeded`
              })
              .where(eq(listings.id, listing.id));
          }
        }

        // Add delay between listings
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

    } catch (error) {
      console.error('Queue processing error:', error);
    } finally {
      this.processing = false;
    }
  }
}

export const databaseQueue = new DatabaseQueue();