import axios from 'axios';
import * as cheerio from 'cheerio';

interface MarketPrice {
  price: number;
  title: string;
  url: string;
  platform: 'olx' | 'quikr';
  location?: string;
  postedDate?: string;
}

interface PricingAnalysis {
  averagePrice: number;
  medianPrice: number;
  priceRange: { min: number; max: number };
  sampleSize: number;
  confidence: number;
  sources: MarketPrice[];
}

export class MarketPricingService {
  private readonly userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  
  async getPricingAnalysis(
    productCategory: string,
    brand?: string,
    model?: string,
    specifications?: Record<string, any>
  ): Promise<PricingAnalysis> {
    const searchQueries = this.generateSearchQueries(productCategory, brand, model, specifications);
    const allPrices: MarketPrice[] = [];
    
    // Search on multiple platforms
    for (const query of searchQueries) {
      try {
        const olxPrices = await this.searchOLX(query);
        const quikrPrices = await this.searchQuikr(query);
        
        allPrices.push(...olxPrices, ...quikrPrices);
      } catch (error) {
        console.error(`Error searching for "${query}":`, error);
      }
    }
    
    return this.analyzePrices(allPrices);
  }
  
  private generateSearchQueries(
    category: string,
    brand?: string,
    model?: string,
    specs?: Record<string, any>
  ): string[] {
    const queries: string[] = [];
    
    // Base query with brand and model
    if (brand && model) {
      queries.push(`${brand} ${model}`);
    } else if (brand) {
      queries.push(`${brand} ${category}`);
    }
    
    // Add specifications to queries
    if (specs) {
      if (category.toLowerCase().includes('laptop') && specs.ram && specs.storage) {
        queries.push(`${brand || ''} ${model || 'laptop'} ${specs.ram} ${specs.storage}`.trim());
      }
      
      if (category.toLowerCase().includes('phone') && specs.storage) {
        queries.push(`${brand || ''} ${model || 'phone'} ${specs.storage}`.trim());
      }
      
      if (category.toLowerCase().includes('car') && specs.year) {
        queries.push(`${specs.year} ${brand || ''} ${model || ''}`.trim());
      }
    }
    
    // Generic fallback
    if (queries.length === 0) {
      queries.push(`${brand || ''} ${category}`.trim());
    }
    
    return queries.filter(q => q.length > 3).slice(0, 3); // Limit to 3 queries
  }
  
  private async searchOLX(query: string): Promise<MarketPrice[]> {
    try {
      const encodedQuery = encodeURIComponent(query);
      const url = `https://www.olx.in/items/q-${encodedQuery}`;
      
      console.log(`Searching OLX: ${url}`);
      
      const response = await axios.get(url, {
        headers: { 
          'User-Agent': this.userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1'
        },
        timeout: 15000
      });
      
      const $ = cheerio.load(response.data);
      const prices: MarketPrice[] = [];
      
      // Try multiple OLX selectors
      const selectors = [
        '[data-testid="listing-card"]',
        '.EIR5N', // OLX card class
        '._2gr8d', // Alternative card class
        '.nap0ym', // Another possible selector
        '[data-aut-id="itemBox"]' // Data attribute selector
      ];
      
      for (const selector of selectors) {
        $(selector).each((_, element) => {
          const $item = $(element);
          
          // Try multiple price selectors
          const priceSelectors = [
            '[data-testid="ad-price"]',
            '._89yzn',
            '.notranslate',
            '.rui-2Pidb',
            '[data-aut-id="itemPrice"]'
          ];
          
          let priceText = '';
          for (const priceSelector of priceSelectors) {
            priceText = $item.find(priceSelector).first().text().trim();
            if (priceText) break;
          }
          
          // Try multiple title selectors
          const titleSelectors = [
            '[data-testid="listing-title"]',
            'h2 a',
            '._2tW1I',
            '[data-aut-id="itemTitle"]'
          ];
          
          let title = '';
          for (const titleSelector of titleSelectors) {
            title = $item.find(titleSelector).first().text().trim();
            if (title) break;
          }
          
          const link = $item.find('a').first().attr('href');
          
          const price = this.extractPrice(priceText);
          if (price > 0 && title && title.length > 5) {
            prices.push({
              price,
              title,
              url: link ? (link.startsWith('http') ? link : `https://www.olx.in${link}`) : '',
              platform: 'olx'
            });
          }
        });
        
        if (prices.length > 0) break; // Stop if we found results with this selector
      }
      
      console.log(`OLX found ${prices.length} listings`);
      return prices.slice(0, 10);
    } catch (error) {
      console.error('OLX search error:', error);
      return [];
    }
  }
  
