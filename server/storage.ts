import {
  users,
  listings,
  titleSuggestions,
  listingCreationLogs,
  messages,
  marketplacePostings,
  sales,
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
  type InsertSale,
  type Sale,
  type SaleWithDetails,
} from "@shared/schema";
import { eq, desc, and, or, isNull } from "drizzle-orm";

// Import db with optimized connection handling
let db: any = null;
let dbConnected = false;

async function initializeDb() {
  try {
    const dbModule = await import("./db");
    db = dbModule.db;
    dbConnected = true;
    console.log("✅ Database connection established");
  } catch (error) {
    console.error("❌ Database initialization failed:", error);
    throw new Error("Database connection required");
  }
}

// Initialize database on module load
initializeDb().catch(console.error);

// Interface for storage operations
export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUser(userId: string, updateData: Partial<InsertUser>): Promise<User>;
  
  // Listing operations
  createListing(listing: InsertListing): Promise<Listing>;
  getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]>;
  getListing(id: string): Promise<ListingWithSuggestions | undefined>;
  getListingWithDetails(id: string): Promise<ListingWithDetails | undefined>;
  updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing>;
  deleteListing(id: string): Promise<void>;
  getAllListingsWithDetails(): Promise<ListingWithDetails[]>;
  
  // Title suggestion operations
  createTitleSuggestions(suggestions: InsertTitleSuggestion[]): Promise<void>;
  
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

  // Sales operations
  createSale(sale: InsertSale): Promise<Sale>;
  getSalesByUserId(userId: string): Promise<SaleWithDetails[]>;
  getSalesByListingId(listingId: string): Promise<Sale[]>;
  getAllSales(): Promise<SaleWithDetails[]>;
  getPendingPayouts(): Promise<SaleWithDetails[]>;
  updateSalePayoutStatus(saleId: string, payoutData: {
    payoutStatus: 'paid';
    payoutMethod: 'upi' | 'paypal';
    payoutAmount: string;
    paidByAdminId: string;
    payoutDate: Date;
    payoutNotes?: string;
  }): Promise<Sale>;
  deleteSale(saleId: string): Promise<void>;

  // Admin logging operations
  createListingCreationLog(log: InsertListingCreationLog): Promise<void>;
  getAllListingCreationLogs(): Promise<(ListingCreationLog & { user: User })[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.

  async getUser(id: string): Promise<User | undefined> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getUser:", id);
      return undefined;
    }
    
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      return user;
    } catch (error) {
      console.error("Database error in getUser:", error);
      return undefined;
    }
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getUserByEmail:", email);
      return undefined;
    }
    
    try {
      const [user] = await db.select().from(users).where(eq(users.email, email));
      return user;
    } catch (error) {
      console.error("Database error in getUserByEmail:", error);
      return undefined;
    }
  }

  async getAllUsers(): Promise<User[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getAllUsers");
      return [];
    }
    
    try {
      const allUsers = await db.select().from(users).orderBy(users.createdAt);
      return allUsers;
    } catch (error) {
      console.error("Database error in getAllUsers:", error);
      return [];
    }
  }

  async createUser(userData: InsertUser): Promise<User> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for user creation");
    }
    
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
      console.error("Database error in createUser:", error);
      throw error;
    }
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for user upsert");
    }
    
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
      console.error("Database error in upsertUser:", error);
      throw error;
    }
  }

  async updateUser(userId: string, updateData: Partial<InsertUser>): Promise<User> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for user update");
    }
    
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

  // Listing operations - optimized
  async createListing(listing: InsertListing): Promise<Listing> {
    if (!db || !dbConnected) {
      throw new Error("Database connection required for listing creation");
    }
    
    try {
      const [newListing] = await db
        .insert(listings)
        .values(listing)
        .returning();
      return newListing;
    } catch (error) {
      console.error("Database error in createListing:", error);
      throw new Error(`Failed to create listing: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getListingsByUserId(userId: string): Promise<ListingWithSuggestions[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available, using in-memory storage for user:", userId);
      const userListings = Array.from(inMemoryStorage.listings.values())
        .filter(listing => listing.userId === userId && !listing.isSold)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      return userListings.map(listing => ({
        ...listing,
        titleSuggestions: inMemoryStorage.titleSuggestions.get(listing.id) || [],
      }));
    }
    
    try {
      const userListings = await db
        .select()
        .from(listings)
        .where(and(eq(listings.userId, userId), or(eq(listings.isSold, false), isNull(listings.isSold))))
        .orderBy(desc(listings.createdAt));

      const listingsWithSuggestions: ListingWithSuggestions[] = [];
      
      for (const listing of userListings) {
        const suggestions = await db
          .select()
          .from(titleSuggestions)
          .where(eq(titleSuggestions.listingId, listing.id));
        
        // Get marketplace postings to get the updated status from admin
        const postings = await db
          .select()
          .from(marketplacePostings)
          .where(eq(marketplacePostings.listingId, listing.id));
        
        // Create a map of marketplace statuses from postings
        const statusMap: Record<string, string> = {};
        const urlMap: Record<string, string | null> = {};
        
        postings.forEach((posting: any) => {
          if (posting.marketplace === 'olx') {
            statusMap.olxStatus = posting.status || listing.olxStatus || 'pending';
            urlMap.olxUrl = posting.postingUrl || listing.olxUrl;
          } else if (posting.marketplace === 'quikr') {
            statusMap.quikrStatus = posting.status || listing.quikrStatus || 'pending';
            urlMap.quikrUrl = posting.postingUrl || listing.quikrUrl;
          } else if (posting.marketplace === 'facebook') {
            statusMap.facebookStatus = posting.status || listing.facebookStatus || 'pending';
            urlMap.facebookUrl = posting.postingUrl || listing.facebookUrl;
          }
        });
        
        listingsWithSuggestions.push({
          ...listing,
          // Override with updated status from marketplace_postings table
          olxStatus: statusMap.olxStatus || listing.olxStatus || 'pending',
          quikrStatus: statusMap.quikrStatus || listing.quikrStatus || 'pending',
          facebookStatus: statusMap.facebookStatus || listing.facebookStatus || 'pending',
          olxUrl: urlMap.olxUrl || listing.olxUrl,
          quikrUrl: urlMap.quikrUrl || listing.quikrUrl,
          facebookUrl: urlMap.facebookUrl || listing.facebookUrl,
          titleSuggestions: suggestions,
        });
      }
      
      return listingsWithSuggestions;
    } catch (error) {
      console.error("Database error in getListingsByUserId, using in-memory fallback:", error);
      const userListings = Array.from(inMemoryStorage.listings.values())
        .filter(listing => listing.userId === userId && !listing.isSold)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      
      return userListings.map(listing => ({
        ...listing,
        titleSuggestions: inMemoryStorage.titleSuggestions.get(listing.id) || [],
      }));
    }
  }

  async getListing(id: string): Promise<ListingWithSuggestions | undefined> {
    if (!db || !dbConnected) {
      console.warn("Database not available, checking in-memory storage for listing:", id);
      const listing = inMemoryStorage.listings.get(id);
      if (!listing) return undefined;
      
      return {
        ...listing,
        titleSuggestions: inMemoryStorage.titleSuggestions.get(id) || [],
      };
    }
    
    try {
      const [listing] = await db
        .select()
        .from(listings)
        .where(eq(listings.id, id));
      
      if (!listing) return undefined;
      
      const suggestions = await db
        .select()
        .from(titleSuggestions)
        .where(eq(titleSuggestions.listingId, listing.id));
      
      return {
        ...listing,
        titleSuggestions: suggestions,
      };
    } catch (error) {
      console.error("Database error in getListing, checking in-memory storage:", error);
      const listing = inMemoryStorage.listings.get(id);
      if (!listing) return undefined;
      
      return {
        ...listing,
        titleSuggestions: inMemoryStorage.titleSuggestions.get(id) || [],
      };
    }
  }

  async updateListing(id: string, updates: Partial<InsertListing>): Promise<Listing> {
    if (!db || !dbConnected) {
      console.warn("Database not available, returning mock update for listing:", id);
      // Return a mock updated listing
      const mockListing: Listing = {
        id,
        userId: updates.userId || "mock-user",
        title: updates.title || "Mock Listing",
        description: updates.description || "Mock description",
        price: updates.price || "0",
        imageUrl: updates.imageUrl || "",
        additionalImages: updates.additionalImages || [],
        category: updates.category || null,
        condition: updates.condition || null,
        brand: updates.brand || null,
        model: updates.model || null,
        isVerified: updates.isVerified || false,
        olxStatus: "pending",
        quikrStatus: "pending",
        facebookStatus: "pending",
        olxUrl: null,
        quikrUrl: null,
        facebookUrl: null,
        olxFailureCode: null,
        olxFailureReason: null,
        quikrFailureCode: null,
        quikrFailureReason: null,
        facebookFailureCode: null,
        facebookFailureReason: null,
        olxAttempts: 0,
        quikrAttempts: 0,
        facebookAttempts: 0,
        olxLastAttempt: null,
        quikrLastAttempt: null,
        facebookLastAttempt: null,
        pricingStrategy: updates.pricingStrategy || null,
        medianPrice: updates.medianPrice || null,
        quickPrice: updates.quickPrice || null,
        maxPrice: updates.maxPrice || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return mockListing;
    }
    
    try {
      const [updatedListing] = await db
        .update(listings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(listings.id, id))
        .returning();
      return updatedListing;
    } catch (error) {
      console.error("Database error in updateListing:", error);
      // Return mock listing as fallback
      const mockListing: Listing = {
        id,
        userId: updates.userId || "mock-user",
        title: updates.title || "Mock Listing",
        description: updates.description || "Mock description",
        price: updates.price || "0",
        imageUrl: updates.imageUrl || "",
        additionalImages: updates.additionalImages || [],
        category: updates.category || null,
        condition: updates.condition || null,
        brand: updates.brand || null,
        model: updates.model || null,
        isVerified: updates.isVerified || false,
        olxStatus: "pending",
        quikrStatus: "pending",
        facebookStatus: "pending",
        olxUrl: null,
        quikrUrl: null,
        facebookUrl: null,
        olxFailureCode: null,
        olxFailureReason: null,
        quikrFailureCode: null,
        quikrFailureReason: null,
        facebookFailureCode: null,
        facebookFailureReason: null,
        olxAttempts: 0,
        quikrAttempts: 0,
        facebookAttempts: 0,
        olxLastAttempt: null,
        quikrLastAttempt: null,
        facebookLastAttempt: null,
        pricingStrategy: updates.pricingStrategy || null,
        medianPrice: updates.medianPrice || null,
        quickPrice: updates.quickPrice || null,
        maxPrice: updates.maxPrice || null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      return mockListing;
    }
  }

  async deleteListing(id: string): Promise<void> {
    if (!db || !dbConnected) {
      console.log("In-memory deleteListing:", id);
      inMemoryStorage.listings.delete(id);
      inMemoryStorage.titleSuggestions.delete(id);
      return;
    }
    
    try {
      // Delete all related records first (foreign key constraints)
      // Delete title suggestions
      await db.delete(titleSuggestions).where(eq(titleSuggestions.listingId, id));
      
      // Delete marketplace postings  
      await db.delete(marketplacePostings).where(eq(marketplacePostings.listingId, id));
      
      // Delete messages related to this listing
      await db.delete(messages).where(eq(messages.listingId, id));
      
      // Delete listing creation logs
      await db.delete(listingCreationLogs).where(eq(listingCreationLogs.listingId, id));
      
      // Finally delete the listing itself
      await db.delete(listings).where(eq(listings.id, id));
      
      console.log(`Successfully deleted listing ${id} and all related records`);
    } catch (error) {
      console.error("Database error in deleteListing, using in-memory fallback:", error);
      inMemoryStorage.listings.delete(id);
      inMemoryStorage.titleSuggestions.delete(id);
    }
  }

  // Title suggestion operations
  async createTitleSuggestions(suggestions: InsertTitleSuggestion[]): Promise<void> {
    if (!db || !dbConnected) {
      throw new Error("Database connection required for title suggestions");
    }
    
    try {
      if (suggestions.length > 0) {
        await db.insert(titleSuggestions).values(suggestions);
      }
    } catch (error) {
      console.error("Database error in createTitleSuggestions:", error);
      throw new Error(`Failed to create title suggestions: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Enhanced admin-only marketplace operations
  async adminUpdateListingStatus(
    listingId: string, 
    platform: 'olx' | 'quikr' | 'facebook', 
    status: 'pending' | 'posted' | 'failed' | 'pending_human',
    adminId: string,
    url?: string,
    failureCode?: string,
    failureReason?: string,
    allowOverwrite?: boolean
  ): Promise<void> {
    console.log(`Admin ${adminId} updating listing ${listingId} on ${platform}: ${status}`);
    
    if (!db || !dbConnected) {
      console.log(`In-memory adminUpdateListingStatus: ${listingId} -> ${platform}: ${status}`);
      const listing = inMemoryStorage.listings.get(listingId);
      if (listing) {
        if (platform === 'olx') {
          listing.olxStatus = status;
          if (url !== undefined) listing.olxUrl = url;
          if (failureCode) listing.olxFailureCode = failureCode;
          if (failureReason) listing.olxFailureReason = failureReason;
          if (!allowOverwrite) {
            listing.olxAttempts = (listing.olxAttempts || 0) + 1;
            listing.olxLastAttempt = new Date();
          }
        } else if (platform === 'quikr') {
          listing.quikrStatus = status;
          if (url !== undefined) listing.quikrUrl = url;
          if (failureCode) listing.quikrFailureCode = failureCode;
          if (failureReason) listing.quikrFailureReason = failureReason;
          if (!allowOverwrite) {
            listing.quikrAttempts = (listing.quikrAttempts || 0) + 1;
            listing.quikrLastAttempt = new Date();
          }
        } else if (platform === 'facebook') {
          listing.facebookStatus = status;
          if (url !== undefined) listing.facebookUrl = url;
          if (failureCode) listing.facebookFailureCode = failureCode;
          if (failureReason) listing.facebookFailureReason = failureReason;
          if (!allowOverwrite) {
            listing.facebookAttempts = (listing.facebookAttempts || 0) + 1;
            listing.facebookLastAttempt = new Date();
          }
        }
        listing.updatedAt = new Date();
        inMemoryStorage.listings.set(listingId, listing);
      }
      return;
    }
    
    try {
      const updates: any = { updatedAt: new Date() };
      
      if (platform === 'olx') {
        updates.olxStatus = status;
        if (url !== undefined) updates.olxUrl = url;
        if (failureCode) updates.olxFailureCode = failureCode;
        if (failureReason) updates.olxFailureReason = failureReason;
        
        if (!allowOverwrite) {
          const listing = await db.select().from(listings).where(eq(listings.id, listingId));
          if (listing[0]) {
            updates.olxAttempts = (listing[0].olxAttempts || 0) + 1;
            updates.olxLastAttempt = new Date();
          }
        }
      } else if (platform === 'quikr') {
        updates.quikrStatus = status;
        if (url !== undefined) updates.quikrUrl = url;
        if (failureCode) updates.quikrFailureCode = failureCode;
        if (failureReason) updates.quikrFailureReason = failureReason;
        
        if (!allowOverwrite) {
          const listing = await db.select().from(listings).where(eq(listings.id, listingId));
          if (listing[0]) {
            updates.quikrAttempts = (listing[0].quikrAttempts || 0) + 1;
            updates.quikrLastAttempt = new Date();
          }
        }
      } else if (platform === 'facebook') {
        updates.facebookStatus = status;
        if (url !== undefined) updates.facebookUrl = url;
        if (failureCode) updates.facebookFailureCode = failureCode;
        if (failureReason) updates.facebookFailureReason = failureReason;
        
        if (!allowOverwrite) {
          const listing = await db.select().from(listings).where(eq(listings.id, listingId));
          if (listing[0]) {
            updates.facebookAttempts = (listing[0].facebookAttempts || 0) + 1;
            updates.facebookLastAttempt = new Date();
          }
        }
      }
      
      await db.update(listings).set(updates).where(eq(listings.id, listingId));
      console.log(`✅ Admin updated ${platform} status for listing ${listingId} to ${status}`);
    } catch (error) {
      console.error("Database error in adminUpdateListingStatus:", error);
      throw error;
    }
  }

  // Marketplace operations
  async updateListingStatus(
    listingId: string, 
    platform: 'olx' | 'quikr' | 'facebook', 
    status: 'pending' | 'posted' | 'failed' | 'pending_human',
    url?: string,
    failureCode?: string,
    failureReason?: string
  ): Promise<void> {
    if (!db || !dbConnected) {
      console.log(`In-memory updateListingStatus: ${listingId} -> ${platform}: ${status}`);
      const listing = inMemoryStorage.listings.get(listingId);
      if (listing) {
        if (platform === 'olx') {
          listing.olxStatus = status;
          if (url) listing.olxUrl = url;
          if (failureCode) listing.olxFailureCode = failureCode;
          if (failureReason) listing.olxFailureReason = failureReason;
          listing.olxAttempts = (listing.olxAttempts || 0) + 1;
          listing.olxLastAttempt = new Date();
        } else if (platform === 'quikr') {
          listing.quikrStatus = status;
          if (url) listing.quikrUrl = url;
          if (failureCode) listing.quikrFailureCode = failureCode;
          if (failureReason) listing.quikrFailureReason = failureReason;
          listing.quikrAttempts = (listing.quikrAttempts || 0) + 1;
          listing.quikrLastAttempt = new Date();
        } else if (platform === 'facebook') {
          listing.facebookStatus = status;
          if (url) listing.facebookUrl = url;
          if (failureCode) listing.facebookFailureCode = failureCode;
          if (failureReason) listing.facebookFailureReason = failureReason;
          listing.facebookAttempts = (listing.facebookAttempts || 0) + 1;
          listing.facebookLastAttempt = new Date();
        }
        listing.updatedAt = new Date();
        inMemoryStorage.listings.set(listingId, listing);
      }
      return;
    }
    
    try {
      const updates: any = {};
      
      if (platform === 'olx') {
        updates.olxStatus = status;
        if (url) updates.olxUrl = url;
        if (failureCode) updates.olxFailureCode = failureCode;
        if (failureReason) updates.olxFailureReason = failureReason;
        // Increment attempt counter
        const listing = await db.select().from(listings).where(eq(listings.id, listingId));
        if (listing[0]) {
          updates.olxAttempts = (listing[0].olxAttempts || 0) + 1;
          updates.olxLastAttempt = new Date();
        }
      } else if (platform === 'quikr') {
        updates.quikrStatus = status;
        if (url) updates.quikrUrl = url;
        if (failureCode) updates.quikrFailureCode = failureCode;
        if (failureReason) updates.quikrFailureReason = failureReason;
        // Increment attempt counter
        const listing = await db.select().from(listings).where(eq(listings.id, listingId));
        if (listing[0]) {
          updates.quikrAttempts = (listing[0].quikrAttempts || 0) + 1;
          updates.quikrLastAttempt = new Date();
        }
      } else if (platform === 'facebook') {
        updates.facebookStatus = status;
        if (url) updates.facebookUrl = url;
        if (failureCode) updates.facebookFailureCode = failureCode;
        if (failureReason) updates.facebookFailureReason = failureReason;
        // Increment attempt counter
        const listing = await db.select().from(listings).where(eq(listings.id, listingId));
        if (listing[0]) {
          updates.facebookAttempts = (listing[0].facebookAttempts || 0) + 1;
          updates.facebookLastAttempt = new Date();
        }
      }
      
      await db
        .update(listings)
        .set({ ...updates, updatedAt: new Date() })
        .where(eq(listings.id, listingId));
    } catch (error) {
      console.error("Database error in updateListingStatus, using in-memory fallback:", error);
      const listing = inMemoryStorage.listings.get(listingId);
      if (listing) {
        if (platform === 'olx') {
          listing.olxStatus = status;
          if (url) listing.olxUrl = url;
          if (failureCode) listing.olxFailureCode = failureCode;
          if (failureReason) listing.olxFailureReason = failureReason;
          listing.olxAttempts = (listing.olxAttempts || 0) + 1;
          listing.olxLastAttempt = new Date();
        } else if (platform === 'quikr') {
          listing.quikrStatus = status;
          if (url) listing.quikrUrl = url;
          if (failureCode) listing.quikrFailureCode = failureCode;
          if (failureReason) listing.quikrFailureReason = failureReason;
          listing.quikrAttempts = (listing.quikrAttempts || 0) + 1;
          listing.quikrLastAttempt = new Date();
        } else if (platform === 'facebook') {
          listing.facebookStatus = status;
          if (url) listing.facebookUrl = url;
          if (failureCode) listing.facebookFailureCode = failureCode;
          if (failureReason) listing.facebookFailureReason = failureReason;
          listing.facebookAttempts = (listing.facebookAttempts || 0) + 1;
          listing.facebookLastAttempt = new Date();
        }
        listing.updatedAt = new Date();
        inMemoryStorage.listings.set(listingId, listing);
      }
    }
  }

  // Stats operations
  async getUserStats(userId: string): Promise<{
    totalListings: number;
    activeListings: number;
    pendingListings: number;
    totalValue: number;
  }> {
    if (!db || !dbConnected) {
      console.warn("Database not available, using in-memory storage for stats:", userId);
      const userListings = Array.from(inMemoryStorage.listings.values())
        .filter(listing => listing.userId === userId);

      const totalListings = userListings.length;
      const activeListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'posted' || l.quikrStatus === 'posted' || l.facebookStatus === 'posted'
      ).length;
      const pendingListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'pending' || l.quikrStatus === 'pending' || l.facebookStatus === 'pending'
      ).length;
      const totalValue = userListings.reduce(
        (sum: number, l: Listing) => sum + parseFloat(l.price), 0
      );

      return {
        totalListings,
        activeListings,
        pendingListings,
        totalValue,
      };
    }
    
    try {
      const userListings = await db
        .select()
        .from(listings)
        .where(eq(listings.userId, userId));

      const totalListings = userListings.length;
      const activeListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'posted' || l.quikrStatus === 'posted' || l.facebookStatus === 'posted'
      ).length;
      const pendingListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'pending' || l.quikrStatus === 'pending' || l.facebookStatus === 'pending'
      ).length;
      const totalValue = userListings.reduce(
        (sum: number, l: Listing) => sum + parseFloat(l.price), 0
      );

      return {
        totalListings,
        activeListings,
        pendingListings,
        totalValue,
      };
    } catch (error) {
      console.error("Database error in getUserStats, using in-memory fallback:", error);
      const userListings = Array.from(inMemoryStorage.listings.values())
        .filter(listing => listing.userId === userId);

      const totalListings = userListings.length;
      const activeListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'posted' || l.quikrStatus === 'posted' || l.facebookStatus === 'posted'
      ).length;
      const pendingListings = userListings.filter(
        (l: Listing) => l.olxStatus === 'pending' || l.quikrStatus === 'pending' || l.facebookStatus === 'pending'
      ).length;
      const totalValue = userListings.reduce(
        (sum: number, l: Listing) => sum + parseFloat(l.price), 0
      );

      return {
        totalListings,
        activeListings,
        pendingListings,
        totalValue,
      };
    }
  }

  // Admin logging operations
  async createListingCreationLog(log: InsertListingCreationLog): Promise<void> {
    if (!db || !dbConnected) {
      throw new Error("Database connection required for creation log");
    }
    
    try {
      await db.insert(listingCreationLogs).values(log);
    } catch (error) {
      console.error("Database error in createListingCreationLog:", error);
      throw new Error(`Failed to create listing log: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async getAllListingCreationLogs(): Promise<(ListingCreationLog & { user: User })[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available, returning empty logs");
      return [];
    }
    
    try {
      const logs = await db
        .select()
        .from(listingCreationLogs)
        .innerJoin(users, eq(listingCreationLogs.userId, users.id))
        .orderBy(desc(listingCreationLogs.createdAt));
      
      return logs.map(log => ({
        ...log.listing_creation_logs,
        user: log.users
      }));
    } catch (error) {
      console.error("Database error in getAllListingCreationLogs:", error);
      return [];
    }
  }

  // New listing methods
  async getListingWithDetails(id: string): Promise<ListingWithDetails | undefined> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getListingWithDetails:", id);
      return undefined;
    }
    
    try {
      const [listing] = await db
        .select()
        .from(listings)
        .innerJoin(users, eq(listings.userId, users.id))
        .where(eq(listings.id, id));
      
      if (!listing) return undefined;
      
      const suggestions = await db
        .select()
        .from(titleSuggestions)
        .where(eq(titleSuggestions.listingId, id));
      
      const postings = await db
        .select()
        .from(marketplacePostings)
        .where(eq(marketplacePostings.listingId, id));
      
      return {
        ...listing.listings,
        titleSuggestions: suggestions,
        marketplacePostings: postings,
        user: listing.users,
      };
    } catch (error) {
      console.error("Database error in getListingWithDetails:", error);
      return undefined;
    }
  }

  async getAllListingsWithDetails(): Promise<ListingWithDetails[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getAllListingsWithDetails");
      return [];
    }
    
    try {
      const allListings = await db
        .select()
        .from(listings)
        .innerJoin(users, eq(listings.userId, users.id))
        .where(or(eq(listings.isSold, false), isNull(listings.isSold)))
        .orderBy(desc(listings.createdAt));
      
      const listingsWithDetails: ListingWithDetails[] = [];
      
      for (const listing of allListings) {
        const suggestions = await db
          .select()
          .from(titleSuggestions)
          .where(eq(titleSuggestions.listingId, listing.listings.id));
        
        const postings = await db
          .select()
          .from(marketplacePostings)
          .where(eq(marketplacePostings.listingId, listing.listings.id));
        
        // Create a map of marketplace statuses from postings
        const statusMap: Record<string, string> = {};
        const urlMap: Record<string, string | null> = {};
        
        postings.forEach((posting: any) => {
          if (posting.marketplace === 'olx') {
            statusMap.olxStatus = posting.status || listing.listings.olxStatus || 'pending';
            urlMap.olxUrl = posting.postingUrl || listing.listings.olxUrl;
          } else if (posting.marketplace === 'quikr') {
            statusMap.quikrStatus = posting.status || listing.listings.quikrStatus || 'pending';
            urlMap.quikrUrl = posting.postingUrl || listing.listings.quikrUrl;
          } else if (posting.marketplace === 'facebook') {
            statusMap.facebookStatus = posting.status || listing.listings.facebookStatus || 'pending';
            urlMap.facebookUrl = posting.postingUrl || listing.listings.facebookUrl;
          }
        });
        
        listingsWithDetails.push({
          ...listing.listings,
          // Override with updated status from marketplace_postings table
          olxStatus: statusMap.olxStatus || listing.listings.olxStatus || 'pending',
          quikrStatus: statusMap.quikrStatus || listing.listings.quikrStatus || 'pending',
          facebookStatus: statusMap.facebookStatus || listing.listings.facebookStatus || 'pending',
          olxUrl: urlMap.olxUrl || listing.listings.olxUrl,
          quikrUrl: urlMap.quikrUrl || listing.listings.quikrUrl,
          facebookUrl: urlMap.facebookUrl || listing.listings.facebookUrl,
          titleSuggestions: suggestions,
          marketplacePostings: postings,
          user: listing.users,
        });
      }
      
      return listingsWithDetails;
    } catch (error) {
      console.error("Database error in getAllListingsWithDetails:", error);
      return [];
    }
  }

  // Message operations
  async createMessage(message: InsertMessage): Promise<Message> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for message creation");
    }
    
    try {
      const [newMessage] = await db
        .insert(messages)
        .values(message)
        .returning();
      return newMessage;
    } catch (error) {
      console.error("Database error in createMessage:", error);
      throw error;
    }
  }

  async getMessagesByUserId(userId: string): Promise<MessageWithUsers[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getMessagesByUserId");
      return [];
    }
    
    try {
      const userMessages = await db
        .select()
        .from(messages)
        .leftJoin(listings, eq(messages.listingId, listings.id))
        .innerJoin(users, or(eq(messages.fromUserId, users.id), eq(messages.toUserId, users.id)))
        .where(or(eq(messages.fromUserId, userId), eq(messages.toUserId, userId)))
        .orderBy(desc(messages.createdAt));
      
      const messagesWithUsers: MessageWithUsers[] = [];
      
      for (const messageRow of userMessages) {
        // Get both fromUser and toUser details
        const [fromUser] = await db.select().from(users).where(eq(users.id, messageRow.messages.fromUserId));
        const [toUser] = await db.select().from(users).where(eq(users.id, messageRow.messages.toUserId));
        
        messagesWithUsers.push({
          ...messageRow.messages,
          fromUser,
          toUser,
          listing: messageRow.listings || undefined,
        });
      }
      
      return messagesWithUsers;
    } catch (error) {
      console.error("Database error in getMessagesByUserId:", error);
      return [];
    }
  }

  async getMessagesBetweenUsers(userId1: string, userId2: string): Promise<MessageWithUsers[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getMessagesBetweenUsers");
      return [];
    }
    
    try {
      const conversationMessages = await db
        .select()
        .from(messages)
        .leftJoin(listings, eq(messages.listingId, listings.id))
        .where(
          or(
            and(eq(messages.fromUserId, userId1), eq(messages.toUserId, userId2)),
            and(eq(messages.fromUserId, userId2), eq(messages.toUserId, userId1))
          )
        )
        .orderBy(messages.createdAt);
      
      const messagesWithUsers: MessageWithUsers[] = [];
      
      for (const messageRow of conversationMessages) {
        const [fromUser] = await db.select().from(users).where(eq(users.id, messageRow.messages.fromUserId));
        const [toUser] = await db.select().from(users).where(eq(users.id, messageRow.messages.toUserId));
        
        messagesWithUsers.push({
          ...messageRow.messages,
          fromUser,
          toUser,
          listing: messageRow.listings || undefined,
        });
      }
      
      return messagesWithUsers;
    } catch (error) {
      console.error("Database error in getMessagesBetweenUsers:", error);
      return [];
    }
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    if (!db || !dbConnected) {
      console.warn("Database not available for markMessageAsRead");
      return;
    }
    
    try {
      await db
        .update(messages)
        .set({ isRead: true })
        .where(eq(messages.id, messageId));
    } catch (error) {
      console.error("Database error in markMessageAsRead:", error);
    }
  }

  async getUnreadMessagesCount(userId: string): Promise<number> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getUnreadMessagesCount");
      return 0;
    }
    
    try {
      const unreadMessages = await db
        .select()
        .from(messages)
        .where(and(eq(messages.toUserId, userId), eq(messages.isRead, false)));
      
      return unreadMessages.length;
    } catch (error) {
      console.error("Database error in getUnreadMessagesCount:", error);
      return 0;
    }
  }

  // Marketplace posting operations
  async createMarketplacePosting(posting: InsertMarketplacePosting): Promise<MarketplacePosting> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for marketplace posting creation");
    }
    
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
    if (!db || !dbConnected) {
      throw new Error("Database not available for marketplace posting update");
    }
    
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
    if (!db || !dbConnected) {
      console.warn("Database not available for getMarketplacePostingsByListing");
      return [];
    }
    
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
    if (!db || !dbConnected) {
      console.warn("Database not available for updateMarketplacePostingStatus");
      return;
    }
    
    try {
      // Find existing posting or create new one
      const [existingPosting] = await db
        .select()
        .from(marketplacePostings)
        .where(
          and(
            eq(marketplacePostings.listingId, listingId),
            eq(marketplacePostings.marketplace, marketplace)
          )
        );
      
      const updateData = {
        status,
        updatedAt: new Date(),
        ...(adminId && { postedByAdminId: adminId }),
        ...(postingUrl && { postingUrl }),
        ...(failureReason && { failureReason }),
        ...(status === 'posted' && { postedAt: new Date() }),
        attemptCount: existingPosting ? existingPosting.attemptCount + 1 : 1,
        lastAttemptAt: new Date(),
      };
      
      if (existingPosting) {
        await db
          .update(marketplacePostings)
          .set(updateData)
          .where(eq(marketplacePostings.id, existingPosting.id));
      } else {
        await db
          .insert(marketplacePostings)
          .values({
            listingId,
            marketplace,
            ...updateData,
          });
      }
    } catch (error) {
      console.error("Database error in updateMarketplacePostingStatus:", error);
    }
  }

  // Sales operations
  async createSale(sale: InsertSale): Promise<Sale> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for sale creation");
    }
    
    try {
      const [newSale] = await db
        .insert(sales)
        .values(sale)
        .returning();
      return newSale;
    } catch (error) {
      console.error("Database error in createSale:", error);
      throw error;
    }
  }

  async getSalesByUserId(userId: string): Promise<SaleWithDetails[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getSalesByUserId");
      return [];
    }
    
    try {
      const userSales = await db
        .select({
          sale: sales,
          listing: listings,
          user: users,
        })
        .from(sales)
        .innerJoin(listings, eq(sales.listingId, listings.id))
        .innerJoin(users, eq(sales.userId, users.id))
        .where(eq(sales.userId, userId))
        .orderBy(desc(sales.createdAt));
      
      const salesWithDetails: SaleWithDetails[] = [];
      
      for (const row of userSales) {
        // Get admin details separately
        const [markedByAdmin] = await db.select().from(users).where(eq(users.id, row.sale.markedSoldByAdminId));
        let paidByAdmin = undefined;
        if (row.sale.paidByAdminId) {
          [paidByAdmin] = await db.select().from(users).where(eq(users.id, row.sale.paidByAdminId));
        }
        
        salesWithDetails.push({
          ...row.sale,
          listing: row.listing,
          user: row.user,
          markedSoldByAdmin: markedByAdmin,
          paidByAdmin,
        });
      }
      
      return salesWithDetails;
    } catch (error) {
      console.error("Database error in getSalesByUserId:", error);
      return [];
    }
  }

  async getAllSales(): Promise<SaleWithDetails[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getAllSales");
      return [];
    }
    
    try {
      const allSales = await db
        .select({
          sale: sales,
          listing: listings,
          user: users,
        })
        .from(sales)
        .innerJoin(listings, eq(sales.listingId, listings.id))
        .innerJoin(users, eq(sales.userId, users.id))
        .orderBy(desc(sales.createdAt));
      
      const salesWithDetails: SaleWithDetails[] = [];
      
      for (const row of allSales) {
        // Get admin details separately to avoid join conflicts
        const [markedByAdmin] = await db.select().from(users).where(eq(users.id, row.sale.markedSoldByAdminId));
        let paidByAdmin = undefined;
        if (row.sale.paidByAdminId) {
          [paidByAdmin] = await db.select().from(users).where(eq(users.id, row.sale.paidByAdminId));
        }
        
        salesWithDetails.push({
          ...row.sale,
          listing: row.listing,
          user: row.user,
          markedSoldByAdmin: markedByAdmin,
          paidByAdmin,
        });
      }
      
      return salesWithDetails;
    } catch (error) {
      console.error("Database error in getAllSales:", error);
      return [];
    }
  }

  async getPendingPayouts(): Promise<SaleWithDetails[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getPendingPayouts");
      return [];
    }
    
    try {
      const pendingSales = await db
        .select({
          sale: sales,
          listing: listings,
          user: users,
        })
        .from(sales)
        .innerJoin(listings, eq(sales.listingId, listings.id))
        .innerJoin(users, eq(sales.userId, users.id))
        .where(eq(sales.payoutStatus, 'pending'))
        .orderBy(sales.saleDate);
      
      const salesWithDetails: SaleWithDetails[] = [];
      
      for (const row of pendingSales) {
        const [markedByAdmin] = await db.select().from(users).where(eq(users.id, row.sale.markedSoldByAdminId));
        
        salesWithDetails.push({
          ...row.sale,
          listing: row.listing,
          user: row.user,
          markedSoldByAdmin: markedByAdmin,
          paidByAdmin: undefined,
        });
      }
      
      return salesWithDetails;
    } catch (error) {
      console.error("Database error in getPendingPayouts:", error);
      return [];
    }
  }

  async getSalesByListingId(listingId: string): Promise<Sale[]> {
    if (!db || !dbConnected) {
      console.warn("Database not available for getSalesByListingId");
      return [];
    }
    
    try {
      const listingSales = await db
        .select()
        .from(sales)
        .where(eq(sales.listingId, listingId));
      
      return listingSales;
    } catch (error) {
      console.error("Database error in getSalesByListingId:", error);
      return [];
    }
  }

  async updateSalePayoutStatus(saleId: string, payoutData: {
    payoutStatus: 'paid';
    payoutMethod: 'upi' | 'paypal';
    payoutAmount: string;
    paidByAdminId: string;
    payoutDate: Date;
    payoutNotes?: string;
  }): Promise<Sale> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for payout status update");
    }
    
    try {
      const [updatedSale] = await db
        .update(sales)
        .set({
          ...payoutData,
          updatedAt: new Date(),
        })
        .where(eq(sales.id, saleId))
        .returning();
      
      return updatedSale;
    } catch (error) {
      console.error("Database error in updateSalePayoutStatus:", error);
      throw error;
    }
  }

  async deleteSale(saleId: string): Promise<void> {
    if (!db || !dbConnected) {
      throw new Error("Database not available for sale deletion");
    }
    
    try {
      await db.delete(sales).where(eq(sales.id, saleId));
    } catch (error) {
      console.error("Database error in deleteSale:", error);
      throw error;
    }
  }
}

export const storage = new DatabaseStorage();
