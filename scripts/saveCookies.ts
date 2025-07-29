#!/usr/bin/env tsx
/**
 * Helper script to store marketplace login cookies
 * Usage:
 *   npm run save:olx   # logs in to OLX, then press Enter to save cookies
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
  
  const context = await chromium.launchPersistentContext('tmp', { 
    headless: false,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await context.newPage();
  await page.goto(url);
  
  console.log('➡️  Log in manually to the marketplace, then hit Enter here to save cookies');
  
  process.stdin.once('data', async () => {
    const cookiePath = path.join(storageDir, `${storageFile}.json`);
    await context.storageState({ path: cookiePath });
    console.log(`✅ Cookies saved to ${cookiePath}`);
    await context.close();
    process.exit(0);
  });
})().catch(console.error);