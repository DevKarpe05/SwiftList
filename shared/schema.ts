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

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  listings: many(listings),
}));

export const listingsRelations = relations(listings, ({ one, many }) => ({
  user: one(users, {
    fields: [listings.userId],
    references: [users.id],
  }),
  titleSuggestions: many(titleSuggestions),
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

// Extended types for API responses
export type ListingWithSuggestions = Listing & {
  titleSuggestions: TitleSuggestion[];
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
