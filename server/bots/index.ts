import { runOlxBot } from './olxBot';
import type { PostingBot } from './bot.types';

export const BotRegistry: Record<string, PostingBot> = {
  OLX: runOlxBot,
  // TODO: Add Quikr and Facebook Marketplace bots
  // QUIKR: runQuikrBot,
  // FACEBOOK: runFacebookBot,
};

export { runOlxBot };
export type { PostingBot } from './bot.types';