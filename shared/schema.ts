import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
  decimal,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table.
// Updated to support both OAuth and email/password authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique().notNull(),
  password: varchar("password"), // Optional - null for OAuth users
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  authProvider: varchar("auth_provider", { length: 20 }).default("email"), // "google", "replit", "email"
  providerId: varchar("provider_id"), // OAuth provider ID
  isAdmin: boolean("is_admin").default(false),
  // Payout information
  upiId: varchar("upi_id"), // UPI ID for payments (e.g., dev@okaxis)
  paypalEmail: varchar("paypal_email"), // PayPal email for payments
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const listings = pgTable("listings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  imageUrl: varchar("image_url").notNull(),
  additionalImages: text("additional_images").array().$default(() => []),
  category: varchar("category"),
  condition: varchar("condition", { length: 50 }),
  brand: varchar("brand"),
  model: varchar("model"),
  isVerified: boolean("is_verified").default(false),
  olxStatus: varchar("olx_status", { length: 20 }).default("pending"),
  quikrStatus: varchar("quikr_status", { length: 20 }).default("pending"),
  facebookStatus: varchar("facebook_status", { length: 20 }).default("pending"),
  olxUrl: varchar("olx_url"),
  quikrUrl: varchar("quikr_url"),
  facebookUrl: varchar("facebook_url"),
  olxFailureCode: varchar("olx_failure_code", { length: 50 }),
  olxFailureReason: text("olx_failure_reason"),
  quikrFailureCode: varchar("quikr_failure_code", { length: 50 }),
  quikrFailureReason: text("quikr_failure_reason"),
  facebookFailureCode: varchar("facebook_failure_code", { length: 50 }),
  facebookFailureReason: text("facebook_failure_reason"),
  olxAttempts: integer("olx_attempts").default(0),
  quikrAttempts: integer("quikr_attempts").default(0),
  facebookAttempts: integer("facebook_attempts").default(0),
  olxLastAttempt: timestamp("olx_last_attempt"),
  quikrLastAttempt: timestamp("quikr_last_attempt"),
  facebookLastAttempt: timestamp("facebook_last_attempt"),
  pricingStrategy: varchar("pricing_strategy", { length: 20 }), // 'quick'|'balanced'|'max'
  medianPrice: decimal("median_price", { precision: 10, scale: 2 }),
  quickPrice: decimal("quick_price", { precision: 10, scale: 2 }),
  maxPrice: decimal("max_price", { precision: 10, scale: 2 }),
  isSold: boolean("is_sold").default(false),
  soldAt: timestamp("sold_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const titleSuggestions = pgTable("title_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => listings.id),
  title: varchar("title", { length: 255 }).notNull(),
  confidence: decimal("confidence", { precision: 5, scale: 2 }).notNull(),
  isSelected: boolean("is_selected").default(false),
});

