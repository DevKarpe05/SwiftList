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
  suggestedPrice: number;
  priceRange: {
    min: number;
    max: number;
  };
  reasoning: string;
  confidence: number; // 0-1
}

export class SimplePricingService {
  async suggestPrice(input: SimplePricingInput): Promise<PricingResult> {
    try {
      const prompt = `
You are an expert Indian marketplace pricing analyst. Based on your training data, suggest realistic pricing for this product.

Product Details:
- Name: ${input.productName}
- Category: ${input.category}  
- Condition: ${input.condition}
- Brand: ${input.brand || 'Unknown'}
- Model: ${input.model || 'Unknown'}
- Additional Info: ${input.additionalInfo || 'None'}

Provide realistic Indian market pricing in INR based on:
1. Current market trends from your training data
2. Brand value and model specifications
3. Condition-based depreciation
4. Category-specific pricing patterns

Return JSON with:
- suggestedPrice: Most likely selling price (integer)
- priceRange: {min: lowest reasonable, max: highest reasonable}
- reasoning: Brief explanation (max 150 chars)
- confidence: How certain you are (0-1 float)

Examples:
- iPhone 13 128GB Good → ₹45,000 (range: ₹42,000-₹48,000)
- Yamaha FG800 Guitar Good → ₹18,000 (range: ₹16,000-₹22,000)
- Honda City 2018 Good → ₹8,50,000 (range: ₹8,00,000-₹9,00,000)
`;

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
      
      // Validate and sanitize the response
      return {
        suggestedPrice: Math.max(100, parseInt(result.suggestedPrice) || 5000),
        priceRange: {
          min: Math.max(50, parseInt(result.priceRange?.min) || 3000),
          max: Math.max(200, parseInt(result.priceRange?.max) || 8000),
        },
        reasoning: result.reasoning || "Based on market analysis",
        confidence: Math.min(1, Math.max(0, parseFloat(result.confidence) || 0.7)),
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
      const price = Math.round(basePrice * multiplier);
      
      return {
        suggestedPrice: price,
        priceRange: {
          min: Math.round(price * 0.8),
          max: Math.round(price * 1.2),
        },
        reasoning: "Fallback estimate based on category",
        confidence: 0.5,
      };
    }
  }
}

export const simplePricingService = new SimplePricingService();