  private async searchQuikr(query: string): Promise<MarketPrice[]> {
    try {
      const encodedQuery = encodeURIComponent(query);
      const url = `https://www.quikr.com/search?q=${encodedQuery}`;
      
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: 10000
      });
      
      const $ = cheerio.load(response.data);
      const prices: MarketPrice[] = [];
      
      // Quikr listing selectors (these may need updating)
      $('.listing-card, .ad-card, .product-card').each((_, element) => {
        const $item = $(element);
        const priceText = $item.find('.price, .ad-price, .product-price').first().text().trim();
        const title = $item.find('.title, .ad-title, .product-title').first().text().trim();
        const link = $item.find('a').first().attr('href');
        
        const price = this.extractPrice(priceText);
        if (price > 0 && title) {
          prices.push({
            price,
            title,
            url: link ? (link.startsWith('http') ? link : `https://www.quikr.com${link}`) : '',
            platform: 'quikr'
          });
        }
      });
      
      return prices.slice(0, 10);
    } catch (error) {
      console.error('Quikr search error:', error);
      return [];
    }
  }
  
  private extractPrice(priceText: string): number {
    if (!priceText) return 0;
    
    // Remove currency symbols and clean text
    const cleaned = priceText.replace(/[₹,\s]/g, '');
    
    // Handle different formats like "1.5L", "25K", etc.
    if (cleaned.includes('L') || cleaned.includes('l')) {
      const num = parseFloat(cleaned.replace(/[Ll]/g, ''));
      return num * 100000; // Convert lakhs to rupees
    }
    
    if (cleaned.includes('K') || cleaned.includes('k')) {
      const num = parseFloat(cleaned.replace(/[Kk]/g, ''));
      return num * 1000; // Convert thousands to rupees
    }
    
    // Direct number
    const num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  }
  
  private analyzePrices(prices: MarketPrice[]): PricingAnalysis {
    if (prices.length === 0) {
      return {
        averagePrice: 0,
        medianPrice: 0,
        priceRange: { min: 0, max: 0 },
        sampleSize: 0,
        confidence: 0,
        sources: []
      };
    }
    
    // Remove outliers (prices more than 3 standard deviations from mean)
    const priceValues = prices.map(p => p.price);
    const mean = priceValues.reduce((a, b) => a + b, 0) / priceValues.length;
    const stdDev = Math.sqrt(priceValues.reduce((sq, n) => sq + Math.pow(n - mean, 2), 0) / priceValues.length);
    
    const filteredPrices = prices.filter(p => 
      Math.abs(p.price - mean) <= 3 * stdDev && 
      p.price >= 500 && // Minimum reasonable price
      p.price <= 10000000 // Maximum reasonable price (1 crore)
    );
    
    if (filteredPrices.length === 0) {
      return {
        averagePrice: Math.round(mean),
        medianPrice: Math.round(mean),
        priceRange: { min: Math.min(...priceValues), max: Math.max(...priceValues) },
        sampleSize: prices.length,
        confidence: 0.1,
        sources: prices.slice(0, 5)
      };
    }
    
    const cleanPrices = filteredPrices.map(p => p.price).sort((a, b) => a - b);
    const average = Math.round(cleanPrices.reduce((a, b) => a + b, 0) / cleanPrices.length);
    
    // Calculate median
    const median = cleanPrices.length % 2 === 0
      ? Math.round((cleanPrices[cleanPrices.length / 2 - 1] + cleanPrices[cleanPrices.length / 2]) / 2)
      : cleanPrices[Math.floor(cleanPrices.length / 2)];
    
    // Confidence based on sample size and price variance
    const priceVariance = stdDev / mean;
    const sampleConfidence = Math.min(cleanPrices.length / 10, 1); // Max confidence at 10+ samples
    const varianceConfidence = Math.max(0.1, 1 - priceVariance); // Lower confidence for high variance
    const confidence = Math.round((sampleConfidence * varianceConfidence) * 100) / 100;
    
    return {
      averagePrice: average,
      medianPrice: median,
      priceRange: {
        min: Math.min(...cleanPrices),
        max: Math.max(...cleanPrices)
      },
      sampleSize: cleanPrices.length,
      confidence: Math.min(0.95, confidence),
      sources: filteredPrices.slice(0, 8) // Include top sources for reference
    };
  }
}