// New table to store listing creation input/output data for admin review
export const listingCreationLogs = pgTable("listing_creation_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").references(() => listings.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  
  // User inputs
  originalImageUrl: varchar("original_image_url").notNull(),
  userSelectedTitle: varchar("user_selected_title"),
  userModifiedDescription: text("user_modified_description"),
  userSelectedPrice: decimal("user_selected_price", { precision: 10, scale: 2 }),
  userSelectedCategory: varchar("user_selected_category"),
  
  // AI Generated outputs
  aiDetectedProduct: varchar("ai_detected_product"),
  aiGeneratedTitles: jsonb("ai_generated_titles").$type<string[]>(),
  aiGeneratedDescription: text("ai_generated_description"),
  aiSuggestedPrices: jsonb("ai_suggested_prices").$type<{
    quickPrice?: number;
    medianPrice?: number;
    maxPrice?: number;
  }>(),
  aiDetectedCategory: varchar("ai_detected_category"),
  aiDetectedBrand: varchar("ai_detected_brand"),
  aiDetectedModel: varchar("ai_detected_model"),
  aiConfidenceScore: decimal("ai_confidence_score", { precision: 5, scale: 2 }),
  
  // Metadata
  sessionData: jsonb("session_data"),
  userAgent: text("user_agent"),
  ipAddress: varchar("ip_address", { length: 45 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// Messages table for admin-user communication
export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").references(() => listings.id), // Optional - link to specific listing
  fromUserId: varchar("from_user_id").notNull().references(() => users.id), // Admin or user
  toUserId: varchar("to_user_id").notNull().references(() => users.id), // Admin or user
  subject: varchar("subject", { length: 255 }),
  message: text("message").notNull(),
  messageType: varchar("message_type", { length: 50 }).default("general"), // 'sale_success', 'info_request', 'general'
  isRead: boolean("is_read").default(false),
  isSystemMessage: boolean("is_system_message").default(false), // Messages that appear to come from the website
  createdAt: timestamp("created_at").defaultNow(),
});

// Marketplace posting status tracking
export const marketplacePostings = pgTable("marketplace_postings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => listings.id),
  marketplace: varchar("marketplace", { length: 20 }).notNull(), // 'olx', 'quikr', 'facebook'
  status: varchar("status", { length: 20 }).default("pending"), // 'pending', 'posted', 'failed', 'removed'
  postingUrl: varchar("posting_url"),
  postedByAdminId: varchar("posted_by_admin_id").references(() => users.id),
  failureReason: text("failure_reason"),
  attemptCount: integer("attempt_count").default(0),
  lastAttemptAt: timestamp("last_attempt_at"),
  postedAt: timestamp("posted_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Sales transactions table for tracking sold items and payouts
export const sales = pgTable("sales", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  listingId: varchar("listing_id").notNull().references(() => listings.id),
  userId: varchar("user_id").notNull().references(() => users.id), // Seller
  saleAmount: decimal("sale_amount", { precision: 10, scale: 2 }).notNull(), // Actual sale price
  marketplace: varchar("marketplace", { length: 20 }), // Where it was sold ('olx', 'quikr', 'facebook', 'other')
  markedSoldByAdminId: varchar("marked_sold_by_admin_id").notNull().references(() => users.id),
  
  // Payout tracking
  payoutStatus: varchar("payout_status", { length: 20 }).default("pending"), // 'pending', 'paid'
  payoutMethod: varchar("payout_method", { length: 20 }), // 'upi', 'paypal'
  payoutAmount: decimal("payout_amount", { precision: 10, scale: 2 }), // Amount paid to seller (may differ from sale amount due to fees)
  paidByAdminId: varchar("paid_by_admin_id").references(() => users.id),
  payoutDate: timestamp("payout_date"),
  payoutNotes: text("payout_notes"), // Admin notes about payout
  
  // Metadata
  saleDate: timestamp("sale_date").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  listings: many(listings),
  sentMessages: many(messages, { relationName: "sentMessages" }),
  receivedMessages: many(messages, { relationName: "receivedMessages" }),
  sales: many(sales),
  adminMarkedSales: many(sales, { relationName: "adminMarkedSales" }),
  adminPaidSales: many(sales, { relationName: "adminPaidSales" }),
}));

export const listingsRelations = relations(listings, ({ one, many }) => ({
  user: one(users, {
    fields: [listings.userId],
    references: [users.id],
  }),
  titleSuggestions: many(titleSuggestions),
  messages: many(messages),
  marketplacePostings: many(marketplacePostings),
  sales: many(sales),
}));

export const titleSuggestionsRelations = relations(titleSuggestions, ({ one }) => ({
  listing: one(listings, {
    fields: [titleSuggestions.listingId],
    references: [listings.id],
  }),
}));

export const listingCreationLogsRelations = relations(listingCreationLogs, ({ one }) => ({
  listing: one(listings, {
    fields: [listingCreationLogs.listingId],
    references: [listings.id],
  }),
  user: one(users, {
    fields: [listingCreationLogs.userId],
    references: [users.id],
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  listing: one(listings, {
    fields: [messages.listingId],
    references: [listings.id],
  }),
  fromUser: one(users, {
    fields: [messages.fromUserId],
    references: [users.id],
    relationName: "sentMessages",
  }),
  toUser: one(users, {
    fields: [messages.toUserId],
    references: [users.id],
    relationName: "receivedMessages",
  }),
}));

export const marketplacePostingsRelations = relations(marketplacePostings, ({ one }) => ({
  listing: one(listings, {
    fields: [marketplacePostings.listingId],
    references: [listings.id],
  }),
  postedByAdmin: one(users, {
    fields: [marketplacePostings.postedByAdminId],
    references: [users.id],
  }),
}));

export const salesRelations = relations(sales, ({ one }) => ({
  listing: one(listings, {
    fields: [sales.listingId],
    references: [listings.id],
  }),
  user: one(users, {
    fields: [sales.userId],
    references: [users.id],
  }),
  markedSoldByAdmin: one(users, {
    fields: [sales.markedSoldByAdminId],
    references: [users.id],
    relationName: "adminMarkedSales",
  }),
  paidByAdmin: one(users, {
    fields: [sales.paidByAdminId],
    references: [users.id],
    relationName: "adminPaidSales",
  }),
}));

// Insert schemas
export const insertListingSchema = createInsertSchema(listings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTitleSuggestionSchema = createInsertSchema(titleSuggestions).omit({
  id: true,
});

export const insertListingCreationLogSchema = createInsertSchema(listingCreationLogs).omit({
  id: true,
  createdAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export const insertMarketplacePostingSchema = createInsertSchema(marketplacePostings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSaleSchema = createInsertSchema(sales).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
// User types and schemas
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type UpsertUser = typeof users.$inferInsert;

// User input schemas for API validation
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  providerId: true,
  authProvider: true
});

export const registerUserSchema = insertUserSchema.extend({
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string()
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export const loginUserSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required")
});
export type InsertListing = z.infer<typeof insertListingSchema>;
export type Listing = typeof listings.$inferSelect;
export type InsertTitleSuggestion = z.infer<typeof insertTitleSuggestionSchema>;
export type TitleSuggestion = typeof titleSuggestions.$inferSelect;
export type InsertListingCreationLog = z.infer<typeof insertListingCreationLogSchema>;
export type ListingCreationLog = typeof listingCreationLogs.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMarketplacePosting = z.infer<typeof insertMarketplacePostingSchema>;
export type MarketplacePosting = typeof marketplacePostings.$inferSelect;
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type Sale = typeof sales.$inferSelect;

// Extended types for API responses
export type ListingWithSuggestions = Listing & {
  titleSuggestions: TitleSuggestion[];
};

export type ListingWithDetails = Listing & {
  titleSuggestions: TitleSuggestion[];
  marketplacePostings: MarketplacePosting[];
  user: User;
};

export type MessageWithUsers = Message & {
  fromUser: User;
  toUser: User;
  listing?: Listing;
};

export type SaleWithDetails = Sale & {
  listing: Listing;
  user: User;
  markedSoldByAdmin: User;
  paidByAdmin?: User;
};

export type ListingWithSales = ListingWithDetails & {
  sales: Sale[];
};

export type AutoCopy = {
  titleOptions: string[];
  description: string;
  price: number;
  category: string;
  confidence: number;
  // Auto-detected product details
  brand?: string;
  model?: string;
  // Instant pricing tiers
  quickPrice?: number;
  medianPrice?: number;
  maxPrice?: number;
};
