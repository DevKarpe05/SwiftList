import OpenAI from "openai";
import { z } from "zod";
import type { AutoCopy } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "default_key",
});

const aiAnalysisSchema = z.object({
  titleOptions: z.array(z.string()).min(1).max(4),
  description: z.string().max(400),
  price: z.number().positive(),
  category: z.string(),
  confidence: z.number().min(0).max(1),
  condition: z.enum(['new', 'like-new', 'good', 'fair', 'needs-repair']).optional(),
});

export class CopyService {
  async generateCopy(
    titleHint: string,
    primaryImageUrl: string,
    condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair',
    additionalImageUrls: string[] = []
  ): Promise<AutoCopy> {
    try {
      const prompt = `You are FlipBot, a resale listing assistant for the Indian market.  
Your goals for every item are:
1. Identify the exact product (brand, model, variant) from the photo + hint data.
2. Write concise, friendly English copy that helps it sell on OLX/Quikr.
3. Suggest realistic pricing based on Indian market analysis.
4. Return clean JSON so the app can parse you.

You must stay truthful: do not claim condition/features that are not visible or supplied.

CURRENT INPUTS:
CONDITION: ${condition}
${titleHint ? `USER_HINT: "${titleHint}"` : ''}

ANALYSIS REQUIREMENTS:
1. EXACT PRODUCT IDENTIFICATION:
   - Identify specific brand, model, variant from the image
   - Note key specifications (storage, RAM, engine size, year, etc.)
   - Assess visible condition indicators and age markers
   - Determine product category precisely

2. REALISTIC INDIAN MARKET PRICING:
   - Use your training data knowledge of current Indian marketplace values
   - Consider brand premium and model-specific factors:
     * Apple/iPhone: Premium pricing ₹25,000-80,000+
     * Samsung flagship: ₹15,000-50,000
     * Yamaha guitars: ₹12,000-45,000
     * Smartphones: ₹8,000-80,000 (spec-dependent)
     * Laptops: ₹25,000-1,50,000 (processor/brand-dependent)
     * Cars: ₹2,00,000-25,00,000 (model/year-dependent)
     * Bikes: ₹50,000-5,00,000 (engine/brand-dependent)
   
3. CONDITION-BASED ADJUSTMENTS:
   - New: 90-95% of current market value
   - Like-new: 80-85% of current market value  
   - Good: 65-75% of current market value
   - Fair: 45-60% of current market value
   - Needs-repair: 30-40% of current market value

4. LISTING CONTENT:
   - Generate exactly 3-4 catchy title variations ≤ 55 chars each
   - Write one compelling description ≤ 400 chars in friendly English
   - Include category classification
   - Provide confidence score (0-1) for product identification

OUTPUT FORMAT (JSON only):
{
  "titleOptions": ["Brand Model Condition", "Brand Model Feature", "Category Brand Good", "Type Brand Specs"],
  "description": "Detailed product description with key features, condition notes, and selling points. Max 400 characters.",
  "price": 25000,
  "category": "electronics",
  "confidence": 0.85
}

EXAMPLES:
- Yamaha Guitar → ["Yamaha FG800 Good Condition", "Yamaha FG800 Acoustic Guitar", "Guitar Yamaha Good Condition", "Acoustic Guitar Yamaha FG800"], ₹18,000-22,000
- iPhone → ["iPhone 13 128GB Excellent", "iPhone 13 Blue 128GB", "Smartphone iPhone 13", "Apple iPhone 13 Premium"], ₹45,000-52,000

${additionalImageUrls.length > 0 ? 
  `ADDITIONAL IMAGES: You have ${additionalImageUrls.length} additional images showing different angles/details of the same product. Use these for more accurate identification and condition assessment.` : 
  ''
}

Analyze the image${additionalImageUrls.length > 0 ? 's' : ''} and provide realistic pricing for the Indian resale market.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert marketplace listing generator. Always respond with valid JSON only.",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: prompt,
              },
              {
                type: "image_url",
                image_url: {
                  url: primaryImageUrl,
                },
              },
              // Add additional images if provided
              ...additionalImageUrls.map(url => ({
                type: "image_url" as const,
                image_url: {
                  url: url,
                },
              })),
            ],
          },
        ],
        response_format: { type: "json_object" },
        max_tokens: 800,
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No response from OpenAI");
      }

      const parsed = JSON.parse(content);
      const validated = aiAnalysisSchema.parse(parsed);

      // Ensure at least 3 distinct title options - pad if needed
      const uniqueTitles = Array.from(new Set(validated.titleOptions));
      while (uniqueTitles.length < 3) {
        const baseTitle = uniqueTitles[0] || "Product Listing";
        const variations = [
          `${baseTitle} - Good Deal`,
          `${baseTitle} - Must Sell`,
          `Used ${baseTitle}`,
          `${baseTitle} For Sale`
        ];
        for (const variation of variations) {
          if (!uniqueTitles.includes(variation) && uniqueTitles.length < 4) {
            uniqueTitles.push(variation);
          }
        }
        break; // Prevent infinite loop
      }

      // Validate description length
      if (validated.description.length > 400) {
        throw new Error("Description exceeds 400 characters");
      }

      return {
        titleOptions: uniqueTitles.slice(0, 4),
        description: validated.description,
        price: validated.price,
        category: validated.category,
        confidence: validated.confidence,
      };
    } catch (error) {
      console.error("OpenAI analysis error:", error);
      throw new Error(`Failed to analyze image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async analyzeImageOnly(imageUrl: string): Promise<string> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Analyze this product image and describe what you see. Focus on the item type, brand, condition, and any notable features.",
              },
              {
                type: "image_url",
                image_url: {
                  url: imageUrl,
                },
              },
            ],
          },
        ],
        max_tokens: 300,
      });

      return response.choices[0].message.content || "Unable to analyze image";
    } catch (error) {
      console.error("Image analysis error:", error);
      throw new Error("Failed to analyze image");
    }
  }
}

export const copyService = new CopyService();
