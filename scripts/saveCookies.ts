#!/usr/bin/env tsx
/**
 * Helper script to store marketplace login cookies
 * Usage:
 *   tsx scripts/saveCookies.ts https://www.olx.in/ olx
 */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const url = process.argv[2];         // e.g. https://www.olx.in/
const storageFile = process.argv[3]; // e.g. olx

if (!url || !storageFile) {
  console.log('Usage: tsx scripts/saveCookies.ts <url> <storageFile>');
  console.log('Example: tsx scripts/saveCookies.ts https://www.olx.in/ olx');
  process.exit(1);
}

(async () => {
  const storageDir = path.join(process.cwd(), 'storage');
  
  // Ensure storage directory exists
  if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir, { recursive: true });
  }
  
  console.log('🚀 Launching browser to save OLX login cookies...');
  
  try {
    const context = await chromium.launchPersistentContext('tmp', { 
      headless: false,
      args: [
        '--no-sandbox', 
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run'
      ]
    });
    
    const page = await context.newPage();
    
    console.log(`📱 Opening ${url}...`);
    await page.goto(url, { timeout: 30000 });
    
    console.log('➡️  Please log in manually to OLX in the browser window');
    console.log('➡️  Once logged in successfully, press Enter here to save cookies');
    
    // Wait for user input
    process.stdin.once('data', async () => {
      try {
        const cookiePath = path.join(storageDir, `${storageFile}.json`);
        await context.storageState({ path: cookiePath });
        console.log(`✅ Cookies successfully saved to ${cookiePath}`);
        console.log('🎉 You can now use live OLX posting!');
        await context.close();
        process.exit(0);
      } catch (error) {
        console.error('❌ Failed to save cookies:', error);
        process.exit(1);
      }
    });
    
  } catch (error) {
    console.error('❌ Browser launch failed:', error);
    console.log('💡 This might be due to missing system dependencies.');
    console.log('💡 For now, the system will continue using simulation mode.');
    process.exit(1);
  }
})().catch(console.error);