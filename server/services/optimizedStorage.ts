import {
  users,
  listings,
  titleSuggestions,
  listingCreationLogs,
  messages,
  marketplacePostings,
  type User,
  type InsertUser,
  type UpsertUser,
  type Listing,
  type InsertListing,
  type ListingWithSuggestions,
  type ListingWithDetails,
  type InsertTitleSuggestion,
  type InsertListingCreationLog,
  type ListingCreationLog,
  type InsertMessage,
  type Message,
  type MessageWithUsers,
  type InsertMarketplacePosting,
  type MarketplacePosting,
} from "@shared/schema";
import { eq, desc, and, or } from "drizzle-orm";

// Import db with optimized connection handling
let db: any = null;
let dbConnected = false;

async function initializeDb() {
  try {
    const dbModule = await import("../db");
    db = dbModule.db;
    dbConnected = true;
    console.log("✅ Optimized storage database connection established");
  } catch (error) {
    console.error("❌ Optimized storage database connection failed:", error);
    throw new Error("Database connection required for optimized operations");
  }
}

// Initialize database on module load
initializeDb().catch(console.error);

// Interface for optimized storage operations
export interface IOptimizedStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUser(userId: string, updateData: Partial<InsertUser>): Promise<User>;
  
  // Optimized listing operations
  createListingBatch(data: {
    listing: InsertListing;
    titleSuggestions?: InsertTitleSuggestion[];
    creationLog?: InsertListingCreationLog;
  }): Promise<Listing>;
  
  getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]>;
  getListing(id: string): Promise<ListingWithSuggestions | undefined>;
  getListingWithDetails(id: string): Promise<ListingWithDetails | undefined>;
  updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing>;
  deleteListing(id: string): Promise<void>;
  getAllListingsWithDetails(): Promise<ListingWithDetails[]>;
  
  // Message operations
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByUserId(userId: string): Promise<MessageWithUsers[]>;
  getMessagesBetweenUsers(userId1: string, userId2: string): Promise<MessageWithUsers[]>;
  markMessageAsRead(messageId: string): Promise<void>;
  getUnreadMessagesCount(userId: string): Promise<number>;
  
  // Marketplace posting operations
  createMarketplacePosting(posting: InsertMarketplacePosting): Promise<MarketplacePosting>;
  updateMarketplacePosting(postingId: string, updates: Partial<InsertMarketplacePosting>): Promise<MarketplacePosting>;
  getMarketplacePostingsByListing(listingId: string): Promise<MarketplacePosting[]>;
  updateMarketplacePostingStatus(
    listingId: string,
    marketplace: 'olx' | 'quikr' | 'facebook',
    status: 'pending' | 'posted' | 'failed' | 'removed',
    adminId?: string,
    postingUrl?: string,
    failureReason?: string
  ): Promise<void>;
  
  // Legacy marketplace operations (for backward compatibility)
  updateListingStatus(
    listingId: string, 
    platform: 'olx' | 'quikr' | 'facebook', 
    status: 'pending' | 'posted' | 'failed' | 'pending_human',
    url?: string,
    failureCode?: string,
    failureReason?: string
  ): Promise<void>;

  // Stats operations
  getUserStats(userId: string): Promise<{
    totalListings: number;
    activeListings: number;
    pendingListings: number;
    totalValue: number;
  }>;

  // Admin logging operations
  getAllListingCreationLogs(): Promise<(ListingCreationLog & { user: User })[]>;
}

export class OptimizedStorageService implements IOptimizedStorage {
  
