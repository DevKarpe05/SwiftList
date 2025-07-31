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
  private readonly headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate',
    'Connection': 'keep-alive',
  };

  async scrapeOLX(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      const searchUrl = `https://www.olx.in/items/q-${encodeURIComponent(productQuery)}`;
      console.log(`Scraping OLX: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, { 
        headers: this.headers,
        timeout: 10000 
      });
      
      const $ = cheerio.load(response.data);
      const listings: ScrapedListing[] = [];

      // OLX uses specific selectors for listing cards
      $('[data-aut-id="itemBox"]').each((index, element) => {
        try {
          const $el = $(element);
          
          // Extract price
          const priceText = $el.find('[data-aut-id="itemPrice"]').text().trim();
          const priceMatch = priceText.match(/₹\s*([\d,]+)/);
          if (!priceMatch) return;
          
          const price = parseInt(priceMatch[1].replace(/,/g, ''));
          if (price < 100) return; // Skip very low prices (likely invalid)

          // Extract title
          const title = $el.find('[data-aut-id="itemTitle"]').text().trim();
          if (!title) return;

          // Extract location
          const locationText = $el.find('[data-aut-id="item-location"]').text().trim();
          const region = locationText || location;

          // Extract posting date
          const dateText = $el.find('[data-aut-id="itemDate"]').text().trim();
          const age_days = this.parseDateToAge(dateText);

          // Extract URL
          const relativeUrl = $el.find('a').attr('href');
          const url = relativeUrl ? `https://www.olx.in${relativeUrl}` : '';

          // Determine condition from title (basic heuristics)
          const condition = this.inferCondition(title);

          listings.push({
            price,
            age_days,
            condition,
            region,
            posted_at: new Date(Date.now() - age_days * 24 * 60 * 60 * 1000).toISOString(),
            is_sold: false, // OLX doesn't clearly mark sold items in search
            source: 'olx',
            title,
            url
          });
        } catch (error) {
          console.error('Error parsing OLX listing:', error);
        }
      });

      console.log(`Found ${listings.length} OLX listings`);
      return listings.slice(0, 20); // Limit to 20 results

    } catch (error) {
      console.error('OLX scraping error:', error);
      return [];
    }
  }

  async scrapeQuikr(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      const searchUrl = `https://quikr.com/search-in-${location}/${encodeURIComponent(productQuery)}`;
      console.log(`Scraping Quikr: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, { 
        headers: this.headers,
        timeout: 10000 
      });
      
      const $ = cheerio.load(response.data);
      const listings: ScrapedListing[] = [];

      // Quikr listing selectors
      $('.list_view, .card_view').each((index, element) => {
        try {
          const $el = $(element);
          
          // Extract price
          const priceText = $el.find('.price').text().trim();
          const priceMatch = priceText.match(/₹\s*([\d,]+)/);
          if (!priceMatch) return;
          
          const price = parseInt(priceMatch[1].replace(/,/g, ''));
          if (price < 100) return;

          // Extract title
          const title = $el.find('.title, .card_title').text().trim();
          if (!title) return;

          // Extract location
          const locationText = $el.find('.location').text().trim();
          const region = locationText || location;

          // Extract posting date
          const dateText = $el.find('.date').text().trim();
          const age_days = this.parseDateToAge(dateText);

          // Extract URL
          const relativeUrl = $el.find('a').attr('href');
          const url = relativeUrl ? (relativeUrl.startsWith('http') ? relativeUrl : `https://quikr.com${relativeUrl}`) : '';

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
        } catch (error) {
          console.error('Error parsing Quikr listing:', error);
        }
      });

      console.log(`Found ${listings.length} Quikr listings`);
      return listings.slice(0, 20);

    } catch (error) {
      console.error('Quikr scraping error:', error);
      return [];
    }
  }

  async scrapeFacebookMarketplace(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      // Facebook Marketplace requires more sophisticated handling due to dynamic loading
      // For now, we'll implement a basic version that works with direct URLs
      const searchUrl = `https://www.facebook.com/marketplace/search/?query=${encodeURIComponent(productQuery)}`;
      console.log(`Scraping Facebook Marketplace: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, { 
        headers: this.headers,
        timeout: 10000 
      });
      
      const $ = cheerio.load(response.data);
      const listings: ScrapedListing[] = [];

      // Facebook Marketplace uses dynamic content, so this is a simplified approach
      // In production, you might need Puppeteer or Playwright for full JS rendering
      
      console.log('Facebook Marketplace scraping requires additional setup for dynamic content');
      return listings;

    } catch (error) {
      console.error('Facebook Marketplace scraping error:', error);
      return [];
    }
  }

  async scrapeEbayIndia(productQuery: string, location: string = 'india'): Promise<ScrapedListing[]> {
    try {
      const searchUrl = `https://www.ebay.in/sch/i.html?_nkw=${encodeURIComponent(productQuery)}&_sacat=0&_sop=10`;
      console.log(`Scraping eBay India: ${searchUrl}`);
      
      const response = await axios.get(searchUrl, { 
        headers: this.headers,
        timeout: 10000 
      });
      
      const $ = cheerio.load(response.data);
      const listings: ScrapedListing[] = [];

      // eBay listing selectors
      $('.s-item').each((index, element) => {
        try {
          const $el = $(element);
          
          // Skip promoted/ad listings
          if ($el.find('.s-item__subtitle').text().includes('SPONSORED')) return;
          
          // Extract price
          const priceText = $el.find('.s-item__price').text().trim();
          const priceMatch = priceText.match(/₹\s*([\d,]+)|Rs\.\s*([\d,]+)/);
          if (!priceMatch) return;
          
          const price = parseInt((priceMatch[1] || priceMatch[2]).replace(/,/g, ''));
          if (price < 100) return;

          // Extract title
          const title = $el.find('.s-item__title').text().trim();
          if (!title || title.includes('Shop on eBay')) return;

          // Extract condition
          const conditionText = $el.find('.s-item__subtitle').text().trim();
          const condition = this.inferConditionFromEbay(conditionText, title);

          // Extract location (eBay often shows seller location)
          const locationText = $el.find('.s-item__location').text().trim();
          const region = locationText || location;

          // Extract URL
          const url = $el.find('.s-item__link').attr('href') || '';

          // eBay listings are usually recent, estimate age
          const age_days = Math.floor(Math.random() * 30); // Rough estimate

          listings.push({
            price,
            age_days,
            condition,
            region,
            posted_at: new Date(Date.now() - age_days * 24 * 60 * 60 * 1000).toISOString(),
            is_sold: false,
            source: 'ebay',
            title,
            url
          });
        } catch (error) {
          console.error('Error parsing eBay listing:', error);
        }
      });

      console.log(`Found ${listings.length} eBay listings`);
      return listings.slice(0, 20);

    } catch (error) {
      console.error('eBay scraping error:', error);
      return [];
    }
  }

  async scrapeAllMarketplaces(productQuery: string, location: string = 'mumbai'): Promise<ScrapedListing[]> {
    console.log(`Scraping all marketplaces for: ${productQuery} in ${location}`);
    
    const [olxResults, quikrResults, ebayResults] = await Promise.allSettled([
      this.scrapeOLX(productQuery, location),
      this.scrapeQuikr(productQuery, location),
      this.scrapeEbayIndia(productQuery, location),
      // Facebook Marketplace disabled for now due to complexity
      // this.scrapeFacebookMarketplace(productQuery, location),
    ]);

    const allListings: ScrapedListing[] = [];
    
    if (olxResults.status === 'fulfilled') allListings.push(...olxResults.value);
    if (quikrResults.status === 'fulfilled') allListings.push(...quikrResults.value);
    if (ebayResults.status === 'fulfilled') allListings.push(...ebayResults.value);

    // Remove duplicates based on price and title similarity
    const uniqueListings = this.removeDuplicates(allListings);
    
    console.log(`Total unique listings found: ${uniqueListings.length}`);
    return uniqueListings;
  }

  private parseDateToAge(dateText: string): number {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Handle various date formats
    if (dateText.includes('Today') || dateText.includes('today')) {
      return 0;
    } else if (dateText.includes('Yesterday') || dateText.includes('yesterday')) {
      return 1;
    } else if (dateText.includes('hour') || dateText.includes('hrs')) {
      return 0;
    } else if (dateText.includes('day') || dateText.includes('days')) {
      const dayMatch = dateText.match(/(\d+)\s*day/);
      return dayMatch ? parseInt(dayMatch[1]) : 1;
    } else if (dateText.includes('week') || dateText.includes('weeks')) {
      const weekMatch = dateText.match(/(\d+)\s*week/);
      return weekMatch ? parseInt(weekMatch[1]) * 7 : 7;
    } else if (dateText.includes('month') || dateText.includes('months')) {
      const monthMatch = dateText.match(/(\d+)\s*month/);
      return monthMatch ? parseInt(monthMatch[1]) * 30 : 30;
    }
    
    // Default to 7 days if can't parse
    return 7;
  }

  private inferCondition(title: string): string {
    const titleLower = title.toLowerCase();
    
    if (titleLower.includes('new') && !titleLower.includes('used')) {
      return 'new';
    } else if (titleLower.includes('like new') || titleLower.includes('mint')) {
      return 'like-new';
    } else if (titleLower.includes('excellent') || titleLower.includes('perfect')) {
      return 'like-new';
    } else if (titleLower.includes('good') || titleLower.includes('working')) {
      return 'good';
    } else if (titleLower.includes('fair') || titleLower.includes('average')) {
      return 'fair';
    } else if (titleLower.includes('repair') || titleLower.includes('broken') || titleLower.includes('damage')) {
      return 'needs-repair';
    }
    
    return 'good'; // Default assumption
  }

  private inferConditionFromEbay(conditionText: string, title: string): string {
    const text = (conditionText + ' ' + title).toLowerCase();
    
    if (text.includes('brand new') || text.includes('new other')) {
      return 'new';
    } else if (text.includes('like new') || text.includes('open box')) {
      return 'like-new';
    } else if (text.includes('excellent') || text.includes('very good')) {
      return 'like-new';
    } else if (text.includes('good') || text.includes('used')) {
      return 'good';
    } else if (text.includes('acceptable') || text.includes('fair')) {
      return 'fair';
    } else if (text.includes('for parts') || text.includes('not working')) {
      return 'needs-repair';
    }
    
    return 'good';
  }

  private removeDuplicates(listings: ScrapedListing[]): ScrapedListing[] {
    const seen = new Set<string>();
    return listings.filter(listing => {
      // Create a signature based on price and first few words of title
      const titleWords = listing.title.toLowerCase().split(' ').slice(0, 3).join(' ');
      const signature = `${listing.price}-${titleWords}`;
      
      if (seen.has(signature)) {
        return false;
      }
      seen.add(signature);
      return true;
    });
  }
}

export const marketplaceScraper = new MarketplaceScraper();