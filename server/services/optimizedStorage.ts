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
import { db } from "../db";

export interface IOptimizedStorage {
  // User operations (with batching support)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUsersBatch(ids: string[]): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Listing operations (optimized queries)
  createListing(listing: InsertListing): Promise<Listing>;
  getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]>;
  getListingsWithDetailsBatch(ids: string[]): Promise<ListingWithDetails[]>;
  updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing>;
  
  // Batch operations for efficiency
  createTitleSuggestionsBatch(suggestions: InsertTitleSuggestion[]): Promise<void>;
  updateMarketplaceStatusesBatch(updates: Array<{
    listingId: string;
    platform: 'olx' | 'quikr' | 'facebook';
    status: string;
    url?: string;
  }>): Promise<void>;
  
  // Message operations
  createMessage(message: InsertMessage): Promise<Message>;
  getUnreadCountsBatch(userIds: string[]): Promise<Record<string, number>>;
}

export class OptimizedStorage implements IOptimizedStorage {
  // Connection health check
  private async ensureConnection(): Promise<void> {
    try {
      await db.select().from(users).limit(1);
    } catch (error) {
      throw new Error(`Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    await this.ensureConnection();
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      return user;
    } catch (error) {
      console.error("Error in getUser:", error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    await this.ensureConnection();
    try {
      const [user] = await db.select().from(users).where(eq(users.email, email));
      return user;
    } catch (error) {
      console.error("Error in getUserByEmail:", error);
      return undefined;
    }
  }

  async getUsersBatch(ids: string[]): Promise<User[]> {
    await this.ensureConnection();
    if (ids.length === 0) return [];
    
    try {
      // Use IN clause for efficient batch retrieval
      const batchUsers = await db.select()
        .from(users)
        .where(
          or(...ids.map(id => eq(users.id, id)))
        );
      return batchUsers;
    } catch (error) {
      console.error("Error in getUsersBatch:", error);
      return [];
    }
  }

  async createUser(userData: InsertUser): Promise<User> {
    await this.ensureConnection();
    try {
      const [user] = await db
        .insert(users)
        .values({
          ...userData,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();
      return user;
    } catch (error) {
      console.error("Error in createUser:", error);
      throw error;
    }
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    await this.ensureConnection();
    try {
      const [user] = await db
        .insert(users)
        .values(userData)
        .onConflictDoUpdate({
          target: users.email,
          set: {
            ...userData,
            updatedAt: new Date(),
          },
        })
        .returning();
      return user;
    } catch (error) {
      console.error("Error in upsertUser:", error);
      throw error;
    }
  }

  // Listing operations
  async createListing(listing: InsertListing): Promise<Listing> {
    await this.ensureConnection();
    try {
      const listingData = {
        ...listing,
        // Ensure all required fields have proper defaults
        category: listing.category || 'General',
        additionalImages: listing.additionalImages || [],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      
      const [newListing] = await db
        .insert(listings)
        .values(listingData)
        .returning();
      return newListing;
    } catch (error) {
      console.error("Error in createListing:", error);
      throw error;
    }
  }

  async getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]> {
    await this.ensureConnection();
    try {
      // Single query with join for better performance
      const result = await db
        .select({
          listing: listings,
          suggestion: {
            id: titleSuggestions.id,
            title: titleSuggestions.title,
            listingId: titleSuggestions.listingId,
            confidence: titleSuggestions.confidence,
            isSelected: titleSuggestions.isSelected,
          }
        })
        .from(listings)
        .leftJoin(titleSuggestions, eq(listings.id, titleSuggestions.listingId))
        .where(eq(listings.userId, userId))
        .orderBy(desc(listings.createdAt));

      // Group suggestions by listing
      const listingsMap = new Map<string, ListingWithSuggestions>();
      
      for (const row of result) {
        const listingId = row.listing.id;
        
        if (!listingsMap.has(listingId)) {
          listingsMap.set(listingId, {
            ...row.listing,
            titleSuggestions: []
          });
        }
        
        if (row.suggestion.id) {
          listingsMap.get(listingId)!.titleSuggestions.push(row.suggestion);
        }
      }
      
      return Array.from(listingsMap.values());
    } catch (error) {
      console.error("Error in getListingsByUserId:", error);
      return [];
    }
  }

  async getListingsWithDetailsBatch(ids: string[]): Promise<ListingWithDetails[]> {
    await this.ensureConnection();
    if (ids.length === 0) return [];
    
    try {
      // Batch query for multiple listings with all related data
      const [listingsData, suggestionsData, postingsData] = await Promise.all([
        db.select().from(listings).where(or(...ids.map(id => eq(listings.id, id)))),
        db.select().from(titleSuggestions).where(or(...ids.map(id => eq(titleSuggestions.listingId, id)))),
        db.select().from(marketplacePostings).where(or(...ids.map(id => eq(marketplacePostings.listingId, id))))
      ]);

      // Group data by listing ID
      const suggestionsMap = new Map<string, any[]>();
      const postingsMap = new Map<string, any[]>();
      
      suggestionsData.forEach(suggestion => {
        if (!suggestionsMap.has(suggestion.listingId)) {
          suggestionsMap.set(suggestion.listingId, []);
        }
        suggestionsMap.get(suggestion.listingId)!.push(suggestion);
      });
      
      postingsData.forEach(posting => {
        if (!postingsMap.has(posting.listingId)) {
          postingsMap.set(posting.listingId, []);
        }
        postingsMap.get(posting.listingId)!.push(posting);
      });

      return listingsData.map(listing => ({
        ...listing,
        titleSuggestions: suggestionsMap.get(listing.id) || [],
        marketplacePostings: postingsMap.get(listing.id) || []
      }));
    } catch (error) {
      console.error("Error in getListingsWithDetailsBatch:", error);
      return [];
    }
  }

  async updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing> {
    await this.ensureConnection();
    try {
      const [updatedListing] = await db
        .update(listings)
        .set({
          ...updates,
          updatedAt: new Date(),
        })
        .where(eq(listings.id, id))
        .returning();
      return updatedListing;
    } catch (error) {
      console.error("Error in updateListing:", error);
      throw error;
    }
  }

  // Batch operations
  async createTitleSuggestionsBatch(suggestions: InsertTitleSuggestion[]): Promise<void> {
    await this.ensureConnection();
    if (suggestions.length === 0) return;
    
    try {
      await db.insert(titleSuggestions).values(suggestions);
    } catch (error) {
      console.error("Error in createTitleSuggestionsBatch:", error);
      throw error;
    }
  }

  async updateMarketplaceStatusesBatch(updates: Array<{
    listingId: string;
    platform: 'olx' | 'quikr' | 'facebook';
    status: string;
    url?: string;
  }>): Promise<void> {
    await this.ensureConnection();
    if (updates.length === 0) return;

    try {
      // Use transaction for batch updates
      await db.transaction(async (tx) => {
        for (const update of updates) {
          await tx
            .update(listings)
            .set({
              [`${update.platform}Status`]: update.status,
              [`${update.platform}Url`]: update.url,
              updatedAt: new Date(),
            })
            .where(eq(listings.id, update.listingId));
        }
      });
    } catch (error) {
      console.error("Error in updateMarketplaceStatusesBatch:", error);
      throw error;
    }
  }

  // Message operations
  async createMessage(message: InsertMessage): Promise<Message> {
    await this.ensureConnection();
    try {
      const [newMessage] = await db
        .insert(messages)
        .values({
          ...message,
          createdAt: new Date(),
        })
        .returning();
      return newMessage;
    } catch (error) {
      console.error("Error in createMessage:", error);
      throw error;
    }
  }

  async getUnreadCountsBatch(userIds: string[]): Promise<Record<string, number>> {
    await this.ensureConnection();
    if (userIds.length === 0) return {};
    
    try {
      // Efficient batch query for unread counts
      const result = await db
        .select({
          toUserId: messages.toUserId,
          count: 'count(*) as count'
        })
        .from(messages)
        .where(
          and(
            or(...userIds.map(id => eq(messages.toUserId, id))),
            eq(messages.isRead, false)
          )
        )
        .groupBy(messages.toUserId);

      const countsMap: Record<string, number> = {};
      userIds.forEach(id => countsMap[id] = 0);
      result.forEach((row: any) => {
        countsMap[row.toUserId] = parseInt(row.count);
      });
      
      return countsMap;
    } catch (error) {
      console.error("Error in getUnreadCountsBatch:", error);
      return {};
    }
  }
}

export const optimizedStorage = new OptimizedStorage();