// Direct test of OLX scraping to debug the market pricing
import axios from 'axios';
import * as cheerio from 'cheerio';

async function testOLXScraping() {
  try {
    const query = 'macbook pro';
    const url = `https://www.olx.in/items/q-${encodeURIComponent(query)}`;
    
    console.log(`Testing OLX URL: ${url}`);
    
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
      timeout: 15000
    });
    
    console.log(`Response status: ${response.status}`);
    console.log(`Response size: ${response.data.length} characters`);
    
    const $ = cheerio.load(response.data);
    
    // Log all possible elements that might contain listings
    console.log('\n=== Analyzing page structure ===');
    
    const possibleSelectors = [
      '[data-testid="listing-card"]',
      '.EIR5N',
      '._2gr8d',
      '.nap0ym',
      '[data-aut-id="itemBox"]',
      '[class*="card"]',
      '[class*="listing"]',
      '[class*="item"]'
    ];
    
    for (const selector of possibleSelectors) {
      const count = $(selector).length;
      if (count > 0) {
        console.log(`Found ${count} elements with selector: ${selector}`);
        
        // Sample the first element
        const first = $(selector).first();
        console.log(`Sample HTML:`, first.html()?.substring(0, 200) + '...');
      }
    }
    
    // Look for price patterns
    const pricePatterns = ['₹', 'Rs', 'INR', 'price'];
    for (const pattern of pricePatterns) {
      const matches = response.data.match(new RegExp(pattern, 'gi'));
      if (matches) {
        console.log(`Found ${matches.length} matches for "${pattern}"`);
      }
    }
    
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

// Run the test
testOLXScraping();