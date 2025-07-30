import OpenAI from "openai";
import { z } from "zod";
import type { AutoCopy } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "default_key",
});

const aiAnalysisSchema = z.object({
  titleOptions: z.array(z.string()).min(3).max(4),
  description: z.string().max(400),
  price: z.number().positive(),
  category: z.string(),
  confidence: z.number().min(0).max(1),
  condition: z.enum(['new', 'like-new', 'good', 'fair', 'needs-repair']).optional(),
});

export class CopyService {
  async generateCopy(
    titleHint: string,
    imageUrl: string,
    condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair'
  ): Promise<AutoCopy> {
    try {
      const prompt = `
You are an expert Indian marketplace analyst. Analyze this product image and generate accurate listing content.

CRITICAL: SMART PRICING ANALYSIS
1. IDENTIFY EXACT PRODUCT:
   - Brand (Apple, Samsung, Yamaha, Royal Enfield, etc.)
   - Model/variant (iPhone 13, Galaxy S23, FG800, Classic 350, etc.)
   - Key specifications (storage, RAM, engine size, year, etc.)
   - Age indicators (design, wear patterns, technology generation)

2. ESTIMATE REALISTIC PRICE:
   - Research current Indian market values for this EXACT model
   - Consider condition, age, and depreciation
   - Factor in brand premium (Apple/iPhone: 30-50k+, Samsung flagship: 20-40k, Yamaha guitars: 15-30k)
   - Use these reference ranges:
     * Smartphones: ₹8,000-80,000 (based on model/specs)
     * Guitars: ₹12,000-50,000 (acoustic), ₹20,000-1,00,000 (electric)
     * Laptops: ₹25,000-1,50,000 (based on processor/brand)
     * Cars: ₹2,00,000-15,00,000 (based on model/year)
     * Bikes: ₹50,000-3,00,000 (based on engine/brand)

3. CONDITION ADJUSTMENT:
   - New: 90-95% of retail
   - Like-new: 80-85% of retail  
   - Good: 65-75% of retail
   - Fair: 45-60% of retail
   - Needs-repair: 30-40% of retail

LISTING REQUIREMENTS:
- Titles: Brand + model + key spec + condition (max 55 chars)
- Description: Product details, condition, features, usage (max 400 chars)
- Price: Realistic market value in INR (integer, no decimals)
- Category: electronics, music, automotive, etc.
- Confidence: How certain you are about product identification (0-1)

EXAMPLES:
- Guitar image → "Yamaha FG800 Acoustic Guitar Good Condition" → ₹18,000-22,000
- iPhone image → "iPhone 13 128GB Blue Excellent Condition" → ₹45,000-52,000
- Laptop image → "HP Pavilion i5 8GB RAM 512GB SSD Good" → ₹35,000-42,000

Current condition: ${condition}
${titleHint ? `Title hint: ${titleHint}` : ''}

Return JSON: {titleOptions: string[], description: string, price: number, category: string, confidence: number}
`;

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
                  url: imageUrl,
                },
              },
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

      // Ensure at least 3 distinct title options
      const uniqueTitles = Array.from(new Set(validated.titleOptions));
      if (uniqueTitles.length < 3) {
        throw new Error("Insufficient unique title suggestions");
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
