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

export class AdaptivePricingService {
  private lastRequestTime = 0;
  private priceCache = new Map<string, PricingResult>();
  private cacheExpiry = 10 * 60 * 1000; // 10 minutes cache
  
  // Clear cache for testing
  clearCache() {
    this.priceCache.clear();
    console.log("🗑️ Pricing cache cleared");
  }
  
  async suggestPrice(input: AdaptivePricingInput): Promise<PricingResult> {
    // Simple cache key
    const cacheKey = `${input.brand}-${input.model}-${input.condition}-${input.category}`.toLowerCase().replace(/\s+/g, '-');
    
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

      const prompt = `You are an AI pricing expert for the Indian resale market. Your job is to analyze products and provide accurate pricing based on current market conditions in India.

PRODUCT ANALYSIS REQUEST:
Product: ${input.productName}
Category: ${input.category}
Condition: ${input.condition}
Brand: ${input.brand || 'Unknown'}
Model: ${input.model || 'Unknown'}
Additional Details: ${input.additionalInfo || 'None provided'}

CRITICAL PRICING GUIDELINES:

1. LUXURY BRANDS - Be extremely careful with these high-value brands:
   - Rolex, Omega, Tag Heuer, Cartier: ₹2,00,000 - ₹50,00,000+
   - Apple (iPhone, MacBook): ₹30,000 - ₹3,00,000
   - Samsung flagship phones: ₹25,000 - ₹1,50,000
   - Luxury cars (BMW, Mercedes, Audi): ₹15,00,000 - ₹2,00,00,000
   - Gold jewelry: Based on current gold rates plus making charges

2. BRAND VALUE ANALYSIS:
   - Research the exact brand reputation and typical price range
   - Consider original retail price and apply realistic depreciation
   - Factor in India-specific pricing vs international brands

3. CONDITION IMPACT:
   - New/Like New: 80-95% of retail price
   - Good: 60-80% of retail price  
   - Fair: 40-60% of retail price
   - Poor: 20-40% of retail price

4. MARKET RESEARCH:
   - Think about what people actually pay for this item in India
   - Consider OLX, Quikr, Facebook Marketplace prices
   - Factor in supply and demand for this specific product

PRICING STRATEGY:
- Quick Sale: Aggressive pricing for 1-2 days sale (15-25% below market)
- Market Price: Fair market value for 1-2 week sale
- Premium Price: Higher price for patient sellers (10-20% above market)

CONFIDENCE LEVELS:
- Green (0.8-1.0): Exact product match, strong market data
- Amber (0.5-0.79): Approximate match, moderate confidence  
- Red (0.3-0.49): Generic estimate, limited data

VALIDATION RULES:
- If it's a luxury brand, prices should be in lakhs, not thousands
- Research the actual retail price of the item and apply realistic resale depreciation
- Consider the Indian market specifically - some items cost more due to import duties

Respond with valid JSON only:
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
            content: "You are an expert in Indian resale market pricing. You have deep knowledge of luxury brands, electronics, and market values. When analyzing Rolex, Omega, or other luxury watches, remember they typically cost ₹2-50 lakhs even used. Apple products retain high value. Research the actual retail price and apply realistic resale depreciation. Return accurate pricing in JSON format only.",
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

      // Luxury brand validation - catch obviously wrong pricing
      const productNameLower = input.productName.toLowerCase();
      const brandLower = (input.brand || '').toLowerCase();
      
      const luxuryBrands = ['rolex', 'omega', 'tag heuer', 'cartier', 'patek philippe', 'breitling', 'hublot'];
      const isLuxuryWatch = luxuryBrands.some(brand => 
        productNameLower.includes(brand) || brandLower.includes(brand)
      );
      
      const appleBrands = ['iphone', 'macbook', 'ipad', 'apple'];
      const isAppleProduct = appleBrands.some(product => 
        productNameLower.includes(product) || brandLower.includes('apple')
      );
      
      // Validate luxury watch pricing
      if (isLuxuryWatch && pricingResult.medianPrice < 150000) {
        console.warn("⚠️ Luxury watch pricing seems too low, adjusting...");
        pricingResult.quickPrice = Math.max(pricingResult.quickPrice, 200000);
        pricingResult.medianPrice = Math.max(pricingResult.medianPrice, 350000);
        pricingResult.maxPrice = Math.max(pricingResult.maxPrice, 500000);
        pricingResult.confidence = 'amber';
        pricingResult.confidenceScore = Math.min(pricingResult.confidenceScore, 0.7);
        pricingResult.appliedFactors.push({
          factor: "luxury_brand_correction",
          impact: 100,
          description: "System applied luxury brand minimum pricing validation"
        });
      }
      
      // Validate Apple product pricing
      if (isAppleProduct && pricingResult.medianPrice < 25000) {
        console.warn("⚠️ Apple product pricing seems too low, adjusting...");
        pricingResult.quickPrice = Math.max(pricingResult.quickPrice, 30000);
        pricingResult.medianPrice = Math.max(pricingResult.medianPrice, 50000);
        pricingResult.maxPrice = Math.max(pricingResult.maxPrice, 75000);
        pricingResult.confidence = 'amber';
        pricingResult.confidenceScore = Math.min(pricingResult.confidenceScore, 0.7);
        pricingResult.appliedFactors.push({
          factor: "apple_brand_correction",
          impact: 50,
          description: "System applied Apple product minimum pricing validation"
        });
      }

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