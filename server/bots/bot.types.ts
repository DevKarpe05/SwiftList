import type { Listing } from "@shared/schema";

export interface PostingBot {
  (args: {
    listing: Listing & { imagePath: string };
    postId: string;
  }): Promise<{ success: boolean; url?: string; failureReason?: string }>;
}

export interface BotResult {
  success: boolean;
  url?: string;
  failureReason?: string;
}