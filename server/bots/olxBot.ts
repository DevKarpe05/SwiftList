/**
 * OLX India Bot for automated marketplace posting
 * Uses Playwright for headless browser automation
 */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { storage } from '../storage';
import type { PostingBot } from './bot.types';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const OLX_COOKIES_PATH = path.join(STORAGE_DIR, 'olx.json');

// Ensure storage directory exists
if (!fs.existsSync(STORAGE_DIR)) {
  fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

export const runOlxBot: PostingBot = async ({ listing, postId }) => {
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  let context;
  
  try {
    // Load saved cookies if they exist
    if (fs.existsSync(OLX_COOKIES_PATH)) {
      context = await browser.newContext({
        storageState: OLX_COOKIES_PATH,
      });
    } else {
      context = await browser.newContext();
      console.warn('No OLX cookies found. Manual login may be required.');
    }
    
    const page = await context.newPage();
    
    // Navigate to OLX post page
    await page.goto('https://www.olx.in/post', { timeout: 30000 });
    
    // Wait for page to load
    await page.waitForTimeout(2000);
    
    // Check if login is required
    const loginRequired = await page.locator('text=Login').isVisible().catch(() => false);
    if (loginRequired) {
      throw new Error('OLX login required. Please run cookie setup first.');
    }
    
    // Fill in the listing details
    // Title field
    await page.locator('input[placeholder*="title" i], input[name*="title" i]').first().fill(listing.title);
    
    // Category selection (simplified - select Electronics as default)
    try {
      await page.locator('text=Select category').click();
      await page.waitForTimeout(1000);
      await page.locator('text=Electronics').first().click();
    } catch (e) {
      console.warn('Category selection failed, continuing...');
    }
    
    // Price field
    await page.locator('input[placeholder*="price" i], input[name*="price" i]').first().fill(listing.price.toString());
    
    // Description field
    await page.locator('textarea[placeholder*="description" i], textarea[name*="description" i]').first().fill(listing.description);
    
    // Upload image if imagePath is provided
    if (listing.imagePath && fs.existsSync(listing.imagePath)) {
      const fileInput = page.locator('input[type="file"]').first();
      await fileInput.setInputFiles(listing.imagePath);
      // Wait for image upload
      await page.waitForTimeout(3000);
    }
    
    // Location/area (use default)
    try {
      await page.locator('input[placeholder*="location" i], input[placeholder*="area" i]').first().fill('Mumbai');
    } catch (e) {
      console.warn('Location field not found, continuing...');
    }
    
    // Submit the form
    await page.locator('button:has-text("Post now"), button:has-text("Post ad"), button[type="submit"]').first().click();
    
    // Wait for successful posting (look for URL change or success message)
    try {
      await page.waitForURL('**/item/**', { timeout: 15000 });
      const liveUrl = page.url();
      
      // Update listing with success status
      await storage.updateListingStatus(listing.id, 'olx', 'posted', liveUrl);
      
      return { success: true, url: liveUrl };
    } catch (e) {
      // Check for success message or confirmation page
      const successIndicator = await page.locator('text=posted successfully, text=ad posted, text=live').isVisible().catch(() => false);
      
      if (successIndicator) {
        const currentUrl = page.url();
        await storage.updateListingStatus(listing.id, 'olx', 'posted', currentUrl);
        return { success: true, url: currentUrl };
      } else {
        throw new Error('Failed to post on OLX - no success confirmation');
      }
    }
    
  } catch (error: any) {
    console.error('OLX bot error:', error.message);
    
    // Update listing with failed status
    await storage.updateListingStatus(listing.id, 'olx', 'failed');
    
    return { 
      success: false, 
      failureReason: error.message 
    };
  } finally {
    await browser.close();
  }
};