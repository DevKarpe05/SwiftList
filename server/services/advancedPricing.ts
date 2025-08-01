import OpenAI from "openai";
import axios from "axios";
import * as cheerio from "cheerio";
import memoize from "memoizee";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

interface MarketplaceComparable {
  title: string;
  price: number;
  condition: string;
  location: string;
  source: string;
  url: string;
  specifications?: string;
}

interface AdvancedPricingInput {
  image_url: string;
  category: string;
  model_hint: string;
  condition: string;
  location: string;
  comps: MarketplaceComparable[];
}

interface AdvancedPricingResult {
  modelGuess: string;
  modelConfidence: number;
  titles: string[];
  description: string;
  pricing: {
    quickPrice: number;
    balancedPrice: number;
    maxPrice: number;
    confidence: 'green' | 'amber' | 'red';
    reasoning: string;
  };
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
}

export class AdvancedPricingService {
  private lastRequestTime = 0;
  private priceCache = new Map<string, AdvancedPricingResult>();
  private cacheExpiry = 15 * 60 * 1000; // 15 minutes cache

  // Memoized scraping functions to avoid duplicate requests
  private scrapeOLX = memoize(this._scrapeOLX.bind(this), { 
    maxAge: 10 * 60 * 1000,
    promise: true 
  });

  private scrapeQuikr = memoize(this._scrapeQuikr.bind(this), { 
    maxAge: 10 * 60 * 1000,
    promise: true 
  });

  private scrapeEbayIndia = memoize(this._scrapeEbayIndia.bind(this), { 
    maxAge: 10 * 60 * 1000,
    promise: true 
  });

  async fetchComparables(
    searchQuery: string, 
    category: string, 
    location: string = 'mumbai'
  ): Promise<MarketplaceComparable[]> {
    const normalizedQuery = searchQuery.toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();
    
    console.log(`🔍 Fetching real marketplace comparables for: "${normalizedQuery}"`);
    
    const results: MarketplaceComparable[] = [];
    
    try {
      // Parallel scraping for better performance
      const [olxResults, quikrResults, ebayResults] = await Promise.allSettled([
        this.scrapeOLX(normalizedQuery, location),
        this.scrapeQuikr(normalizedQuery, location),
        this.scrapeEbayIndia(normalizedQuery)
      ]);

      if (olxResults.status === 'fulfilled') {
        results.push(...olxResults.value);
        console.log(`✅ Source 1 completed: ${olxResults.value.length} listings`);
      } else {
        console.log(`❌ Source 1 failed: ${olxResults.reason}`);
      }

      if (quikrResults.status === 'fulfilled') {
        results.push(...quikrResults.value);
        console.log(`✅ Source 2 completed: ${quikrResults.value.length} listings`);
      } else {
        console.log(`❌ Source 2 failed: ${quikrResults.reason}`);
      }

      if (ebayResults.status === 'fulfilled') {
        results.push(...ebayResults.value);
        console.log(`✅ Source 3 completed: ${ebayResults.value.length} listings`);
      } else {
        console.log(`❌ Source 3 failed: ${ebayResults.reason}`);
      }

    } catch (error) {
      console.error('Error during parallel scraping:', error);
    }

    // Remove duplicates and filter valid prices
    const uniqueResults = this.deduplicateResults(results);
    const filteredResults = uniqueResults.filter(item => item.price > 0 && item.price < 10000000);
    
    console.log(`📊 Total scraped: ${results.length} listings, unique: ${filteredResults.length}`);
    
    if (filteredResults.length >= 2) {
      console.log('Found real marketplace comparables');
      return filteredResults.slice(0, 10); // Limit to top 10 results
    } else {
      console.log('Insufficient real data, using fallback mock data');
      return this.generateFallbackComparables(normalizedQuery);
    }
  }

