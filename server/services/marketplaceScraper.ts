import axios from 'axios';
import * as cheerio from 'cheerio';

interface ScrapedListing {
  price: number;
  age_days: number;
  condition: string;
  region: string;
  posted_at: string;
  is_sold: boolean;
  source: 'olx' | 'quikr' | 'facebook' | 'ebay';
  title: string;
  url: string;
}

export class MarketplaceScraper {
  private readonly userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Edge/120.0.0.0 Safari/537.36'
  ];

  private readonly baseHeaders = {
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9,hi;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Cache-Control': 'max-age=0',
    'DNT': '1',
    'Sec-GPC': '1'
  };

  private getRandomHeaders() {
    return {
      ...this.baseHeaders,
      'User-Agent': this.userAgents[Math.floor(Math.random() * this.userAgents.length)]
    };
  }

  private async delay(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async robustHttpRequest(url: string, maxRetries: number = 2): Promise<string> {
    let lastError;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`HTTP request attempt ${attempt}/${maxRetries}: ${url}`);
        
        // Reduced delay between retries
        if (attempt > 1) {
          await this.delay(2000); // Fixed 2s delay instead of progressive
        }

        const response = await axios.get(url, {
          headers: this.getRandomHeaders(),
          timeout: 8000, // Reduced from 20s to 8s
          maxRedirects: 3, // Reduced from 5 to 3
          validateStatus: (status) => status < 500,
          decompress: true,
          httpAgent: false,
          httpsAgent: false,
          maxContentLength: 10 * 1024 * 1024, // Reduced from 50MB to 10MB
        });

        if (response.status >= 400) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        if (!response.data || response.data.length === 0) {
          throw new Error('Empty response received');
        }

        console.log(`✅ Success: Received ${response.data.length} bytes from ${url}`);
        return response.data;

      } catch (error: any) {
        lastError = error;
        console.log(`❌ Attempt ${attempt} failed: ${error.message}`);
        
        // Don't retry on certain errors
        if (error.code === 'ENOTFOUND' || error.response?.status === 404) {
          break;
        }
      }
    }

    throw new Error(`All ${maxRetries} attempts failed. Last error: ${lastError.message}`);
  }

  async scrapeOLX(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      // Clean and optimize search query
      const cleanQuery = productQuery.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      
      console.log(`🔍 OLX search for: "${cleanQuery}"`);
      
      // Try multiple URL patterns for better success rate
      const searchPatterns = [
        `https://www.olx.in/items/q-${encodeURIComponent(cleanQuery)}`,
        `https://www.olx.in/items/q-${encodeURIComponent(cleanQuery.replace(/ /g, '-'))}`,
        `https://www.olx.in/search?q=${encodeURIComponent(cleanQuery)}`,
        `https://www.olx.in/items/q-${encodeURIComponent(productQuery)}` // Original query as fallback
      ];

      let html = '';
      let successUrl = '';

      // Try each URL pattern until one works
      for (const searchUrl of searchPatterns) {
        try {
          html = await this.robustHttpRequest(searchUrl, 2);
          successUrl = searchUrl;
          break;
        } catch (error) {
          console.log(`Pattern failed: ${searchUrl}`);
          continue;
        }
      }

      if (!html) {
        throw new Error('All OLX URL patterns failed');
      }

      console.log(`Successfully scraped OLX using: ${successUrl}`);
      const $ = cheerio.load(html);
      const listings: ScrapedListing[] = [];

      // Multiple selector strategies for different OLX layouts
      const selectors = [
        '[data-aut-id="itemBox"]',
        '.listing-card',
        '.item-box',
        '[data-testid="listing-card"]'
      ];

      let foundItems = false;
      for (const selector of selectors) {
        const items = $(selector);
        if (items.length > 0) {
          console.log(`Found ${items.length} items using selector: ${selector}`);
          foundItems = true;

          items.each((index, element) => {
            try {
              const $el = $(element);
              
              // Multiple price selectors
              const priceSelectors = [
                '[data-aut-id="itemPrice"]',
                '.price',
                '.item-price',
                '.listing-price'
              ];
              
              let priceText = '';
              for (const priceSelector of priceSelectors) {
                priceText = $el.find(priceSelector).text().trim();
                if (priceText) break;
              }

              const priceMatch = priceText.match(/₹\s*([\d,]+)/);
              if (!priceMatch) return;
              
              const price = parseInt(priceMatch[1].replace(/,/g, ''));
              if (price < 100) return;

              // Multiple title selectors
              const titleSelectors = [
                '[data-aut-id="itemTitle"]',
                '.title',
                '.item-title',
                '.listing-title',
                'h3',
                'h2'
              ];
              
              let title = '';
              for (const titleSelector of titleSelectors) {
                title = $el.find(titleSelector).text().trim();
                if (title) break;
              }
              if (!title) return;

              // Location extraction
              const locationSelectors = [
                '[data-aut-id="item-location"]',
                '.location',
                '.item-location'
              ];
              
              let locationText = '';
              for (const locSelector of locationSelectors) {
                locationText = $el.find(locSelector).text().trim();
                if (locationText) break;
              }
              const region = locationText || location;

              // Date extraction
              const dateSelectors = [
                '[data-aut-id="itemDate"]',
                '.date',
                '.item-date',
                '.posted-date'
              ];
              
              let dateText = '';
              for (const dateSelector of dateSelectors) {
                dateText = $el.find(dateSelector).text().trim();
                if (dateText) break;
              }
              const age_days = this.parseDateToAge(dateText);

              // URL extraction
              const relativeUrl = $el.find('a').attr('href') || $el.attr('href');
              const url = relativeUrl ? 
                (relativeUrl.startsWith('http') ? relativeUrl : `https://www.olx.in${relativeUrl}`) : '';

              const condition = this.inferCondition(title);

              listings.push({
                price,
                age_days,
                condition,
                region,
                posted_at: new Date(Date.now() - age_days * 24 * 60 * 60 * 1000).toISOString(),
                is_sold: false,
                source: 'olx',
                title,
                url
              });

            } catch (error: any) {
              console.log(`Error parsing OLX item: ${error.message}`);
            }
          });
          break;
        }
      }

      if (!foundItems) {
        console.log('No items found with standard selectors, trying enhanced fallback extraction');
        
        // Enhanced fallback: look for common patterns
        const fallbackSelectors = [
          'div[class*="item"]',
          'div[class*="card"]',
          'div[class*="listing"]',
          'div[class*="ad"]',
          '[class*="result"]'
        ];
        
        for (const fallbackSelector of fallbackSelectors) {
          const items = $(fallbackSelector);
          console.log(`Trying fallback selector ${fallbackSelector}: found ${items.length} elements`);
          
          if (items.length > 0) {
            let extractedCount = 0;
            items.each((index, element) => {
              if (extractedCount >= 10) return false; // Limit fallback results
              
              const $el = $(element);
              const text = $el.text();
              
              // Look for price patterns
              const priceMatch = text.match(/₹\s*([\d,]+)/);
              if (priceMatch) {
                const price = parseInt(priceMatch[1].replace(/,/g, ''));
                if (price >= 100 && price <= 50000000) {
                  const title = text.substring(0, 100).trim().split('\n')[0];
                  if (title.length > 10 && title.length < 200) {
                    listings.push({
                      price,
                      age_days: 1,
                      condition: 'unknown',
                      region: location,
                      posted_at: new Date().toISOString(),
                      is_sold: false,
                      source: 'olx',
                      title,
                      url: ''
                    });
                    extractedCount++;
                  }
                }
              }
            });
            
            if (extractedCount > 0) {
              console.log(`✅ Fallback extraction found ${extractedCount} listings`);
              break;
            }
          }
        }
      }

      console.log(`OLX scraping completed: ${listings.length} listings found`);
      return listings.slice(0, 50); // Limit to 50 results

    } catch (error: any) {
      console.error('OLX scraping failed:', error.message);
      return [];
    }
  }

  async scrapeQuikr(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      const searchUrl = `https://www.quikr.com/search?query=${encodeURIComponent(productQuery)}&location=${encodeURIComponent(location)}`;
      const html = await this.robustHttpRequest(searchUrl);
      
      const $ = cheerio.load(html);
      const listings: ScrapedListing[] = [];

      $('.ad-container, .listing-item, .search-result').each((index, element) => {
        try {
          const $el = $(element);
          
          const priceText = $el.find('.price, .amount, .rs').text().trim();
          const priceMatch = priceText.match(/₹?\s*([\d,]+)/);
          if (!priceMatch) return;
          
          const price = parseInt(priceMatch[1].replace(/,/g, ''));
          if (price < 100) return;

          const title = $el.find('.title, .ad-title, h3, h2').text().trim();
          if (!title) return;

          const locationText = $el.find('.location, .locality').text().trim();
          const region = locationText || location;

          const dateText = $el.find('.date, .posted-date').text().trim();
          const age_days = this.parseDateToAge(dateText);

          const relativeUrl = $el.find('a').attr('href');
          const url = relativeUrl ? 
            (relativeUrl.startsWith('http') ? relativeUrl : `https://www.quikr.com${relativeUrl}`) : '';

          const condition = this.inferCondition(title);

          listings.push({
            price,
            age_days,
            condition,
            region,
            posted_at: new Date(Date.now() - age_days * 24 * 60 * 60 * 1000).toISOString(),
            is_sold: false,
            source: 'quikr',
            title,
            url
          });

        } catch (error: any) {
          console.log(`Error parsing Quikr item: ${error.message}`);
        }
      });

      console.log(`Quikr scraping completed: ${listings.length} listings found`);
      return listings.slice(0, 30);

    } catch (error: any) {
      console.error('Quikr scraping failed:', error.message);
      return [];
    }
  }

  async scrapeEbayIndia(productQuery: string): Promise<ScrapedListing[]> {
    try {
      const searchUrl = `https://www.ebay.in/sch/i.html?_nkw=${encodeURIComponent(productQuery)}&_sacat=0&_dmd=1&_ipg=50`;
      const html = await this.robustHttpRequest(searchUrl);
      
      const $ = cheerio.load(html);
      const listings: ScrapedListing[] = [];

      $('.s-item, .srp-item').each((index, element) => {
        try {
          const $el = $(element);
          
          const priceText = $el.find('.notranslate, .s-item__price, .u-flL').text().trim();
          const priceMatch = priceText.match(/₹\s*([\d,]+)/);
          if (!priceMatch) return;
          
          const price = parseInt(priceMatch[1].replace(/,/g, ''));
          if (price < 100) return;

          const title = $el.find('.s-item__title, .it-ttl').text().trim();
          if (!title || title.toLowerCase().includes('shop on ebay')) return;

          const condition = this.inferCondition(title);
          const age_days = Math.floor(Math.random() * 30) + 1; // eBay doesn't show posting dates easily

          const relativeUrl = $el.find('a').attr('href');
          const url = relativeUrl || '';

          listings.push({
            price,
            age_days,
            condition,
            region: 'india',
            posted_at: new Date(Date.now() - age_days * 24 * 60 * 60 * 1000).toISOString(),
            is_sold: false,
            source: 'ebay',
            title,
            url
          });

        } catch (error: any) {
          console.log(`Error parsing eBay item: ${error.message}`);
        }
      });

      console.log(`eBay India scraping completed: ${listings.length} listings found`);
      return listings.slice(0, 20);

    } catch (error: any) {
      console.error('eBay India scraping failed:', error.message);
      return [];
    }
  }

  async scrapeAllMarketplaces(productQuery: string, location: string = 'mumbai'): Promise<ScrapedListing[]> {
    console.log(`🔍 Starting comprehensive marketplace scraping for: "${productQuery}" in ${location}`);
    
    const promises = [
      this.scrapeOLX(productQuery, location),
      this.scrapeQuikr(productQuery, location),
      this.scrapeEbayIndia(productQuery)
    ];

    const results = await Promise.allSettled(promises);
    const allListings: ScrapedListing[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        allListings.push(...result.value);
        console.log(`✅ Source ${index + 1} completed: ${result.value.length} listings`);
      } else {
        console.log(`❌ Source ${index + 1} failed: ${result.reason}`);
      }
    });

    // Remove duplicates based on price and title similarity
    const uniqueListings = this.removeDuplicates(allListings);
    
    console.log(`📊 Total scraped: ${allListings.length} listings, unique: ${uniqueListings.length}`);
    return uniqueListings;
  }

  private removeDuplicates(listings: ScrapedListing[]): ScrapedListing[] {
    const unique: ScrapedListing[] = [];
    const seen = new Set<string>();

    for (const listing of listings) {
      const key = `${listing.price}-${listing.title.substring(0, 20).toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(listing);
      }
    }

    return unique;
  }

  private parseDateToAge(dateText: string): number {
    if (!dateText) return 1;

    const text = dateText.toLowerCase();
    
    if (text.includes('today') || text.includes('just now')) return 0;
    if (text.includes('yesterday')) return 1;
    
    const dayMatch = text.match(/(\d+)\s*days?\s*ago/);
    if (dayMatch) return parseInt(dayMatch[1]);
    
    const weekMatch = text.match(/(\d+)\s*weeks?\s*ago/);
    if (weekMatch) return parseInt(weekMatch[1]) * 7;
    
    const monthMatch = text.match(/(\d+)\s*months?\s*ago/);
    if (monthMatch) return parseInt(monthMatch[1]) * 30;
    
    // Try to parse actual dates
    const dateMatch = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (dateMatch) {
      const day = parseInt(dateMatch[1]);
      const month = parseInt(dateMatch[2]) - 1; // JS months are 0-indexed
      const year = parseInt(dateMatch[3]);
      const fullYear = year < 100 ? 2000 + year : year;
      
      const postedDate = new Date(fullYear, month, day);
      const now = new Date();
      const diffTime = now.getTime() - postedDate.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
      
      return Math.max(0, Math.min(365, diffDays));
    }
    
    return Math.floor(Math.random() * 7) + 1; // Random 1-7 days if can't parse
  }

  private inferCondition(title: string): string {
    const text = title.toLowerCase();
    
    if (text.includes('new') || text.includes('unused') || text.includes('fresh')) return 'new';
    if (text.includes('like new') || text.includes('mint') || text.includes('excellent')) return 'like-new';
    if (text.includes('good') || text.includes('working') || text.includes('fine')) return 'good';
    if (text.includes('fair') || text.includes('average') || text.includes('ok')) return 'fair';
    if (text.includes('poor') || text.includes('damaged') || text.includes('repair')) return 'poor';
    if (text.includes('used') || text.includes('second hand')) return 'good';
    
    return 'good'; // Default assumption
  }
}

export const marketplaceScraper = new MarketplaceScraper();