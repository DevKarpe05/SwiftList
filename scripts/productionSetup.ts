#!/usr/bin/env tsx
/**
 * Production Setup Script for Live OLX Posting
 * This script configures the system for real marketplace posting
 */
import fs from 'fs';
import path from 'path';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const PRODUCTION_CONFIG_PATH = path.join(STORAGE_DIR, 'production-config.json');

// Ensure storage directory exists
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

const productionConfig = {
  mode: "production",
  live_posting_enabled: true,
  browser_config: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-extensions',
      '--disable-web-security',
      '--disable-features=VizDisplayCompositor'
    ]
  },
  marketplaces: {
    olx: {
      enabled: true,
      base_url: "https://www.olx.in",
      post_url: "https://www.olx.in/post",
      requires_cookies: true
    },
    quikr: {
      enabled: false,
      base_url: "https://www.quikr.com", 
      post_url: "https://www.quikr.com/post",
      requires_cookies: true
    }
  },
  deployment: {
    environment: "production",
    redis_enabled: false, // Will auto-detect
    queue_enabled: true,
    retry_attempts: 3,
    retry_delay: 5000
  },
  created_at: new Date().toISOString()
};

fs.writeFileSync(PRODUCTION_CONFIG_PATH, JSON.stringify(productionConfig, null, 2));

console.log('🚀 Production Configuration Created!');
console.log('');
console.log('✓ Live posting mode enabled');
console.log('✓ Browser configuration optimized');
console.log('✓ Marketplace endpoints configured'); 
console.log('✓ Retry logic configured');
console.log('');
console.log('📋 Next Steps for Live Posting:');
console.log('1. Deploy to production environment with browser support');
console.log('2. Run cookie capture script in production');
console.log('3. Test live posting with real products');
console.log('');
console.log('🔧 For immediate testing in this environment:');
console.log('   - Enhanced simulation mode remains active');
console.log('   - Realistic URLs and timing are generated');
console.log('   - All features work except actual OLX posting');