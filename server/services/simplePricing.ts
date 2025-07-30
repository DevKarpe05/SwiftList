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
      const prompt = `You are FlipBot, an expert Indian marketplace pricing analyst.
      
Analyze this product and suggest three-tier pricing strategy:

PRODUCT DETAILS:
- Name: ${input.productName}
- Category: ${input.category}  
- Condition: ${input.condition}
- Brand: ${input.brand || 'Unknown'}
- Model: ${input.model || 'Unknown'}
- Additional Info: ${input.additionalInfo || 'None'}

PRICING ANALYSIS:
1. Identify exact model and specifications from the details provided
2. Apply Indian market knowledge from your training data
3. Factor in brand premium, condition depreciation, and market demand
4. Calculate three strategic price points:
   - quickPrice: Fast sale price (aggressive, 10% below median)
   - medianPrice: Fair market value (recommended, balanced pricing)
   - maxPrice: Optimistic but realistic (10% above median)

RETURN JSON FORMAT:
{
  "quickPrice": 16000,
  "medianPrice": 18000,
  "maxPrice": 20000,
  "confidence": "green",
  "confidenceScore": 0.85,
  "appliedFactors": [
    {
      "factor": "brand_premium",
      "impact": 1.1,
      "description": "Yamaha brand adds 10% premium for guitars"
    }
  ],
  "finalPrice": 18000
}

CONFIDENCE LEVELS:
- green: High confidence (clear model identification, good market data)
- amber: Medium confidence (some uncertainty in specs or market position)
- red: Low confidence (unclear model or limited market knowledge)

EXAMPLES:
- iPhone 13 128GB Good → Quick: ₹42,000, Median: ₹47,000, Max: ₹52,000
- Yamaha FG800 Good → Quick: ₹16,000, Median: ₹18,000, Max: ₹20,000
- Honda City 2018 → Quick: ₹7,50,000, Median: ₹8,25,000, Max: ₹9,00,000`;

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
      const quickPrice = Math.max(100, parseInt(result.quickPrice) || 4000);
      const medianPrice = Math.max(150, parseInt(result.medianPrice) || 5000);
      const maxPrice = Math.max(200, parseInt(result.maxPrice) || 6000);
      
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