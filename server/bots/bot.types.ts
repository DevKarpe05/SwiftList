import type { Listing } from "@shared/schema";

export interface PostingBot {
  (args: {
    listing: Listing & { imagePath: string };
    postId: string;
  }): Promise<{ success: boolean; url?: string; failureReason?: string }>;
}

export type FailureCode = 
  | 'auth_expired'
  | 'captcha'
  | 'captcha_timeout'
  | 'selector_failed'
  | 'network_error'
  | 'posting_rejected'
  | 'timeout'
  | 'pending_human'
  | 'unknown';

export interface BotResult {
  success: boolean;
  url?: string;
  failureCode?: FailureCode;
  failureReason?: string;
  requiresHuman?: boolean;
}