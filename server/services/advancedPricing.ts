import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "default_key",
});

interface Comparable {
  price: number;
  age_days: number;
  condition: string;
  region: string;
  posted_at: string;
  is_sold: boolean;
}

interface PricingInput {
  image_url: string;
  category: string;
  model_hint?: string;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  location: string;
  comps: Comparable[];
}

interface PricingResult {
  modelGuess: string;
  modelConfidence: number;
  titles: string[];
  description: string;
  pricing: {
    quickPrice: number;
    balancedPrice: number;
    maxPrice: number;
    conditionBase: number;
    confidence: 'high' | 'medium' | 'low';
    compCount: number;
    spread: number;
  };
}

export class AdvancedPricingService {
  
  private filterByRecency(comps: Comparable[], maxDays: number = 21): Comparable[] {
    const recent = comps.filter(c => c.age_days <= maxDays);
    // If too few recent comps, include older ones
    return recent.length >= 5 ? recent : comps.slice(0, Math.max(recent.length, 10));
  }

  private iqrFilter(prices: number[]): number[] {
    if (prices.length < 4) return prices;
    
    const sorted = [...prices].sort((a, b) => a - b);
    const q1Index = Math.floor(sorted.length * 0.25);
    const q3Index = Math.floor(sorted.length * 0.75);
    const q1 = sorted[q1Index];
    const q3 = sorted[q3Index];
    const iqr = q3 - q1;
    
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;
    
    return prices.filter(p => p >= lowerBound && p <= upperBound);
  }

  private weightListings(comps: Comparable[]): Array<{comp: Comparable, weight: number}> {
    return comps.map(comp => {
      let weight = 1.0;
      
      // Upweight sold listings (proven market acceptance)
      if (comp.is_sold) weight *= 1.3;
      
      // Upweight newer listings
      if (comp.age_days <= 7) weight *= 1.2;
      else if (comp.age_days <= 14) weight *= 1.1;
      else if (comp.age_days > 30) weight *= 0.8;
      
      return { comp, weight };
    });
  }

  private buildDistribution(weighted: Array<{comp: Comparable, weight: number}>): number[] {
    // Create weighted array of prices
    const weightedPrices: number[] = [];
    weighted.forEach(({comp, weight}) => {
      const count = Math.round(weight * 10); // Convert weight to repetition count
      for (let i = 0; i < count; i++) {
        weightedPrices.push(comp.price);
      }
    });
    
    return weightedPrices.sort((a, b) => a - b);
  }

  private conditionPositioning(distribution: number[], condition: string): number {
    if (distribution.length === 0) return 0;
    
    const getPercentile = (p: number) => {
      const index = Math.floor(distribution.length * p);
      return distribution[Math.min(index, distribution.length - 1)];
    };

    switch (condition) {
      case 'new': return getPercentile(0.75); // Upper quartile
      case 'like-new': return getPercentile(0.50); // Median
      case 'good': return getPercentile(0.35); // 35th percentile
      case 'fair': return getPercentile(0.20); // 20th percentile
      case 'needs-repair': return Math.max(getPercentile(0.10) * 0.8, getPercentile(0.05)); // Floor with repair allowance
      default: return getPercentile(0.50);
    }
  }

