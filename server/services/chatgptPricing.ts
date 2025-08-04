import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

interface ChatGPTPricingInput {
  image_url: string;
  category: string;
  model_hint?: string;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  location: string;
}

interface ChatGPTPricingResult {
  modelGuess: string;
  modelConfidence: number;
  titles: string[];
  description: string;
  pricing: {
    quickPrice: number;
    balancedPrice: number;
    maxPrice: number;
    conditionBase: number;
    confidence: 'high' | 'medium' | 'low';
  };
}

export class ChatGPTPricingService {
  
  async generatePricing(input: ChatGPTPricingInput): Promise<ChatGPTPricingResult> {
    try {
      console.log(`💰 Using ChatGPT 4o for pricing: ${input.category} in ${input.location}`);
      
      const pricingPrompt = `You are an expert in Indian marketplace pricing with comprehensive knowledge from your training data about resale values across OLX, Quikr, Facebook Marketplace, and other Indian platforms.

Analyze this ${input.category} product image and provide detailed pricing recommendations based on your extensive training data knowledge of Indian market prices.

Product Details:
- Category: ${input.category}
- Condition: ${input.condition}
- Location: ${input.location}
${input.model_hint ? `- Additional Info: ${input.model_hint}` : ''}

Based on your training data knowledge of Indian marketplace prices, provide:

1. **Product Identification**: 
   - Exact model/brand name if identifiable
   - Key specifications or features visible
   - Estimated age/year if applicable

2. **Indian Market Pricing Strategy** (all prices in INR):
   - **Quick Sale Price**: 10-15% below market value for fast sale (1-2 weeks)
   - **Balanced Price**: Fair market value based on current conditions (3-4 weeks)
   - **Maximum Price**: Optimistic but achievable price for patient sellers (6+ weeks)

3. **Marketplace Optimization**:
   - 4-5 compelling titles optimized for Indian buyers
   - Detailed description highlighting key selling points
   - Condition-specific pricing adjustments

Consider Indian market factors from your training data:
- Regional price variations (metro vs tier-2/3 cities)
- Typical depreciation rates for ${input.category}
- Buyer behavior and negotiation patterns
- Seasonal demand fluctuations
- Popular brands and models in India

Provide realistic pricing based on actual Indian market knowledge, not Western markets.

Format as JSON:
{
  "model": "exact product name/model if identifiable",
  "brand": "brand name",
  "confidence": 0.9,
  "specifications": ["key specs visible"],
  "titles": [
    "title optimized for Indian buyers",
    "alternative title with key features",
    "price-focused title",
    "condition-highlighted title"
  ],
  "description": "detailed marketplace description emphasizing value and condition",
  "pricing": {
    "quick_price": 25000,
    "balanced_price": 28000,
    "maximum_price": 32000,
    "reasoning": "detailed explanation of pricing strategy",
    "condition_adjustment": "how condition affects price",
    "market_position": "competitive analysis vs similar products"
  },
  "confidence_level": "high"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "system",
            content: "You are an expert pricing analyst for Indian online marketplaces with comprehensive knowledge of product values, regional pricing, and market trends from your training data. Focus on providing accurate, realistic pricing recommendations based on actual Indian market conditions."
          },
          {
            role: "user",
            content: [
              { type: "text", text: pricingPrompt },
              { type: "image_url", image_url: { url: input.image_url } }
            ]
          }
        ],
        response_format: { type: "json_object" },
        max_tokens: 1200
      });

      const aiResult = JSON.parse(response.choices[0].message.content || '{}');
      
      // Apply condition adjustments based on Indian market patterns
      const conditionMultipliers = {
        'new': 1.0,
        'like-new': 0.85,
        'good': 0.75,
        'fair': 0.60,
        'needs-repair': 0.45
      };
      
      const conditionMultiplier = conditionMultipliers[input.condition] || 0.75;
      
      // Location adjustments for Indian cities
      const locationMultipliers: { [key: string]: number } = {
        'mumbai': 1.15,
        'delhi': 1.12,
        'bangalore': 1.10,
        'chennai': 1.05,
        'pune': 1.05,
        'hyderabad': 1.05,
        'kolkata': 1.02,
        'ahmedabad': 1.00,
        'jaipur': 0.95,
        'lucknow': 0.90,
        'kanpur': 0.85,
        'nagpur': 0.90
      };
      
      const locationKey = input.location.toLowerCase();
      const locationMultiplier = locationMultipliers[locationKey] || 0.95; // Default for smaller cities
      
      const adjustmentFactor = conditionMultiplier * locationMultiplier;
      
      const result: ChatGPTPricingResult = {
        modelGuess: aiResult.model || `${input.category} Product`,
        modelConfidence: aiResult.confidence || 0.8,
        titles: aiResult.titles || [
          `${input.category} for Sale - ${input.condition} Condition`,
          `Quality ${input.category} Available in ${input.location}`,
          `${input.category} - Good Condition, Fair Price`,
          `Genuine ${input.category} for Immediate Sale`
        ],
        description: aiResult.description || `High-quality ${input.category} in ${input.condition} condition. Well-maintained and ready for immediate use. Perfect for buyers looking for reliable ${input.category.toLowerCase()} at competitive price. Serious buyers only.`,
        pricing: {
          quickPrice: Math.round((aiResult.pricing?.quick_price || 10000) * adjustmentFactor),
          balancedPrice: Math.round((aiResult.pricing?.balanced_price || 12000) * adjustmentFactor),
          maxPrice: Math.round((aiResult.pricing?.maximum_price || 14000) * adjustmentFactor),
          conditionBase: Math.round((aiResult.pricing?.balanced_price || 12000) * adjustmentFactor),
          confidence: aiResult.confidence_level === 'high' ? 'high' : 
                     aiResult.confidence >= 0.7 ? 'medium' : 'low'
        }
      };

      console.log(`✅ ChatGPT 4o pricing: ${result.modelGuess}`);
      console.log(`💰 Price range: ₹${result.pricing.quickPrice.toLocaleString()} - ₹${result.pricing.maxPrice.toLocaleString()}`);
      console.log(`📍 Location: ${input.location} (${Math.round(locationMultiplier * 100)}% of base price)`);
      console.log(`🔧 Condition: ${input.condition} (${Math.round(conditionMultiplier * 100)}% of new price)`);
      
      return result;

    } catch (error) {
      console.error("ChatGPT 4o pricing error:", error);
      
      // Fallback with reasonable category-based estimates
      const categoryBasePrices: { [key: string]: number } = {
        'electronics': 15000,
        'smartphone': 18000,
        'laptop': 35000,
        'tablet': 12000,
        'headphones': 3000,
        'camera': 25000,
        'fashion': 800,
        'shoes': 1500,
        'bag': 2000,
        'watch': 5000,
        'automotive': 150000,
        'bike': 40000,
        'car': 300000,
        'home & furniture': 8000,
        'sofa': 15000,
        'table': 5000,
        'chair': 3000,
        'beauty & personal care': 500,
        'perfume': 2000,
        'makeup': 800,
        'books & media': 200,
        'sports & fitness': 2000
      };
      
      const basePrice = categoryBasePrices[input.category.toLowerCase()] || 
                       categoryBasePrices['electronics'] || 10000;
      
      const conditionMultiplier = input.condition === 'new' ? 1.0 :
                                 input.condition === 'like-new' ? 0.85 :
                                 input.condition === 'good' ? 0.75 :
                                 input.condition === 'fair' ? 0.60 : 0.45;
      
      const adjustedBase = Math.round(basePrice * conditionMultiplier);
      
      return {
        modelGuess: `${input.category} Product`,
        modelConfidence: 0.6,
        titles: [
          `${input.category} for Sale - ${input.condition} Condition`,
          `Quality ${input.category} in ${input.location}`,
          `${input.category} - Excellent Value`,
          `Genuine ${input.category} for Sale`
        ],
        description: `${input.category} in ${input.condition} condition, available in ${input.location}. Well-maintained and ready for use.`,
        pricing: {
          quickPrice: Math.round(adjustedBase * 0.85),
          balancedPrice: adjustedBase,
          maxPrice: Math.round(adjustedBase * 1.15),
          conditionBase: adjustedBase,
          confidence: 'medium'
        }
      };
    }
  }
}