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
// Updated for Google OAuth authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey(), // Google ID instead of UUID
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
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

// Insert schemas
export const insertListingSchema = createInsertSchema(listings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertTitleSuggestionSchema = createInsertSchema(titleSuggestions).omit({
  id: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;
export type InsertListing = z.infer<typeof insertListingSchema>;
export type Listing = typeof listings.$inferSelect;
export type InsertTitleSuggestion = z.infer<typeof insertTitleSuggestionSchema>;
export type TitleSuggestion = typeof titleSuggestions.$inferSelect;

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
