import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

export interface AdaptivePricingInput {
  productName: string;
  category: string;
  condition: string;
  brand?: string;
  model?: string;
  additionalInfo?: string;
}

export interface PricingResult {
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  confidence: 'green' | 'amber' | 'red';
  confidenceScore: number;
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
  finalPrice: number;
  cachedAt?: number;
}

interface MarketplaceComparable {
  price: number;
  title: string;
  age_days: number;
  condition: string;
  source: string;
  location: string;
}

export class AdaptivePricingService {
  private lastRequestTime = 0;
  private priceCache = new Map<string, PricingResult>();
  private cacheExpiry = 10 * 60 * 1000; // 10 minutes cache
  
  // Clear cache for testing
  clearCache() {
    this.priceCache.clear();
    console.log("🗑️ Pricing cache cleared");
  }
  
  async fetchMarketplaceComparables(input: AdaptivePricingInput): Promise<MarketplaceComparable[]> {
    try {
      // Create search query from product info
      const searchQuery = [input.brand, input.model, input.productName]
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      
      console.log(`🔍 Fetching marketplace comparables for: "${searchQuery}"`);
      
      // Import marketplace scraper
      const { marketplaceScraper } = await import('./marketplaceScraper');
      
      // Scrape OLX for real comparable listings
      const scrapedListings = await marketplaceScraper.scrapeAllMarketplaces(searchQuery, 'mumbai');
      
      // Convert to comparable format
      const comparables: MarketplaceComparable[] = scrapedListings.map(listing => ({
        price: listing.price,
        title: listing.title,
        age_days: listing.age_days,
        condition: listing.condition,
        source: listing.source,
        location: listing.region
      }));
      
      console.log(`📊 Found ${comparables.length} marketplace comparables`);
      
      // Return real data only - no fallbacks
      return comparables;
      
    } catch (error) {
      console.error('Error fetching marketplace comparables:', error);
      return []; // Return empty array instead of mock data
    }
  }
  
  async suggestPrice(input: AdaptivePricingInput): Promise<PricingResult> {
    // First, get real marketplace comparables
    const marketplaceComps = await this.fetchMarketplaceComparables(input);
    
    // Simple cache key including marketplace data timestamp
    const cacheKey = `${input.brand}-${input.model}-${input.condition}-${input.category}-${marketplaceComps.length}`.toLowerCase().replace(/\s+/g, '-');
    
    // Check cache first
    const cached = this.priceCache.get(cacheKey);
    if (cached && cached.cachedAt && (Date.now() - cached.cachedAt) < this.cacheExpiry) {
      console.log(`📋 Using cached pricing for: ${cacheKey}`);
      return cached;
    }
    
    // Rate limiting
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    const minDelay = 1500;
    
    if (timeSinceLastRequest < minDelay) {
      const waitTime = minDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    
    try {
      console.log(`🤖 ADAPTIVE PRICING: Analyzing ${input.productName} in ${input.condition} condition`);

      // Format marketplace comparables for AI analysis
      const comparablesText = marketplaceComps.length > 0 
        ? marketplaceComps.map(comp => 
            `• ₹${comp.price.toLocaleString()} - ${comp.title} (${comp.condition}, ${comp.age_days} days old, ${comp.source})`
          ).join('\n')
        : 'No marketplace comparables found - you will need to research typical pricing for this product';

      const prompt = `You are an AI pricing expert for the Indian resale market. Analyze this product and provide accurate pricing using ONLY real marketplace data and your knowledge.

PRODUCT TO ANALYZE:
Product: ${input.productName}
Category: ${input.category}
Condition: ${input.condition}
Brand: ${input.brand || 'Unknown'}
Model: ${input.model || 'Unknown'}
Additional Details: ${input.additionalInfo || 'None provided'}

REAL MARKETPLACE COMPARABLES FROM OLX/QUIKR:
${comparablesText}

PRICING INSTRUCTIONS:
1. ANALYZE THE REAL DATA: Use the marketplace comparables above as your primary reference
2. If no comparables available, research the actual retail price and apply realistic depreciation
3. Consider the specific condition and apply appropriate adjustments
4. Factor in brand reputation, demand, and typical resale values for this product type
5. Think about what buyers actually pay on OLX/Quikr for similar items

PRICING STRATEGY:
- Quick Sale: Competitive pricing for immediate sale (lower end of market range)
- Market Price: Fair market value based on comparables 
- Premium Price: Higher price for patient sellers (upper end of market range)

CONFIDENCE LEVELS:
- Green (0.8-1.0): Strong comparable data or exact product knowledge
- Amber (0.5-0.79): Some comparable data or approximate match
- Red (0.3-0.49): Limited data, general estimate

Return ONLY valid JSON with realistic Indian market pricing:
{
  "quickPrice": number,
  "medianPrice": number,
  "maxPrice": number,
  "confidence": "green|amber|red",
  "confidenceScore": number,
  "appliedFactors": [
    {
      "factor": "string",
      "impact": number,
      "description": "string"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert in Indian resale market pricing with deep knowledge of brands, electronics, and current market values. Base your pricing on real marketplace comparables when available, or research actual retail prices and apply realistic depreciation. Consider brand reputation, product condition, and current demand. Return accurate pricing in JSON format only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.1, // Lower temperature for more consistent pricing
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      let result: any;
      try {
        result = JSON.parse(content);
      } catch (parseError) {
        console.error("Failed to parse OpenAI response:", content);
        throw new Error("Invalid JSON response from AI");
      }

      // Validate and structure the response
      const pricingResult: PricingResult = {
        quickPrice: Math.round(result.quickPrice || 0),
        medianPrice: Math.round(result.medianPrice || 0),
        maxPrice: Math.round(result.maxPrice || 0),
        confidence: result.confidence || 'amber',
        confidenceScore: result.confidenceScore || 0.5,
        appliedFactors: result.appliedFactors || [],
        finalPrice: Math.round(result.medianPrice || 0), // Backward compatibility
        cachedAt: Date.now()
      };

      // Basic validation
      if (pricingResult.quickPrice <= 0 || pricingResult.medianPrice <= 0 || pricingResult.maxPrice <= 0) {
        throw new Error("Invalid pricing values received from AI");
      }

      // No hardcoded price validation - let LLM handle all pricing decisions

      // Logical validation - ensure price ordering is correct
      if (pricingResult.quickPrice > pricingResult.medianPrice || pricingResult.medianPrice > pricingResult.maxPrice) {
        console.warn("⚠️ Price ordering corrected by system");
        // Auto-correct the ordering
        const prices = [pricingResult.quickPrice, pricingResult.medianPrice, pricingResult.maxPrice].sort((a, b) => a - b);
        pricingResult.quickPrice = prices[0];
        pricingResult.medianPrice = prices[1];
        pricingResult.maxPrice = prices[2];
      }

      console.log(`💰 ADAPTIVE PRICING RESULT: Quick: ₹${pricingResult.quickPrice.toLocaleString()}, Market: ₹${pricingResult.medianPrice.toLocaleString()}, Premium: ₹${pricingResult.maxPrice.toLocaleString()}`);

      // Cache the result
      this.priceCache.set(cacheKey, pricingResult);
      
      return pricingResult;

    } catch (error) {
      console.error("Adaptive pricing failed:", error);
      throw new Error(`Pricing calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}

export const adaptivePricingService = new AdaptivePricingService();