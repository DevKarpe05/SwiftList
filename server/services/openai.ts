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
  // Auto-detected product details
  brand: z.string().optional(),
  model: z.string().optional(),
  // Instant pricing suggestions
  quickPrice: z.number().positive().optional(),
  medianPrice: z.number().positive().optional(),
  maxPrice: z.number().positive().optional(),
});

export class CopyService {
  async generateCopy(
    titleHint: string,
    primaryImageUrl: string,
    condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair',
    additionalImageUrls: string[] = []
  ): Promise<AutoCopy> {
    // Try advanced pricing with comparables first
    try {
      const { advancedPricingService } = await import('./advancedPricing');
      
      // Fetch real marketplace comparables
      const comps = await advancedPricingService.fetchComparables(titleHint, 'general', 'mumbai');
      
      if (comps.length >= 3) {
        const result = await advancedPricingService.generateAdvancedPricing({
          image_url: primaryImageUrl,
          category: 'general',
          model_hint: titleHint,
          condition,
          location: 'Mumbai',
          comps
        });

        return {
          titleOptions: result.titles,
          description: result.description,
          price: result.pricing.balancedPrice,
          category: 'general',
          confidence: result.modelConfidence,
          brand: result.modelGuess.split(' ')[0] || undefined,
          model: result.modelGuess,
          quickPrice: result.pricing.quickPrice,
          medianPrice: result.pricing.balancedPrice,
          maxPrice: result.pricing.maxPrice,
        };
      }
    } catch (error) {
      console.log('Advanced pricing unavailable, falling back to AI-only approach:', error);
    }

    // Fallback to original AI-only approach
    try {
      const prompt = `You are FlipBot, an AI resale listing specialist for the Indian market. Your expertise covers all product categories with focus on accurate identification and market-appropriate pricing.

CORE OBJECTIVES:
1. PRODUCT IDENTIFICATION: Precisely identify brand, model, and specifications from the image and hint
2. COPY GENERATION: Create natural, conversion-optimized listing content  
3. PRICING ANALYSIS: Generate realistic pricing based on current Indian market conditions
4. OUTPUT FORMATTING: Return structured JSON for seamless app integration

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

2. PURE COMPARABLES-BASED PRICING (NO DEPRECIATION):
   - Base pricing EXCLUSIVELY on what similar items are currently selling for on OLX/Quikr
   - For watches: Check exact model listings on Indian marketplaces
   - For electronics: Look at current resale prices, not retail prices
   - For vehicles: Use actual marketplace data, not book values
   - For fashion/luxury: Focus on current demand and comparable listings
   
3. MARKETPLACE COMPETITIVE ANALYSIS:
   - Research what the EXACT same model is listed for right now
   - Consider current supply/demand dynamics
   - Factor in location-based pricing variations (metros vs tier-2 cities)
   - Account for seasonal demand patterns
   
4. CONDITION-BASED MARKET POSITIONING:
   - New: Price at higher end of current market range
   - Like-new: Price at median of current market range
   - Good: Price at lower-median of current market range
   - Fair: Price at lower end of current market range
   - Needs-repair: Price below current market floor

5. AUTO-DETECTION & INSTANT PRICING:
   - Extract brand and model automatically if clearly visible
   - Provide three-tier instant pricing: quickPrice (fast sale), medianPrice (recommended), maxPrice (patient seller)
   - Base all prices on current marketplace comparables
   - Quick: 8-12% below median for 1-2 day sales
   - Median: Current market price for ~7 day sales
   - Max: 5-10% above median for patient sellers (2-3 weeks)

6. NATURAL LISTING CONTENT:
   - Generate exactly 3-4 clear title variations ≤ 55 chars each
   - Write ONE natural description ≤ 400 chars that sounds genuinely human
   - Be friendly and honest, not overly pushy or dramatic
   - Include relevant details and genuine selling reason
   - Include category classification
   - Provide confidence score (0-1) for product identification and pricing accuracy

OUTPUT FORMAT (JSON only):
{
  "titleOptions": ["Brand Model Condition", "Brand Model Feature", "Category Brand Good", "Type Brand Specs"],
  "description": "Selling my [Product] in [condition]. [Key specs mentioned naturally]. [Genuine reason for selling]. [Contact preference if needed].",
  "price": 25000,
  "category": "electronics",
  "confidence": 0.85,
  "brand": "Apple",
  "model": "iPhone 13 128GB",
  "quickPrice": 23000,
  "medianPrice": 25000,
  "maxPrice": 27000
}

DESCRIPTION WRITING RULES:
- Start simply: "Selling my [product]" or "Looking to sell my [product]"
- Use first person naturally ("my", "I'm selling") without overdoing it
- Include 2-3 key specs in conversational language
- Add a genuine, brief selling reason ("upgrading", "moving", "don't use much")
- Keep tone friendly but not overly enthusiastic
- Optional: End with simple contact note if natural ("Feel free to message")

PRICING METHODOLOGY:
1. Identify the EXACT product model, variant, and specifications
2. Research current OLX/Quikr listings for the same model
3. Price based on what similar condition items are ACTUALLY selling for
4. Ignore original retail price - focus only on current resale market
5. Consider regional pricing variations and current demand

EXAMPLES:
- Casio G-Shock DW-5600E → Check current OLX prices for same model, typically ₹2,500-4,500 depending on condition
- Apple Watch Series 7 45mm → Current marketplace prices ₹25,000-35,000 based on condition and storage
- Yamaha FG800 → Current resale prices ₹8,000-15,000 based on actual listings

${additionalImageUrls.length > 0 ? 
  `ADDITIONAL IMAGES: You have ${additionalImageUrls.length} additional images showing different angles/details of the same product. Use these for more accurate identification and condition assessment.` : 
  ''
}

Analyze the image${additionalImageUrls.length > 0 ? 's' : ''} and provide pricing based EXCLUSIVELY on current Indian marketplace comparables. Do NOT use depreciation formulas - only use what similar items are selling for RIGHT NOW.`;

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
