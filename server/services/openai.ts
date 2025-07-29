import OpenAI from "openai";
import { z } from "zod";
import type { AutoCopy } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key",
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
Analyze this product image and generate marketplace listing content following these rules:

TONE & LANGUAGE:
- Use simple, friendly English (Hindi terms like ₹ are okay)
- Max 55 characters per title; max 400 characters for description

TRUTHFULNESS & COMPLIANCE:
- Never claim "brand new" if condition is not 'new'
- Mention visible flaws (scratches, dents) if detected
- Use "appears genuine" instead of guaranteeing authenticity unless brand marks are clear
- No medical claims, fake scarcity, or unverifiable superlatives
- Follow marketplace policies

STRUCTURE:
- Generate 3-4 title options including brand + key spec + condition
- Description format:
  1. What it is & current condition
  2. Key features/accessories (max 2)
  3. Honest usage info
  4. End with friendly CTA

OUTPUT FORMAT:
Return JSON with: titleOptions (array of 3-4 strings), description (string ≤400 chars), price (number in INR), category (string), confidence (0-1 float)

Current condition: ${condition}
${titleHint ? `Title hint: ${titleHint}` : ''}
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
