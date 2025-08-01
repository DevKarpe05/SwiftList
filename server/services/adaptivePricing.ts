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

      const prompt = `You are FlipBot's AI pricing specialist for the Indian resale market. Your expertise covers electronics, vehicles, furniture, and all consumer goods.

PRODUCT ANALYSIS:
Product: ${input.productName}
Category: ${input.category}
Condition: ${input.condition}
Brand: ${input.brand || 'Unknown'}
Model: ${input.model || 'Unknown'}
Additional Details: ${input.additionalInfo || 'None provided'}

ANALYSIS METHODOLOGY:
1. PRODUCT IDENTIFICATION: Identify exact brand, model, and variant from provided information
2. MARKET RESEARCH: Analyze current Indian marketplace pricing patterns for this specific item
3. CONDITION ASSESSMENT: Apply realistic condition-based price adjustments
4. REGIONAL FACTORS: Consider Indian market dynamics, depreciation patterns, and buyer preferences
5. PRICING STRATEGY: Generate three strategic price points for different selling approaches

CONDITION IMPACT GUIDELINES:
- New/Unused: Market price or slight premium
- Like New: 5-10% below new price
- Good: 15-25% below new price (most common)
- Fair: 30-45% below new price
- Needs Repair: 50-70% below new price

OUTPUT FORMAT (JSON only):
{
  "quickPrice": 45000,
  "medianPrice": 50000,
  "maxPrice": 55000,
  "confidence": "green",
  "confidenceScore": 0.9,
  "appliedFactors": [
    {
      "factor": "Condition Assessment",
      "impact": -15,
      "description": "Good condition: 20% below new price of ₹62,500"
    },
    {
      "factor": "Market Analysis", 
      "impact": 5,
      "description": "High demand for this model"
    }
  ]
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are FlipBot's pricing specialist. Analyze products systematically and return accurate Indian market pricing in JSON format only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
        temperature: 0.2, // Lower temperature for consistent pricing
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