  private coefficientOfVariation(prices: number[]): number {
    if (prices.length < 2) return 0;
    
    const mean = prices.reduce((sum, p) => sum + p, 0) / prices.length;
    const variance = prices.reduce((sum, p) => sum + Math.pow(p - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return stdDev / mean;
  }

  private averageAge(comps: Comparable[]): number {
    return comps.reduce((sum, c) => sum + c.age_days, 0) / comps.length;
  }

  private computeConfidence(compCount: number, spread: number, avgAge: number): 'high' | 'medium' | 'low' {
    let score = 0;
    
    // Sample size factor
    if (compCount >= 15) score += 3;
    else if (compCount >= 8) score += 2;
    else if (compCount >= 5) score += 1;
    
    // Spread factor (lower CV = higher confidence)
    if (spread < 0.15) score += 2;
    else if (spread < 0.25) score += 1;
    
    // Recency factor
    if (avgAge < 10) score += 2;
    else if (avgAge < 20) score += 1;
    
    if (score >= 6) return 'high';
    if (score >= 3) return 'medium';
    return 'low';
  }

  computePrices(comps: Comparable[], condition: string, momentumFactor: number = 1): {
    quickPrice: number;
    balancedPrice: number;
    maxPrice: number;
    conditionBase: number;
    confidence: 'high' | 'medium' | 'low';
    compCount: number;
    spread: number;
  } {
    if (comps.length === 0) {
      // No marketplace data - return zero prices to indicate AI should research and price
      return {
        quickPrice: 0,
        balancedPrice: 0,
        maxPrice: 0,
        conditionBase: 0,
        confidence: 'low',
        compCount: 0,
        spread: 0
      };
    }

    const recentComps = this.filterByRecency(comps, 21);
    const cleaned = this.iqrFilter(recentComps.map(c => c.price));
    const weighted = this.weightListings(recentComps.filter(c => cleaned.includes(c.price)));
    const distribution = this.buildDistribution(weighted);

    const baseCondPrice = this.conditionPositioning(distribution, condition);
    const quickPrice = Math.round(baseCondPrice * 0.90);
    const balancedPrice = Math.round(baseCondPrice);
    const maxPrice = Math.round(baseCondPrice * 1.07 * momentumFactor);

    const spread = this.coefficientOfVariation(cleaned);
    const compCount = cleaned.length;
    const avgAge = this.averageAge(recentComps);
    const confidence = this.computeConfidence(compCount, spread, avgAge);

    return {
      quickPrice,
      balancedPrice,
      maxPrice,
      conditionBase: baseCondPrice,
      confidence,
      compCount,
      spread
    };
  }
  
  async researchBasedPricing(productInfo: string, condition: string, category: string): Promise<{
    quickPrice: number;
    balancedPrice: number;
    maxPrice: number;
    confidence: 'high' | 'medium' | 'low';
    researchSummary: string;
  }> {
    const prompt = `You are an expert Indian resale market analyst. Research and price this product using your comprehensive knowledge of Indian marketplaces, brand values, and current market conditions.

PRODUCT TO RESEARCH & PRICE:
Product: ${productInfo}
Category: ${category}
Condition: ${condition}

COMPREHENSIVE PRICING RESEARCH:
1. Research the exact product brand, model, and specifications
2. Analyze current Indian marketplace trends for this product type
3. Consider brand reputation, demand, and depreciation patterns
4. Factor in condition impact on resale value
5. Account for regional pricing variations in India
6. Evaluate supply/demand dynamics and seasonal factors

PRICING METHODOLOGY:
- Quick Sale: Aggressive pricing for immediate sale within 24-48 hours
- Balanced Price: Fair market value for normal 7-14 day sale
- Max Price: Patient seller pricing for 2-4 week timeline

Consider:
- Original retail price in India
- Typical depreciation rates for this product type
- Current market demand and supply
- Brand premium and reputation
- Condition-based adjustments
- Regional market variations

Provide realistic pricing that reflects what Indian buyers actually pay on OLX, Quikr, and similar platforms.

Return JSON only:
{
  "quickPrice": number,
  "balancedPrice": number, 
  "maxPrice": number,
  "confidence": "high|medium|low",
  "researchSummary": "Brief summary of your research and pricing rationale"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert in Indian resale market pricing with comprehensive knowledge of brands, products, and market dynamics. Research thoroughly and provide accurate pricing based on real market conditions."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" }
    });

    const result = JSON.parse(response.choices[0].message.content || '{}');
    
    return {
      quickPrice: Math.round(result.quickPrice || 0),
      balancedPrice: Math.round(result.balancedPrice || 0),
      maxPrice: Math.round(result.maxPrice || 0),
      confidence: result.confidence || 'medium',
      researchSummary: result.researchSummary || 'AI research-based pricing'
    };
  }

  async generateAdvancedPricing(input: PricingInput): Promise<PricingResult> {
    // First, use AI to identify the product from the image
    const identificationPrompt = `You are FlipBot's product identification AI. Analyze this ${input.category} image and identify the exact product.

CATEGORY: ${input.category}
MODEL_HINT: ${input.model_hint || 'None provided'}
CONDITION: ${input.condition}

Identify:
1. Brand and exact model/variant
2. Key specifications (size, storage, year, etc.)
3. Confidence in identification (0.0-1.0)

Generate:
- 3 SEO-optimized titles (≤55 chars each) including brand/model/condition
- Honest description (≤400 chars) mentioning visible features and condition

Return JSON only:
{
  "modelGuess": "Exact Brand Model Variant",
  "modelConfidence": 0.85,
  "titles": ["Title 1", "Title 2", "Title 3"],
  "description": "Honest description of the product condition and features."
}`;

    const aiResponse = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: "You are an expert product identification assistant. Always respond with valid JSON only."
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: identificationPrompt
            },
            {
              type: "image_url",
              image_url: { url: input.image_url }
            }
          ]
        }
      ],
      response_format: { type: "json_object" }
    });

    const identification = JSON.parse(aiResponse.choices[0].message.content || '{}');

    // Compute pricing using the advanced statistical method if we have marketplace data
    let pricing = this.computePrices(input.comps, input.condition);
    
    // If no marketplace data available, use AI research-based pricing with the identified product
    if (pricing.balancedPrice === 0) {
      console.log(`🧠 No marketplace data, using AI research for identified product: ${identification.modelGuess}`);
      const researchPricing = await this.researchBasedPricing(
        identification.modelGuess || input.model_hint || 'unknown product',
        input.condition,
        input.category
      );
      
      pricing = {
        quickPrice: researchPricing.quickPrice,
        balancedPrice: researchPricing.balancedPrice,
        maxPrice: researchPricing.maxPrice,
        conditionBase: researchPricing.balancedPrice,
        confidence: researchPricing.confidence,
        compCount: 0,
        spread: 0
      };
    }

    return {
      modelGuess: identification.modelGuess || 'Unknown Product',
      modelConfidence: identification.modelConfidence || 0.5,
      titles: identification.titles || ['Product for Sale', 'Good Condition Item', 'Quality Product'],
      description: identification.description || 'Quality product in good condition.',
      pricing
    };
  }

  // Real marketplace scraping for comparables with smart fast-track optimization
  async fetchComparables(productQuery: string, category: string, location: string): Promise<Comparable[]> {
    try {
      console.log(`Fetching real comparables for: ${productQuery}`);
      
      // Fast-track: Skip scraping for empty/invalid queries to save time
      if (!productQuery || productQuery.trim().length < 3 || productQuery.includes('undefined') || productQuery === 'product') {
        console.log('⚡ Fast-track: Skipping scraping for empty/generic query, using AI research instead');
        return [];
      }
      
      // Set aggressive timeout for scraping process (reduced to 10 seconds)
      const SCRAPING_TIMEOUT = 10000; // 10 seconds max
      
      const scrapingPromise = this.performScrapingWithTimeout(productQuery, location);
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Scraping timeout - proceeding with AI research')), SCRAPING_TIMEOUT);
      });
      
      try {
        // Race between scraping and timeout
        const scrapedListings = await Promise.race([scrapingPromise, timeoutPromise]);
        
        // Convert scraped listings to Comparable format
        const comparables: Comparable[] = scrapedListings.map(listing => ({
          price: listing.price,
          age_days: listing.age_days,
          condition: listing.condition,
          region: listing.region,
          posted_at: listing.posted_at,
          is_sold: listing.is_sold
        }));

        console.log(`Found ${comparables.length} real marketplace comparables`);
        
        // If we have good data, return it
        if (comparables.length >= 3) {
          return comparables;
        }
        
        // Return empty array if insufficient real data - let AI handle pricing without comparables
        console.log('Insufficient real data, proceeding without marketplace comparables');
        return [];
      } catch (timeoutError) {
        console.log('⚡ Scraping timed out, proceeding with AI research for faster response');
        return [];
      }
      
    } catch (error) {
      console.error('Error fetching comparables:', error);
      
      // Return empty array on error - let AI research and price without marketplace data
      return [];
    }
  }

  private async performScrapingWithTimeout(productQuery: string, location: string): Promise<any[]> {
    // Import the marketplace scraper
    const { marketplaceScraper } = await import('./marketplaceScraper');
    
    // Scrape all marketplaces with optimized settings
    return await marketplaceScraper.scrapeAllMarketplaces(productQuery, location);
  }
}

export const advancedPricingService = new AdvancedPricingService();