  private async _scrapeOLX(query: string, location: string): Promise<MarketplaceComparable[]> {
    try {
      const searchUrl = `https://www.olx.in/items/q-${encodeURIComponent(query)}`;
      console.log(`🌐 Scraping OLX: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        },
        timeout: 10000,
      });

      console.log(`✅ Success: Received ${response.data.length} bytes from ${searchUrl}`);
      console.log(`Successfully scraped OLX using: ${searchUrl}`);

      const $ = cheerio.load(response.data);
      const listings: MarketplaceComparable[] = [];

      // Multiple selectors to try
      const selectors = [
        '[data-aut-id="itemBox"]',
        '.EIR5N',
        '._1gn8V',
        '[data-testid="listing-card"]',
        '.listing-card'
      ];

      let itemsFound = false;

      for (const selector of selectors) {
        const items = $(selector);
        if (items.length > 0) {
          console.log(`Found ${items.length} items with selector: ${selector}`);
          
          items.each((index, element) => {
            try {
              const $item = $(element);
              
              // Try different title selectors
              const titleSelectors = ['h2', '.Title', '[data-aut-id="itemTitle"]', 'a[href*="/item/"]'];
              let title = '';
              for (const titleSel of titleSelectors) {
                const titleEl = $item.find(titleSel).first();
                if (titleEl.length > 0) {
                  title = titleEl.text().trim();
                  if (title) break;
                }
              }

              // Try different price selectors
              const priceSelectors = ['._81bX-', '.notranslate', '[data-aut-id="itemPrice"]', '.price'];
              let priceText = '';
              for (const priceSel of priceSelectors) {
                const priceEl = $item.find(priceSel).first();
                if (priceEl.length > 0) {
                  priceText = priceEl.text().trim();
                  if (priceText) break;
                }
              }

              if (title && priceText) {
                const price = this.extractPrice(priceText);
                if (price > 0) {
                  listings.push({
                    title: title.substring(0, 100),
                    price,
                    condition: 'used',
                    location: location,
                    source: 'OLX',
                    url: searchUrl,
                  });
                }
              }
            } catch (itemError) {
              // Continue with next item
            }
          });
          
          itemsFound = true;
          break;
        }
      }

      if (!itemsFound) {
        console.log('No items found with any selector, trying fallback extraction');
        // Fallback: look for any price patterns in the entire page
        const priceRegex = /₹\s*[\d,]+/g;
        const priceMatches = response.data.match(priceRegex);
        
        if (priceMatches && priceMatches.length > 0) {
          const prices = priceMatches
            .map((match: string) => this.extractPrice(match))
            .filter((price: number) => price > 100 && price < 1000000)
            .slice(0, 5);

          prices.forEach((price: number, index: number) => {
            listings.push({
              title: `${query} listing ${index + 1}`,
              price,
              condition: 'used',
              location: location,
              source: 'OLX',
              url: searchUrl,
            });
          });
        }
      }

      console.log(`OLX scraping completed: ${listings.length} listings found`);
      return listings;

    } catch (error) {
      console.error('OLX scraping failed:', error);
      return [];
    }
  }

  private async _scrapeQuikr(query: string, location: string): Promise<MarketplaceComparable[]> {
    try {
      const searchUrl = `https://www.quikr.com/search?query=${encodeURIComponent(query)}&location=${location}`;
      console.log(`🌐 Scraping Quikr: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
        timeout: 10000,
      });

      console.log(`✅ Success: Received ${response.data.length} bytes from ${searchUrl}`);
      
      const $ = cheerio.load(response.data);
      const listings: MarketplaceComparable[] = [];

      // Quikr selectors
      const selectors = ['.item', '.ad-tile', '.listing-item'];
      
      for (const selector of selectors) {
        $(selector).each((index, element) => {
          try {
            const $item = $(element);
            const title = $item.find('h2, .title, .ad-title').first().text().trim();
            const priceText = $item.find('.price, .amount').first().text().trim();
            
            if (title && priceText) {
              const price = this.extractPrice(priceText);
              if (price > 0) {
                listings.push({
                  title: title.substring(0, 100),
                  price,
                  condition: 'used',
                  location: location,
                  source: 'Quikr',
                  url: searchUrl,
                });
              }
            }
          } catch (itemError) {
            // Continue with next item
          }
        });
        
        if (listings.length > 0) break;
      }

      console.log(`Quikr scraping completed: ${listings.length} listings found`);
      return listings;

    } catch (error) {
      console.error('Quikr scraping failed:', error);
      return [];
    }
  }

  private async _scrapeEbayIndia(query: string): Promise<MarketplaceComparable[]> {
    try {
      const searchUrl = `https://www.ebay.in/sch/i.html?_nkw=${encodeURIComponent(query)}&_sacat=0&_dmd=1&_ipg=50`;
      console.log(`🌐 Scraping eBay India: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
        timeout: 10000,
      });

      console.log(`✅ Success: Received ${response.data.length} bytes from ${searchUrl}`);
      
      const $ = cheerio.load(response.data);
      const listings: MarketplaceComparable[] = [];

      $('.s-item').each((index, element) => {
        try {
          const $item = $(element);
          const title = $item.find('.s-item__title').text().trim();
          const priceText = $item.find('.s-item__price').text().trim();
          
          if (title && priceText && !title.includes('Shop on eBay')) {
            const price = this.extractPrice(priceText);
            if (price > 0) {
              listings.push({
                title: title.substring(0, 100),
                price,
                condition: 'used',
                location: 'India',
                source: 'eBay India',
                url: searchUrl,
              });
            }
          }
        } catch (itemError) {
          // Continue with next item
        }
      });

      console.log(`eBay India scraping completed: ${listings.length} listings found`);
      return listings;

    } catch (error) {
      console.error('eBay India scraping failed:', error);
      return [];
    }
  }

  private extractPrice(priceText: string): number {
    const cleanPrice = priceText
      .replace(/[₹,\s]/g, '')
      .replace(/[^\d.-]/g, '')
      .trim();
    
    const price = parseFloat(cleanPrice);
    return isNaN(price) ? 0 : Math.round(price);
  }

  private deduplicateResults(results: MarketplaceComparable[]): MarketplaceComparable[] {
    const seen = new Set<string>();
    return results.filter(item => {
      const key = `${item.title.toLowerCase()}-${item.price}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private generateFallbackComparables(query: string): MarketplaceComparable[] {
    // Minimal fallback - will trigger AI-only pricing
    return [];
  }

  async generateAdvancedPricing(input: AdvancedPricingInput): Promise<AdvancedPricingResult> {
    const cacheKey = `${input.model_hint}-${input.condition}-${input.location}`.toLowerCase().replace(/\s+/g, '-');
    
    // Check cache
    const cached = this.priceCache.get(cacheKey);
    if (cached) {
      console.log(`📋 Using cached advanced pricing for: ${cacheKey}`);
      return cached;
    }

    // Rate limiting
    const now = Date.now();
    if (now - this.lastRequestTime < 2000) {
      await new Promise(resolve => setTimeout(resolve, 2000 - (now - this.lastRequestTime)));
    }
    this.lastRequestTime = Date.now();

    try {
      const prompt = `You are FlipBot's pricing AI specialist for the Indian resale market. Analyze this product using both the image and real marketplace comparables to provide accurate pricing.

PRODUCT DETAILS:
- Image URL: ${input.image_url}
- Category: ${input.category}
- Condition: ${input.condition}
- Location: ${input.location}
- Model Hint: ${input.model_hint}

REAL MARKETPLACE COMPARABLES:
${input.comps.map(comp => `• ${comp.title} - ₹${comp.price} (${comp.source}, ${comp.condition})`).join('\n')}

INSTRUCTIONS:
1. Identify the exact product from the image (brand, model, specifications)
2. Analyze the real marketplace data to understand current pricing trends
3. Apply condition-based adjustments based on Indian market standards
4. Generate 3 pricing tiers: Quick Sale (15% below market), Balanced (market rate), Premium (10% above market)
5. Create natural, human-friendly listing copy
6. Provide confidence scoring based on image clarity and comparable data quality

OUTPUT FORMAT (JSON only):
{
  "modelGuess": "Brand Model Specifications",
  "modelConfidence": 0.85,
  "titles": ["Title 1", "Title 2", "Title 3"],
  "description": "Natural listing description...",
  "pricing": {
    "quickPrice": 45000,
    "balancedPrice": 50000,
    "maxPrice": 55000,
    "confidence": "green",
    "reasoning": "Based on X comparable listings averaging ₹Y"
  },
  "appliedFactors": [
    {"factor": "Market Analysis", "impact": 5, "description": "Based on real comparables"}
  ]
}

PRICING RULES:
- Use real comparable data as primary pricing source
- Apply Indian market depreciation patterns
- Ensure quickPrice < balancedPrice < maxPrice
- Consider location-based pricing variations
- Factor in condition impact: new (+20%), like-new (+10%), good (baseline), fair (-20%), needs-repair (-40%)`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: input.image_url } }
            ]
          }
        ],
        max_tokens: 1000,
        temperature: 0.3,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      const result = JSON.parse(content) as AdvancedPricingResult;
      
      // Validate and cache result
      if (result.pricing.quickPrice && result.pricing.balancedPrice && result.pricing.maxPrice) {
        this.priceCache.set(cacheKey, result);
        console.log(`💰 ADVANCED PRICING: Quick: ₹${result.pricing.quickPrice.toLocaleString()}, Balanced: ₹${result.pricing.balancedPrice.toLocaleString()}, Premium: ₹${result.pricing.maxPrice.toLocaleString()}`);
        return result;
      } else {
        throw new Error("Invalid pricing structure in AI response");
      }

    } catch (error) {
      console.error("Advanced pricing failed:", error);
      throw error;
    }
  }
}

export const advancedPricingService = new AdvancedPricingService();