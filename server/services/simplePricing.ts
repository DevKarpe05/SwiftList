import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

export interface SimplePricingInput {
  productName: string;
  category: string;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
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
}

export class SimplePricingService {
  async suggestPrice(input: SimplePricingInput): Promise<PricingResult> {
    try {
      const prompt = `You are FlipBot, an expert Indian marketplace pricing analyst with deep knowledge of product valuations.

CRITICAL: You must analyze each product INDIVIDUALLY and provide DISTINCT pricing based on:
1. EXACT product identification (brand/model/specifications)
2. Current Indian marketplace demand and availability  
3. Condition-specific depreciation rates
4. Category-specific market dynamics

PRODUCT TO ANALYZE:
- Name: ${input.productName}
- Category: ${input.category}  
- Condition: ${input.condition}
- Brand: ${input.brand || 'Unknown'}
- Model: ${input.model || 'Unknown'}
- Additional Info: ${input.additionalInfo || 'None'}

MANDATORY PRICING DIFFERENTIATION:
📱 ELECTRONICS: Base prices vary dramatically by specs/age
- Latest iPhone/MacBook: ₹40,000-₹1,50,000
- Mid-range phones/laptops: ₹15,000-₹60,000  
- Older electronics: ₹5,000-₹25,000

🎸 MUSICAL INSTRUMENTS: Brand/model critical
- Professional guitars (Yamaha/Taylor): ₹15,000-₹80,000
- Entry-level guitars: ₹3,000-₹12,000
- Keyboards/drums: ₹8,000-₹50,000

🚗 AUTOMOTIVE: Massive price variations
- Cars: ₹1,50,000-₹25,00,000 (model/year dependent)
- Bikes: ₹30,000-₹3,00,000 (engine/brand dependent)

CONDITION IMPACT (apply to base market value):
- New: 90-95% of current retail
- Like-new: 75-85% of current retail
- Good: 60-75% of current retail  
- Fair: 40-55% of current retail
- Needs-repair: 25-40% of current retail

REQUIRED OUTPUT - Three strategic price points:
- quickPrice: Aggressive pricing (8-12% below median) for 1-3 day sale
- medianPrice: Current fair market value for 7-day sale
- maxPrice: Optimistic but realistic (8-12% above median) for patient sellers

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

ABSOLUTELY CRITICAL: Never use generic fallback pricing. Each product must receive individualized market analysis.`;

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
      
      // Validate and sanitize the three-tier pricing response
      const quickPrice = Math.max(100, parseInt(result.quickPrice) || 0);
      const medianPrice = Math.max(150, parseInt(result.medianPrice) || 0);
      const maxPrice = Math.max(200, parseInt(result.maxPrice) || 0);
      
      // Debug logging to track pricing issues
      console.log("🔍 PRICING DEBUG:", {
        productName: input.productName,
        category: input.category,
        brand: input.brand,
        model: input.model,
        aiResponse: result,
        finalPrices: { quickPrice, medianPrice, maxPrice }
      });
      
      return {
        quickPrice,
        medianPrice,
        maxPrice,
        confidence: result.confidence || 'amber',
        confidenceScore: Math.min(1, Math.max(0, parseFloat(result.confidenceScore) || 0.7)),
        appliedFactors: result.appliedFactors || [],
        finalPrice: medianPrice, // Use median as default final price
        
        // Legacy compatibility
        suggestedPrice: medianPrice,
        priceRange: {
          min: quickPrice,
          max: maxPrice,
        },
        reasoning: result.appliedFactors?.[0]?.description || "AI market analysis",
      };
    } catch (error) {
      console.error("Simple pricing error:", error);
      
      // Fallback pricing based on category and condition
      const basePrices: Record<string, number> = {
        electronics: 15000,
        music: 12000,
        automotive: 500000,
        furniture: 8000,
        clothing: 1500,
        books: 300,
        sports: 3000,
      };
      
      const conditionMultipliers = {
        'new': 0.95,
        'like-new': 0.85,
        'good': 0.7,
        'fair': 0.5,
        'needs-repair': 0.3,
      };
      
      const basePrice = basePrices[input.category.toLowerCase()] || 5000;
      const multiplier = conditionMultipliers[input.condition];
      const medianPrice = Math.round(basePrice * multiplier);
      const quickPrice = Math.round(medianPrice * 0.9);
      const maxPrice = Math.round(medianPrice * 1.1);
      
      return {
        quickPrice,
        medianPrice,
        maxPrice,
        confidence: 'red',
        confidenceScore: 0.5,
        appliedFactors: [
          {
            factor: 'fallback_pricing',
            impact: multiplier,
            description: `Fallback ${input.condition} condition pricing`
          }
        ],
        finalPrice: medianPrice,
        
        // Legacy compatibility
        suggestedPrice: medianPrice,
        priceRange: {
          min: quickPrice,
          max: maxPrice,
        },
        reasoning: "Fallback estimate based on category",
      };
    }
  }
}

export const simplePricingService = new SimplePricingService();