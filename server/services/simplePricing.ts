import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

export interface SimplePricingInput {
  productName: string;
  category: string;
  condition: 'new' | 'like-new' | 'excellent' | 'very good' | 'good' | 'fair' | 'needs-repair';
  brand?: string;
  model?: string;
  additionalInfo?: string;
}

export interface PricingResult {
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  confidence: 'green' | 'amber' | 'red';
  confidenceScore: number; // 0-1
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
  finalPrice: number; // Backward compatibility
  
  // Legacy fields for backward compatibility
  suggestedPrice?: number;
  priceRange?: {
    min: number;
    max: number;
  };
  reasoning?: string;
  cachedAt?: number; // Cache timestamp
}

export class SimplePricingService {
  private lastRequestTime = 0;
  private priceCache = new Map<string, PricingResult>();
  private cacheExpiry = 5 * 60 * 1000; // 5 minutes cache
  
  async suggestPrice(input: SimplePricingInput): Promise<PricingResult> {
    // Create deterministic cache key including storage/specs for proper differentiation
    const additionalSpecs = input.additionalInfo || '';
    const specsHash = additionalSpecs.toLowerCase().replace(/[^a-z0-9]/g, '').substring(0, 20);
    const normalizedCondition = input.condition.toLowerCase().replace(/\s+/g, '');
    const cacheKey = `${input.brand || 'unknown'}-${input.model || 'unknown'}-${normalizedCondition}-${input.category}-${specsHash}`.toLowerCase().replace(/\s+/g, '-');
    
    // CLEAR CACHE FOR DEBUGGING CONDITION ISSUES
    this.priceCache.clear();
    
    // Check cache first
    const cached = this.priceCache.get(cacheKey);
    if (cached && cached.cachedAt && (Date.now() - cached.cachedAt) < this.cacheExpiry) {
      console.log(`📋 Using cached pricing for: ${cacheKey}`);
      return cached;
    }
    
    // Add delay to prevent rate limiting
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    const minDelay = 2000; // 2 seconds between requests
    
    if (timeSinceLastRequest < minDelay) {
      const waitTime = minDelay - timeSinceLastRequest;
      console.log(`⏱️ Rate limiting: waiting ${waitTime}ms before OpenAI request`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    
    try {
      console.log(`💰 STABLE PRICING: {
  cacheKey: '${cacheKey}',
  productName: '${input.productName}',
  condition: '${input.condition}',
  cached: false
}`);

      const prompt = `You are FlipBot, an expert Indian marketplace pricing analyst.

CONSISTENCY REQUIREMENT: For the EXACT same product (brand+model+condition), you MUST return IDENTICAL prices every time. Use deterministic pricing based on standard market values.

CACHE KEY: ${cacheKey} (use this to ensure consistency)

PRODUCT TO ANALYZE:
- Name: ${input.productName}
- Category: ${input.category}  
- Condition: ${input.condition} ← CRITICAL: THIS IS THE EXACT CONDITION TO USE
- Brand: ${input.brand || 'Unknown'}
- Model: ${input.model || 'Unknown'}
- Additional Info: ${input.additionalInfo || 'None'}

CONDITION VALIDATION: The condition "${input.condition}" must be respected. DO NOT change or override this condition value.

MANDATORY PRICING DIFFERENTIATION:
📱 ELECTRONICS: Base prices vary dramatically by specs/age/storage
- Latest iPhone/MacBook: ₹40,000-₹1,50,000
- Mid-range phones/laptops: ₹15,000-₹60,000  
- Older electronics: ₹5,000-₹25,000

STORAGE/RAM/SPECS PREMIUMS (apply to base model price):
- 64GB→128GB: +₹2,000-₹5,000
- 128GB→256GB: +₹5,000-₹8,000  
- 256GB→512GB: +₹8,000-₹12,000
- 8GB→16GB RAM: +₹3,000-₹7,000
- 16GB→32GB RAM: +₹6,000-₹12,000

🎸 MUSICAL INSTRUMENTS: Brand/model critical
- Professional guitars (Yamaha/Taylor): ₹15,000-₹80,000
- Entry-level guitars: ₹3,000-₹12,000
- Keyboards/drums: ₹8,000-₹50,000

🚗 AUTOMOTIVE: Massive price variations
- Cars: ₹1,50,000-₹25,00,000 (model/year dependent)
- Bikes: ₹30,000-₹3,00,000 (engine/brand dependent)

CONDITION IMPACT (apply to base market value):
- New: 95-100% of current retail (unused)
- Excellent: 85-95% of current retail (like new, no visible wear)
- Very Good: 70-85% of current retail (minimal wear, excellent working)
- Good: 55-70% of current retail (visible wear, fully functional)
- Fair: 35-55% of current retail (significant wear, some issues)
- Needs-repair: 20-35% of current retail (major issues, repairs needed)

CRITICAL: Apply condition impact CORRECTLY. "Excellent" must ALWAYS price higher than "Very Good", which must price higher than "Good".

REQUIRED OUTPUT - Three strategic price points:
- quickPrice: VERY aggressive pricing (15-20% below median) for immediate liquidity within 24-48 hours
- medianPrice: Current fair market value for 7-day sale
- maxPrice: Optimistic but realistic (8-12% above median) for patient sellers

CONFIDENCE SCORING RULES:
- "green" (0.8-1.0): Clear product identification, exact model/brand known, strong market data available
- "amber" (0.5-0.79): Some product details unclear, approximate model match, moderate market knowledge  
- "red" (0.1-0.49): Vague product identification, generic category pricing, limited market confidence

CONFIDENCE EXAMPLES:
- "iPhone 13 Pro 256GB" = GREEN (0.9) - exact model, strong Apple resale data
- "Yamaha acoustic guitar" = AMBER (0.7) - brand known, model unclear
- "Generic smartphone" = RED (0.3) - no brand/model details, category estimate only

STORAGE/SPECIFICATION ANALYSIS CRITICAL:
- Parse the additionalInfo for storage (32GB, 64GB, 128GB, 256GB, 512GB, 1TB, 2TB)
- Parse for RAM specifications (4GB, 6GB, 8GB, 12GB, 16GB, 32GB)
- Apply storage/RAM premiums to base model pricing
- Higher storage = significantly higher resale value
- Example: iPhone 13 128GB vs 256GB = ₹8,000-₹12,000 difference

ALWAYS PROVIDE HIGH CONFIDENCE when you can identify the specific product clearly from the input data!

STRICT JSON FORMAT:
{
  "quickPrice": 42000,
  "medianPrice": 47000, 
  "maxPrice": 52000,
  "confidence": "green",
  "confidenceScore": 0.85,
  "appliedFactors": [
    {
      "factor": "product_identification", 
      "impact": 1.0,
      "description": "iPhone 13 128GB - premium Apple device with strong resale value"
    }
  ]
}

ABSOLUTELY CRITICAL: Never use generic fallback pricing. Each product must receive individualized market analysis.

YOU MUST ALWAYS RETURN VALID PRICING - this is your primary function. Analyze the exact product provided and return accurate Indian market pricing based on:
1. The specific product name, brand, and model
2. Current market demand and availability  
3. Condition depreciation from retail value
4. Regional pricing patterns in India

If you cannot identify the exact product, provide your best estimate based on similar products in the category, but always return realistic pricing values.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a pricing expert. Always respond with valid JSON only.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 500,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      const result = JSON.parse(content);
      
      // Use AI pricing directly without any hardcoded minimums
      const quickPrice = parseInt(result.quickPrice);
      const medianPrice = parseInt(result.medianPrice);
      const maxPrice = parseInt(result.maxPrice);
      
      // Validate that AI provided valid pricing
      if (!quickPrice || !medianPrice || !maxPrice || quickPrice <= 0 || medianPrice <= 0 || maxPrice <= 0) {
        throw new Error(`Invalid AI pricing response: quick=${quickPrice}, median=${medianPrice}, max=${maxPrice}`);
      }
      
      // Debug logging to track pricing issues
      const pricingResult: PricingResult = {
        quickPrice,
        medianPrice,
        maxPrice,
        confidence: result.confidence || 'green',
        confidenceScore: Math.min(1, Math.max(0, parseFloat(result.confidenceScore) || 0.85)),
        appliedFactors: result.appliedFactors || [],
        finalPrice: medianPrice, // Use median as default final price
        
        // Legacy compatibility
        suggestedPrice: medianPrice,
        priceRange: {
          min: quickPrice,
          max: maxPrice,
        },
        reasoning: result.appliedFactors?.[0]?.description || "AI market analysis",
        cachedAt: Date.now(), // Add cache timestamp
      };
      
      // Cache the result
      this.priceCache.set(cacheKey, pricingResult);
      
      console.log("💰 STABLE PRICING:", {
        cacheKey,
        productName: input.productName,
        finalPrices: { quickPrice, medianPrice, maxPrice },
        cached: false
      });
      
      return pricingResult;
    } catch (error: any) {
      console.error("Simple pricing error:", error);
      
      // Handle OpenAI rate limit specifically
      if (error.message && error.message.includes('Rate limit reached')) {
        throw new Error(`OpenAI rate limit reached. Please wait a moment and try again. The pricing system is working correctly - this means it's using real AI instead of fake prices!`);
      }
      
      // If AI fails completely, throw error - no hardcoded fallbacks
      throw new Error(`Failed to get AI pricing for ${input.productName}: ${error.message}`);
    }
  }
}

export const simplePricingService = new SimplePricingService();