  private async ensureConnection() {
    if (!db || !dbConnected) {
      throw new Error("Database connection required for optimized operations");
    }
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    await this.ensureConnection();
    try {
      const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return result[0];
    } catch (error) {
      console.error("Database error in getUser:", error);
      throw error;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    await this.ensureConnection();
    try {
      const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
      return result[0];
    } catch (error) {
      console.error("Database error in getUserByEmail:", error);
      throw error;
    }
  }

  async getAllUsers(): Promise<User[]> {
    await this.ensureConnection();
    try {
      return await db.select().from(users).orderBy(desc(users.createdAt));
    } catch (error) {
      console.error("Database error in getAllUsers:", error);
      throw error;
    }
  }

  async createUser(user: InsertUser): Promise<User> {
    await this.ensureConnection();
    try {
      const [newUser] = await db.insert(users).values(user).returning();
      return newUser;
    } catch (error) {
      console.error("Database error in createUser:", error);
      throw error;
    }
  }

  async upsertUser(user: UpsertUser): Promise<User> {
    await this.ensureConnection();
    try {
      const existingUser = user.email ? await this.getUserByEmail(user.email) : null;
      
      if (existingUser) {
        const [updatedUser] = await db
          .update(users)
          .set({
            firstName: user.firstName || existingUser.firstName,
            lastName: user.lastName || existingUser.lastName,
            profileImageUrl: user.profileImageUrl || existingUser.profileImageUrl,
            authProvider: user.authProvider || existingUser.authProvider,
            providerId: user.providerId || existingUser.providerId,
            updatedAt: new Date(),
          })
          .where(eq(users.id, existingUser.id))
          .returning();
        return updatedUser;
      } else {
        const [newUser] = await db.insert(users).values(user).returning();
        return newUser;
      }
    } catch (error) {
      console.error("Database error in upsertUser:", error);
      throw error;
    }
  }

  async updateUser(userId: string, updateData: Partial<InsertUser>): Promise<User> {
    await this.ensureConnection();
    try {
      const [user] = await db
        .update(users)
        .set({
          ...updateData,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();
      return user;
    } catch (error) {
      console.error("Database error in updateUser:", error);
      throw error;
    }
  }

  // Optimized listing operations
  async createListingBatch(data: {
    listing: InsertListing;
    titleSuggestions?: InsertTitleSuggestion[];
    creationLog?: InsertListingCreationLog;
  }): Promise<Listing> {
    await this.ensureConnection();

    try {
      console.log('🚀 Starting optimized batch listing creation...');
      const startTime = Date.now();

      return await db.transaction(async (tx: any) => {
        
        // 1. Create the main listing
        const [newListing] = await tx
          .insert(listings)
          .values(data.listing)
          .returning();

        console.log(`✓ Listing created: ${newListing.id}`);

        // 2. Create title suggestions if provided
        if (data.titleSuggestions && data.titleSuggestions.length > 0) {
          const suggestionsWithListingId = data.titleSuggestions.map(suggestion => ({
            ...suggestion,
            listingId: newListing.id
          }));

          await tx.insert(titleSuggestions).values(suggestionsWithListingId);
          console.log(`✓ Title suggestions created: ${suggestionsWithListingId.length} items`);
        }

        // 3. Create creation log for admin review if provided
        if (data.creationLog) {
          const logWithListingId = {
            ...data.creationLog,
            listingId: newListing.id
          };

          await tx.insert(listingCreationLogs).values(logWithListingId);
          console.log(`✓ Creation log saved for admin review`);
        }

        const endTime = Date.now();
        console.log(`✅ Batch listing creation completed in ${endTime - startTime}ms`);
        
        return newListing;
      });

    } catch (error) {
      console.error("❌ Batch listing creation failed:", error);
      throw new Error(`Failed to create listing: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]> {
    await this.ensureConnection();
    try {
      const userListings = await db
        .select()
        .from(listings)
        .where(eq(listings.userId, userId))
        .orderBy(desc(listings.createdAt));

      // Fetch title suggestions for all listings in parallel
      const listingsWithSuggestions = await Promise.all(
        userListings.map(async (listing: any) => {
          const suggestions = await db
            .select()
            .from(titleSuggestions)
            .where(eq(titleSuggestions.listingId, listing.id));
          
          return {
            ...listing,
            titleSuggestions: suggestions
          };
        })
      );

      return listingsWithSuggestions;
    } catch (error) {
      console.error("Database error in getListingsByUserId:", error);
      throw error;
    }
  }

  async getListing(id: string): Promise<ListingWithSuggestions | undefined> {
    await this.ensureConnection();
    try {
      const [listing] = await db.select().from(listings).where(eq(listings.id, id)).limit(1);
      if (!listing) return undefined;

      const suggestions = await db
        .select()
        .from(titleSuggestions)
        .where(eq(titleSuggestions.listingId, id));

      return {
        ...listing,
        titleSuggestions: suggestions
      };
    } catch (error) {
      console.error("Database error in getListing:", error);
      throw error;
    }
  }

  async getListingWithDetails(id: string): Promise<ListingWithDetails | undefined> {
    await this.ensureConnection();
    try {
      const [result] = await db
        .select({
          listing: listings,
          user: users,
        })
        .from(listings)
        .innerJoin(users, eq(listings.userId, users.id))
        .where(eq(listings.id, id))
        .limit(1);

      if (!result) return undefined;

      // Fetch related data in parallel
      const [suggestions, postings] = await Promise.all([
        db.select().from(titleSuggestions).where(eq(titleSuggestions.listingId, id)),
        db.select().from(marketplacePostings).where(eq(marketplacePostings.listingId, id))
      ]);

      return {
        ...result.listing,
        user: result.user,
        titleSuggestions: suggestions,
        marketplacePostings: postings,
      };
    } catch (error) {
      console.error("Database error in getListingWithDetails:", error);
      throw error;
    }
  }

  async updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing> {
    await this.ensureConnection();
    try {
      const [updatedListing] = await db
        .update(listings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(listings.id, id))
        .returning();
      return updatedListing;
    } catch (error) {
      console.error("Database error in updateListing:", error);
      throw error;
    }
  }

  async deleteListing(id: string): Promise<void> {
    await this.ensureConnection();
    try {
      await db.transaction(async (tx: any) => {
        // Delete related data first
        await tx.delete(titleSuggestions).where(eq(titleSuggestions.listingId, id));
        await tx.delete(marketplacePostings).where(eq(marketplacePostings.listingId, id));
        await tx.delete(listingCreationLogs).where(eq(listingCreationLogs.listingId, id));
        
        // Delete the listing
        await tx.delete(listings).where(eq(listings.id, id));
      });
    } catch (error) {
      console.error("Database error in deleteListing:", error);
      throw error;
    }
  }

  async getAllListingsWithDetails(): Promise<ListingWithDetails[]> {
    await this.ensureConnection();
    try {
      const results = await db
        .select({
          listing: listings,
          user: users,
        })
        .from(listings)
        .innerJoin(users, eq(listings.userId, users.id))
        .orderBy(desc(listings.createdAt));

      // Fetch related data for all listings in parallel
      const detailedListings = await Promise.all(
        results.map(async (result: any) => {
          const [suggestions, postings] = await Promise.all([
            db.select().from(titleSuggestions).where(eq(titleSuggestions.listingId, result.listing.id)),
            db.select().from(marketplacePostings).where(eq(marketplacePostings.listingId, result.listing.id))
          ]);

          return {
            ...result.listing,
            user: result.user,
            titleSuggestions: suggestions,
            marketplacePostings: postings,
          };
        })
      );

      return detailedListings;
    } catch (error) {
      console.error("Database error in getAllListingsWithDetails:", error);
      throw error;
    }
  }

  // Message operations - simplified for efficiency
  async createMessage(message: InsertMessage): Promise<Message> {
    await this.ensureConnection();
    try {
      const [newMessage] = await db.insert(messages).values(message).returning();
      return newMessage;
    } catch (error) {
      console.error("Database error in createMessage:", error);
      throw error;
    }
  }

  async getMessagesByUserId(userId: string): Promise<MessageWithUsers[]> {
    await this.ensureConnection();
    try {
      const userMessages = await db
        .select()
        .from(messages)
        .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)))
        .orderBy(desc(messages.createdAt));

      // Simple approach - fetch user details separately to avoid complex JOINs
      const messagesWithUsers = await Promise.all(
        userMessages.map(async (message: any) => {
          const [sender, receiver] = await Promise.all([
            message.senderId ? this.getUser(message.senderId) : Promise.resolve(null),
            message.receiverId ? this.getUser(message.receiverId) : Promise.resolve(null)
          ]);
          
          return {
            ...message,
            sender,
            receiver,
          };
        })
      );

      return messagesWithUsers;
    } catch (error) {
      console.error("Database error in getMessagesByUserId:", error);
      throw error;
    }
  }

  async getMessagesBetweenUsers(userId1: string, userId2: string): Promise<MessageWithUsers[]> {
    await this.ensureConnection();
    try {
      const conversationMessages = await db
        .select()
        .from(messages)
        .where(
          or(
            and(eq(messages.senderId, userId1), eq(messages.receiverId, userId2)),
            and(eq(messages.senderId, userId2), eq(messages.receiverId, userId1))
          )
        )
        .orderBy(messages.createdAt);

      const messagesWithUsers = await Promise.all(
        conversationMessages.map(async (message: any) => {
          const [sender, receiver] = await Promise.all([
            message.senderId ? this.getUser(message.senderId) : Promise.resolve(null),
            message.receiverId ? this.getUser(message.receiverId) : Promise.resolve(null)
          ]);
          
          return {
            ...message,
            sender,
            receiver,
          };
        })
      );

      return messagesWithUsers;
    } catch (error) {
      console.error("Database error in getMessagesBetweenUsers:", error);
      throw error;
    }
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    await this.ensureConnection();
    try {
      await db
        .update(messages)
        .set({ isRead: true, readAt: new Date() })
        .where(eq(messages.id, messageId));
    } catch (error) {
      console.error("Database error in markMessageAsRead:", error);
      throw error;
    }
  }

  async getUnreadMessagesCount(userId: string): Promise<number> {
    await this.ensureConnection();
    try {
      const result = await db
        .select()
        .from(messages)
        .where(and(eq(messages.receiverId, userId), eq(messages.isRead, false)));
      return result.length;
    } catch (error) {
      console.error("Database error in getUnreadMessagesCount:", error);
      return 0;
    }
  }

  // Marketplace posting operations
  async createMarketplacePosting(posting: InsertMarketplacePosting): Promise<MarketplacePosting> {
    await this.ensureConnection();
    try {
      const [newPosting] = await db
        .insert(marketplacePostings)
        .values(posting)
        .returning();
      return newPosting;
    } catch (error) {
      console.error("Database error in createMarketplacePosting:", error);
      throw error;
    }
  }

  async updateMarketplacePosting(postingId: string, updates: Partial<InsertMarketplacePosting>): Promise<MarketplacePosting> {
    await this.ensureConnection();
    try {
      const [updatedPosting] = await db
        .update(marketplacePostings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(marketplacePostings.id, postingId))
        .returning();
      return updatedPosting;
    } catch (error) {
      console.error("Database error in updateMarketplacePosting:", error);
      throw error;
    }
  }

  async getMarketplacePostingsByListing(listingId: string): Promise<MarketplacePosting[]> {
    await this.ensureConnection();
    try {
      const postings = await db
        .select()
        .from(marketplacePostings)
        .where(eq(marketplacePostings.listingId, listingId));
      
      return postings;
    } catch (error) {
      console.error("Database error in getMarketplacePostingsByListing:", error);
      return [];
    }
  }

  async updateMarketplacePostingStatus(
    listingId: string,
    marketplace: 'olx' | 'quikr' | 'facebook',
    status: 'pending' | 'posted' | 'failed' | 'removed',
    adminId?: string,
    postingUrl?: string,
    failureReason?: string
  ): Promise<void> {
    await this.ensureConnection();
    try {
      const updateData: any = {
        status,
        updatedAt: new Date(),
      };

      if (adminId) updateData.adminId = adminId;
      if (postingUrl) updateData.postingUrl = postingUrl;
      if (failureReason) updateData.failureReason = failureReason;
      if (status === 'posted') updateData.postedAt = new Date();

      await db
        .update(marketplacePostings)
        .set(updateData)
        .where(
          and(
            eq(marketplacePostings.listingId, listingId),
            eq(marketplacePostings.marketplace, marketplace)
          )
        );
    } catch (error) {
      console.error("Database error in updateMarketplacePostingStatus:", error);
      throw error;
    }
  }

  // Legacy marketplace operations (for backward compatibility)
  async updateListingStatus(
    listingId: string, 
    platform: 'olx' | 'quikr' | 'facebook', 
    status: 'pending' | 'posted' | 'failed' | 'pending_human',
    url?: string,
    failureCode?: string,
    failureReason?: string
  ): Promise<void> {
    await this.ensureConnection();
    try {
      const updateData: any = {};

      // Map platform to legacy columns
      if (platform === 'olx') {
        updateData.olxStatus = status;
        if (url) updateData.olxUrl = url;
        if (failureCode) updateData.olxFailureCode = failureCode;
        if (failureReason) updateData.olxFailureReason = failureReason;
        updateData.olxLastAttempt = new Date();
      } else if (platform === 'quikr') {
        updateData.quikrStatus = status;
        if (url) updateData.quikrUrl = url;
        if (failureCode) updateData.quikrFailureCode = failureCode;
        if (failureReason) updateData.quikrFailureReason = failureReason;
        updateData.quikrLastAttempt = new Date();
      } else if (platform === 'facebook') {
        updateData.facebookStatus = status;
        if (url) updateData.facebookUrl = url;
        if (failureCode) updateData.facebookFailureCode = failureCode;
        if (failureReason) updateData.facebookFailureReason = failureReason;
        updateData.facebookLastAttempt = new Date();
      }

      await db
        .update(listings)
        .set({ ...updateData, updatedAt: new Date() })
        .where(eq(listings.id, listingId));
    } catch (error) {
      console.error("Database error in updateListingStatus:", error);
      throw error;
    }
  }

  // Stats operations
  async getUserStats(userId: string): Promise<{
    totalListings: number;
    activeListings: number;
    pendingListings: number;
    totalValue: number;
  }> {
    await this.ensureConnection();
    try {
      const userListings = await db
        .select()
        .from(listings)
        .where(eq(listings.userId, userId));

      const totalListings = userListings.length;
      const activeListings = userListings.filter((l: any) => 
        l.olxStatus === 'posted' || l.quikrStatus === 'posted' || l.facebookStatus === 'posted'
      ).length;
      const pendingListings = userListings.filter((l: any) => 
        l.olxStatus === 'pending' || l.quikrStatus === 'pending' || l.facebookStatus === 'pending'
      ).length;
      const totalValue = userListings.reduce((sum: number, l: any) => sum + parseFloat(l.price || '0'), 0);

      return {
        totalListings,
        activeListings,
        pendingListings,
        totalValue
      };
    } catch (error) {
      console.error("Database error in getUserStats:", error);
      return { totalListings: 0, activeListings: 0, pendingListings: 0, totalValue: 0 };
    }
  }

  // Admin logging operations
  async getAllListingCreationLogs(): Promise<(ListingCreationLog & { user: User })[]> {
    await this.ensureConnection();
    try {
      const logs = await db
        .select()
        .from(listingCreationLogs)
        .innerJoin(users, eq(listingCreationLogs.userId, users.id))
        .orderBy(desc(listingCreationLogs.createdAt));
      
      return logs.map((log: any) => ({
        ...log.listing_creation_logs,
        user: log.users
      }));
    } catch (error) {
      console.error("Database error in getAllListingCreationLogs:", error);
      return [];
    }
  }
}

// Export singleton instance for reuse
export const optimizedStorage = new OptimizedStorageService();