import OpenAI from "openai";
import { z } from "zod";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY || "default_key",
});

// Unified schema for complete listing analysis
const unifiedAnalysisSchema = z.object({
  // Product identification
  productIdentification: z.object({
    brand: z.string().optional(),
    model: z.string().optional(),
    category: z.string(),
    confidence: z.number().min(0).max(1),
    specifications: z.array(z.string()).optional(),
  }),
  
  // Content generation
  content: z.object({
    titleOptions: z.array(z.string()).min(3).max(5),
    description: z.string().max(500),
    condition: z.enum(['new', 'like-new', 'good', 'fair', 'needs-repair']).optional(),
  }),
  
  // Pricing analysis
  pricing: z.object({
    quickPrice: z.number().positive(),
    medianPrice: z.number().positive(),
    maxPrice: z.number().positive(),
    confidence: z.enum(['high', 'medium', 'low']),
    confidenceScore: z.number().min(0).max(1),
    appliedFactors: z.array(z.object({
      factor: z.string(),
      impact: z.number(),
      description: z.string(),
    })),
  }),
  
  // Platform recommendations
  platformRecommendations: z.object({
    primary: z.array(z.string()).max(3),
    reasoning: z.string(),
    confidence: z.number().min(0).max(1),
  }),
});

export type UnifiedAnalysisResult = z.infer<typeof unifiedAnalysisSchema>;

export interface UnifiedAnalysisInput {
  primaryImageUrl: string;
  additionalImageUrls?: string[];
  titleHint?: string;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  location?: string;
  userCategory?: string;
}

export class UnifiedAIService {
  private lastRequestTime = 0;
  private cache = new Map<string, UnifiedAnalysisResult>();
  private cacheExpiry = 10 * 60 * 1000; // 10 minutes

  private async enforceRateLimit() {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    const minDelay = 1000; // 1 second between requests

    if (timeSinceLastRequest < minDelay) {
      const waitTime = minDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    this.lastRequestTime = Date.now();
  }

  async analyzeProductComprehensively(input: UnifiedAnalysisInput): Promise<UnifiedAnalysisResult> {
    const cacheKey = this.generateCacheKey(input);
    
    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached) {
      console.log('📋 Using cached unified analysis');
      return cached;
    }

    await this.enforceRateLimit();

    try {
      console.log('🧠 Starting unified AI analysis...');

      const prompt = `You are FlipBot, an expert Indian marketplace analyst. Analyze this product image comprehensively and provide ALL the following information in a SINGLE response:

INPUTS:
- Condition: ${input.condition}
- Location: ${input.location || 'India'}
${input.titleHint ? `- User Hint: "${input.titleHint}"` : ''}
${input.userCategory ? `- Suggested Category: "${input.userCategory}"` : ''}

COMPREHENSIVE ANALYSIS REQUIRED:

1. **PRODUCT IDENTIFICATION**:
   - Exact brand and model if visible
   - Product category (Electronics, Fashion, Automotive, etc.)
   - Key specifications or features
   - Confidence level (0.0-1.0)

2. **CONTENT GENERATION**:
   - 4-5 compelling titles optimized for Indian buyers
   - Detailed description (2-3 sentences, highlight key features)
   - Refined condition assessment based on image

3. **PRICING STRATEGY** (Indian market, all prices in INR):
   - Quick Sale Price: 10-15% below market for fast sale
   - Balanced Price: Fair market value for normal timeline
   - Maximum Price: Optimistic but achievable price
   - Confidence level and applied factors

4. **PLATFORM RECOMMENDATIONS**:
   - Top 3 recommended platforms for this product type
   - Reasoning for recommendations
   - Success probability

INDIAN MARKET CONTEXT:
- Regional variations (metro vs tier-2/3 cities)
- Popular brands and negotiation patterns
- Seasonal demand factors
- Platform-specific audience preferences

PRICING GUIDELINES:
- Smartphones: ₹3,000-80,000
- Laptops: ₹15,000-1,50,000
- Cars: ₹50,000-25,00,000
- Electronics: ₹500-50,000
- Fashion: ₹200-10,000
- Furniture: ₹500-25,000

Return valid JSON matching this exact schema:
{
  "productIdentification": {
    "brand": "brand name or null",
    "model": "model name or null", 
    "category": "category name",
    "confidence": 0.85,
    "specifications": ["spec1", "spec2"]
  },
  "content": {
    "titleOptions": [
      "Primary compelling title",
      "Feature-focused title", 
      "Price-value title",
      "Urgency-based title"
    ],
    "description": "Detailed description highlighting key selling points and condition",
    "condition": "refined condition if different from input"
  },
  "pricing": {
    "quickPrice": 15000,
    "medianPrice": 18000,
    "maxPrice": 22000,
    "confidence": "high",
    "confidenceScore": 0.85,
    "appliedFactors": [
      {
        "factor": "Brand Premium",
        "impact": 15,
        "description": "Popular brand adds value"
      }
    ]
  },
  "platformRecommendations": {
    "primary": ["OLX", "Quikr", "Facebook Marketplace"],
    "reasoning": "High demand category with strong local market presence",
    "confidence": 0.8
  }
}`;

      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: input.primaryImageUrl } }
          ]
        }
      ];

      // Add additional images if provided
      if (input.additionalImageUrls && input.additionalImageUrls.length > 0) {
        input.additionalImageUrls.forEach((url, index) => {
          if (index < 3) { // Limit to 3 additional images
            (messages[0].content as any[]).push({
              type: "image_url",
              image_url: { url }
            });
          }
        });
      }

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        response_format: { type: "json_object" },
        max_tokens: 2000,
        temperature: 0.1,
      });

      const responseText = response.choices[0]?.message?.content;
      if (!responseText) {
        throw new Error('No response from OpenAI');
      }

      const parsedResponse = JSON.parse(responseText);
      const result = unifiedAnalysisSchema.parse(parsedResponse);

      // Cache the result
      this.cache.set(cacheKey, result);
      
      console.log('✅ Unified AI analysis complete');
      return result;

    } catch (error) {
      console.error('❌ Unified AI analysis failed:', error);
      throw new Error(`AI analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private generateCacheKey(input: UnifiedAnalysisInput): string {
    const keyParts = [
      input.primaryImageUrl.split('/').pop() || 'unknown',
      input.condition,
      input.titleHint || '',
      input.userCategory || '',
      input.location || 'india'
    ];
    return keyParts.join('-').toLowerCase().replace(/[^a-z0-9-]/g, '');
  }

  clearCache() {
    this.cache.clear();
    console.log('🗑️ Unified AI cache cleared');
  }
}

export const unifiedAIService = new UnifiedAIService();