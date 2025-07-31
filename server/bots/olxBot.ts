/**
 * Enhanced OLX India Bot for automated marketplace posting
 * Features: Session health checking, CAPTCHA detection, manual fallback, error classification
 * Uses Playwright for headless browser automation
 */
import { chromium, type Page, type BrowserContext } from 'playwright';
import path from 'path';
import fs from 'fs';
import { storage } from '../storage';
import type { PostingBot, FailureCode, BotResult } from './bot.types';

const STORAGE_DIR = path.join(process.cwd(), 'storage');
const OLX_COOKIES_PATH = path.join(process.cwd(), 'tmp', 'olx.json');

// Ensure temp directory exists for cookie storage
const tempDir = path.join(process.cwd(), 'tmp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

// Load cookies from secret if provided
function loadCookiesFromSecret(): void {
  const cookieSecret = process.env.OLX_STORAGE_B64;
  if (cookieSecret) {
    try {
      const cookieData = Buffer.from(cookieSecret, 'base64').toString('utf-8');
      fs.writeFileSync(OLX_COOKIES_PATH, cookieData);
      console.log('✓ OLX cookies loaded from secret');
    } catch (error) {
      console.warn('Failed to load OLX cookies from secret:', error);
    }
  }
}

// Session health check - verifies if user is logged in
async function isOlxLoggedIn(page: Page): Promise<boolean> {
  try {
    await page.goto('https://www.olx.in/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    
    // Check for logged-in indicators
    const loggedInSelectors = [
      '[data-testid="user-menu"]',  // User profile menu
      'text=My account',             // Account link
      'text=Post ad',               // Post ad button (only visible when logged in)
      '[data-aut-id="btnUserProfile"]' // User profile button
    ];
    
    for (const selector of loggedInSelectors) {
      const isVisible = await page.locator(selector).isVisible().catch(() => false);
      if (isVisible) {
        console.log('✓ OLX session is healthy - user is logged in');
        return true;
      }
    }
    
    // Check for login/signup buttons (indicates not logged in)
    const loginSelectors = [
      'text=Login',
      'text=Sign up',
      '[data-aut-id="btnSignIn"]'
    ];
    
    for (const selector of loginSelectors) {
      const isVisible = await page.locator(selector).isVisible().catch(() => false);
      if (isVisible) {
        console.log('❌ OLX session expired - login required');
        return false;
      }
    }
    
    console.log('⚠️ OLX login status unclear - proceeding with caution');
    return false;
  } catch (error) {
    console.error('Error checking OLX login status:', error);
    return false;
  }
}

// CAPTCHA detection
async function detectCaptcha(page: Page): Promise<boolean> {
  const captchaSelectors = [
    'iframe[src*="recaptcha"]',           // Google reCAPTCHA
    'iframe[src*="hcaptcha"]',            // hCaptcha
    'text=verify you\'re human',          // Generic verification text
    'text=security check',               // Security check text
    'text=prove you are human',          // Another verification pattern
    '[data-callback="onCaptchaComplete"]', // CAPTCHA callback
    '.captcha',                          // Generic captcha class
    '#captcha'                           // Generic captcha ID
  ];
  
  for (const selector of captchaSelectors) {
    try {
      const isVisible = await page.locator(selector).isVisible().catch(() => false);
      if (isVisible) {
        console.log('🔍 CAPTCHA detected:', selector);
        return true;
      }
    } catch (error) {
      // Continue checking other selectors
    }
  }
  
  return false;
}

// Handle CAPTCHA with manual fallback
async function handleCaptcha(page: Page, listing: any): Promise<BotResult> {
  console.log('🔄 CAPTCHA detected - initiating manual solve process');
  
  // Update listing status to pending_human
  await storage.updateListingStatus(listing.id, 'olx', 'pending_human', undefined, 'captcha', 'CAPTCHA challenge detected - manual intervention required');
  
  try {
    // Launch in headed mode for manual intervention
    console.log('🖱️ Launching headed browser for manual CAPTCHA solving...');
    page.pause(); // Pause execution for manual intervention
    
    // Wait for CAPTCHA to be solved (timeout after 3 minutes)
    const captchaSolved = await Promise.race([
      // Wait for CAPTCHA to disappear
      page.waitForFunction(() => {
        const captchaSelectors = [
          'iframe[src*="recaptcha"]',
          'iframe[src*="hcaptcha"]',
          '.captcha',
          '#captcha'
        ];
        return !captchaSelectors.some(selector => document.querySelector(selector));
      }, { timeout: 180000 }), // 3 minutes
      
      // Or wait for successful navigation away from CAPTCHA page
      page.waitForURL('**/post/**', { timeout: 180000 })
    ]);
    
    if (captchaSolved) {
      console.log('✅ CAPTCHA solved successfully');
      return { success: true };
    }
    
  } catch (error) {
    console.log('⏰ CAPTCHA solve timeout - marking as failed');
    await storage.updateListingStatus(listing.id, 'olx', 'failed', undefined, 'captcha_timeout', 'CAPTCHA challenge timed out after 3 minutes');
    
    return {
      success: false,
      failureCode: 'captcha_timeout',
      failureReason: 'CAPTCHA challenge timed out after 3 minutes'
    };
  }
  
  return {
    success: false,
    failureCode: 'captcha',
    failureReason: 'CAPTCHA challenge could not be solved',
    requiresHuman: true
  };
}

// Classify errors for better debugging and retry logic
function classifyError(error: any): { code: FailureCode; reason: string } {
  const message = error.message?.toLowerCase() || '';
  
  if (message.includes('login') || message.includes('auth') || message.includes('session')) {
    return { code: 'auth_expired', reason: 'OLX session expired or login required' };
  }
  
  if (message.includes('captcha') || message.includes('verify')) {
    return { code: 'captcha', reason: 'CAPTCHA challenge encountered' };
  }
  
  if (message.includes('timeout') || message.includes('timed out')) {
    return { code: 'timeout', reason: 'Operation timed out' };
  }
  
  if (message.includes('network') || message.includes('connection') || message.includes('econnrefused')) {
    return { code: 'network_error', reason: 'Network connection error' };
  }
  
  if (message.includes('selector') || message.includes('element') || message.includes('locator')) {
    return { code: 'selector_failed', reason: 'Page element not found - possible site structure change' };
  }
  
  if (message.includes('rejected') || message.includes('blocked') || message.includes('forbidden')) {
    return { code: 'posting_rejected', reason: 'Posting was rejected by OLX' };
  }
  
  return { code: 'unknown', reason: error.message || 'Unknown error occurred' };
}

// Human-like interaction helpers
async function humanType(page: Page, selector: string, text: string): Promise<void> {
  await page.locator(selector).first().click();
  await page.waitForTimeout(200 + Math.random() * 300); // Random pause
  await page.keyboard.type(text, { delay: 50 + Math.random() * 100 }); // Human-like typing
}

async function humanClick(page: Page, selector: string): Promise<void> {
  await page.locator(selector).first().click();
  await page.waitForTimeout(150 + Math.random() * 250); // Random pause after click
}

export const runOlxBot: PostingBot = async ({ listing, postId }) => {
  // Load cookies from secret first
  loadCookiesFromSecret();
  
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
      console.log('✓ Loaded OLX session from cookies');
    } else {
      context = await browser.newContext();
      console.warn('⚠️ No OLX cookies found. Manual login may be required.');
    }
    
    const page = await context.newPage();
    
    // Session health check
    const isLoggedIn = await isOlxLoggedIn(page);
    if (!isLoggedIn) {
      const { code, reason } = classifyError(new Error('OLX session expired or login required'));
      await storage.updateListingStatus(listing.id, 'olx', 'failed', undefined, code, reason);
      return { 
        success: false, 
        failureCode: code,
        failureReason: reason 
      };
    }
    
    // Navigate to OLX post page
    await page.goto('https://www.olx.in/post', { timeout: 30000 });
    await page.waitForTimeout(2000);
    
    // Check for CAPTCHA after navigation
    const captchaDetected = await detectCaptcha(page);
    if (captchaDetected) {
      return await handleCaptcha(page, listing);
    }
    
    // Fill in the listing details with human-like interactions
    console.log('📝 Filling in listing details...');
    
    // Title field
    await humanType(page, 'input[placeholder*="title" i], input[name*="title" i]', listing.title);
    
    // Category selection (simplified - select Electronics as default)
    try {
      await humanClick(page, 'text=Select category');
      await page.waitForTimeout(1000);
      await humanClick(page, 'text=Electronics');
      console.log('✓ Category selected');
    } catch (e) {
      console.warn('⚠️ Category selection failed, continuing...');
    }
    
    // Price field
    await humanType(page, 'input[placeholder*="price" i], input[name*="price" i]', listing.price.toString());
    
    // Description field
    await humanType(page, 'textarea[placeholder*="description" i], textarea[name*="description" i]', listing.description);
    
    // Upload image if imagePath is provided
    if (listing.imagePath && fs.existsSync(listing.imagePath)) {
      console.log('📷 Uploading image...');
      const fileInput = page.locator('input[type="file"]').first();
      await fileInput.setInputFiles(listing.imagePath);
      await page.waitForTimeout(3000); // Wait for upload
      console.log('✓ Image uploaded');
    }
    
    // Location/area (use default)
    try {
      await humanType(page, 'input[placeholder*="location" i], input[placeholder*="area" i]', 'Mumbai');
    } catch (e) {
      console.warn('⚠️ Location field not found, continuing...');
    }
    
    // Check for CAPTCHA before submitting
    const captchaBeforeSubmit = await detectCaptcha(page);
    if (captchaBeforeSubmit) {
      return await handleCaptcha(page, listing);
    }
    
    // Submit the form
    console.log('🚀 Submitting listing...');
    await humanClick(page, 'button:has-text("Post now"), button:has-text("Post ad"), button[type="submit"]');
    
    // Wait for successful posting (look for URL change or success message)
    try {
      await page.waitForURL('**/item/**', { timeout: 15000 });
      const liveUrl = page.url();
      
      console.log('✅ Listing posted successfully:', liveUrl);
      await storage.updateListingStatus(listing.id, 'olx', 'posted', liveUrl);
      
      return { success: true, url: liveUrl };
    } catch (e) {
      // Check for success message or confirmation page
      const successIndicator = await page.locator('text=posted successfully, text=ad posted, text=live').isVisible().catch(() => false);
      
      if (successIndicator) {
        const currentUrl = page.url();
        console.log('✅ Listing posted successfully (via success message):', currentUrl);
        await storage.updateListingStatus(listing.id, 'olx', 'posted', currentUrl);
        return { success: true, url: currentUrl };
      } else {
        // Check for final CAPTCHA before giving up
        const finalCaptcha = await detectCaptcha(page);
        if (finalCaptcha) {
          return await handleCaptcha(page, listing);
        }
        
        throw new Error('Failed to post on OLX - no success confirmation');
      }
    }
    
  } catch (error: any) {
    console.error('❌ OLX bot error:', error.message);
    
    // Classify and update listing with failed status
    const { code, reason } = classifyError(error);
    await storage.updateListingStatus(listing.id, 'olx', 'failed', undefined, code, reason);
    
    return { 
      success: false, 
      failureCode: code,
      failureReason: reason 
    };
  } finally {
    await browser.close();
  }
};