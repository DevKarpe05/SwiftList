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

      const prompt = `You are an AI pricing expert for the Indian resale market. Your job is to analyze products and provide accurate pricing based on current market conditions.

PRODUCT ANALYSIS REQUEST:
Product: ${input.productName}
Category: ${input.category}
Condition: ${input.condition}
Brand: ${input.brand || 'Unknown'}
Model: ${input.model || 'Unknown'}
Additional Details: ${input.additionalInfo || 'None provided'}

INSTRUCTIONS:
1. Identify the exact product type, brand, and model from the information provided
2. Research current Indian marketplace prices for this specific item
3. Apply condition-based adjustments logically (better condition = higher price)
4. Consider storage, RAM, year, mileage, or other relevant specifications
5. Factor in brand premium, depreciation, and current demand

PRICING STRATEGY:
- Quick Sale: Price for immediate sale (1-2 days) - be aggressive
- Market Price: Fair market value for normal sale timeline (1 week)
- Premium Price: Higher price for patient sellers (2-3 weeks)

CONFIDENCE LEVELS:
- Green (0.8-1.0): Exact product match, strong market data
- Amber (0.5-0.79): Approximate match, moderate confidence
- Red (0.3-0.49): Generic estimate, limited data

You must analyze the specific product and return realistic Indian market pricing. Do not use generic formulas - think about what this exact item would sell for today.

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
            content: "You are a pricing expert. Analyze products and return accurate pricing in JSON format only. Think step by step about the specific product, its condition, and current market value.",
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