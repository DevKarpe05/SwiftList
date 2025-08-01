import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

interface ComparableItem {
  title: string;
  price: number;
  condition?: string;
  location?: string;
  url?: string;
  source: string;
}

interface PureLLMPricingResult {
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  confidence: 'green' | 'amber' | 'red';
  confidenceScore: number;
  reasoning: string;
  comparableAnalysis: string;
  marketInsights: string[];
  method: 'pure_llm_with_comps';
}

export class PureLLMPricingService {
  async analyzeWithComparables(
    productInfo: {
      productName: string;
      brand?: string;
      model?: string;
      category: string;
      condition: string;
      additionalInfo?: string;
    },
    comparables: ComparableItem[]
  ): Promise<PureLLMPricingResult> {
    
    const prompt = `You are India's leading marketplace pricing expert with deep knowledge of luxury goods, electronics, and consumer products. Analyze this product and comparable listings to determine accurate resale pricing.

PRODUCT TO PRICE:
- Name: ${productInfo.productName}
- Brand: ${productInfo.brand || 'Not specified'}
- Model: ${productInfo.model || 'Not specified'}
- Category: ${productInfo.category}
- Condition: ${productInfo.condition}
- Additional Info: ${productInfo.additionalInfo || 'None'}

REAL MARKETPLACE COMPARABLES:
${comparables.length > 0 
  ? comparables.map((comp, i) => `${i+1}. ${comp.title} - ₹${comp.price.toLocaleString()} (${comp.condition || 'N/A'}) [${comp.source}]`).join('\n')
  : 'No comparable listings found - rely on your market knowledge'
}

PRICING ANALYSIS REQUIREMENTS:

1. LUXURY ITEM EXPERTISE:
   - Rolex watches: ₹2-15 lakhs based on model (Datejust, Submariner, GMT, etc.)
   - Omega, Tag Heuer: ₹50k-5 lakhs
   - Premium phones (iPhone 15 Pro, Galaxy S24 Ultra): ₹80k-1.5 lakhs
   - MacBook Pro: ₹1-3 lakhs depending on specs and year
   - Gaming laptops: ₹60k-2.5 lakhs

2. COMPARABLE ANALYSIS:
   - If comparables exist: Use them as primary reference, adjust for condition differences
   - If no comparables: Use your extensive market knowledge and brand value understanding
   - Consider condition impact: New (95-100%), Like New (85-95%), Good (70-85%), Fair (50-70%), Poor (30-50%)

3. INDIAN MARKET FACTORS:
   - Brand premium and recognition
   - Import duties and original pricing
   - Depreciation patterns specific to category
   - Seasonal demand variations
   - Regional price differences

4. THREE-TIER PRICING STRATEGY:
   - Quick Sale: Fast liquidation price (usually 10-15% below market)
   - Market Price: Fair value for normal selling timeline
   - Premium Price: Aspirational pricing for patient sellers

CRITICAL INSTRUCTIONS:
- Never use generic depreciation formulas
- For luxury items, research actual market values
- Be specific about reasoning behind each price point
- Consider brand equity and desirability
- Factor in scarcity and demand

OUTPUT FORMAT (JSON only):
{
  "quickPrice": [fast sale price],
  "medianPrice": [fair market value],
  "maxPrice": [premium asking price],
  "confidence": "green|amber|red",
  "confidenceScore": [0.0-1.0],
  "reasoning": "Detailed explanation of pricing logic",
  "comparableAnalysis": "Analysis of how comparables influenced pricing",
  "marketInsights": ["Key market factors", "Brand considerations", "Condition impact"],
  "method": "pure_llm_with_comps"
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `You are an expert pricing analyst with 15+ years experience in Indian luxury and consumer goods markets. You have intimate knowledge of:

- Luxury watch markets (Rolex, Omega, etc.) with actual resale values
- Premium electronics depreciation and demand patterns  
- Regional price variations across Indian metros
- Brand premium calculations and market positioning
- Authentic marketplace data interpretation

You NEVER use generic formulas. Every price is based on real market knowledge and comparable analysis.`
        },
        {
          role: "user",
          content: prompt
        }
      ],
      response_format: { type: "json_object" },
      temperature: 0.1 // Very low for consistent pricing
    });

    const content = response.choices[0]?.message?.content;
    if (!content) {
      throw new Error("No response from OpenAI");
    }

    const result = JSON.parse(content);
    
    return {
      quickPrice: Math.round(result.quickPrice || 0),
      medianPrice: Math.round(result.medianPrice || 0),
      maxPrice: Math.round(result.maxPrice || 0),
      confidence: result.confidence || 'amber',
      confidenceScore: result.confidenceScore || 0.5,
      reasoning: result.reasoning || 'Market analysis completed',
      comparableAnalysis: result.comparableAnalysis || 'No comparables analysis',
      marketInsights: result.marketInsights || [],
      method: 'pure_llm_with_comps'
    };
  }
}

export const pureLLMPricingService = new PureLLMPricingService();