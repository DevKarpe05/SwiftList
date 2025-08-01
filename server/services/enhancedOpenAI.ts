import OpenAI from "openai";
import { pricingCache } from "./pricingCache";

const openai = new OpenAI({
  apiKey: process.env.FINAL_OPENAI_API_KEY || process.env.OPENAI_API_KEY,
});

// Enhanced OpenAI service with intelligent caching and refined prompts
export class EnhancedOpenAIService {
  private lastRequestTime = 0;
  private rateLimitDelay = 1500; // 1.5 seconds between requests

  // Memoized image analysis to avoid repeat processing
  private analyzeImageMemoized = pricingCache.createMemoizedPricingFunction(
    this._analyzeImage.bind(this),
    (imageUrl: string, prompt: string) => `image-${imageUrl.slice(-20)}-${prompt.slice(0, 50)}`
  );

  // Rate-limited request wrapper
  private async makeRateLimitedRequest<T>(requestFn: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const waitTime = this.rateLimitDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
    return await requestFn();
  }

  private async _analyzeImage(imageUrl: string, prompt: string): Promise<any> {
    return this.makeRateLimitedRequest(async () => {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageUrl } }
            ]
          }
        ],
        max_tokens: 1000,
        temperature: 0.2,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from OpenAI Vision API");
      }

      return JSON.parse(content);
    });
  }

  async analyzeProductImage(imageUrl: string, condition: string): Promise<any> {
    const prompt = `You are FlipBot's product recognition specialist. Analyze this image and provide detailed product information for Indian marketplace listing.

ANALYSIS REQUIREMENTS:
1. PRODUCT IDENTIFICATION: Identify exact brand, model, variant, and key specifications
2. CONDITION ASSESSMENT: Evaluate condition based on visible wear, damage, or quality indicators  
3. MARKETABILITY: Assess features that impact resale value in Indian market
4. LISTING OPTIMIZATION: Generate compelling title variations and description

USER-SPECIFIED CONDITION: ${condition}

OUTPUT FORMAT (JSON only):
{
  "productId": {
    "brand": "Samsung",
    "model": "Galaxy S21 Ultra",
    "variant": "256GB Phantom Black",
    "category": "smartphones"
  },
  "specifications": {
    "storage": "256GB",
    "ram": "12GB", 
    "year": "2021",
    "color": "Phantom Black"
  },
  "conditionAnalysis": {
    "visual": "good",
    "confidence": 0.9,
    "notes": "Minor scratches on back, screen appears clean"
  },
  "marketingCopy": {
    "titles": [
      "Samsung Galaxy S21 Ultra 256GB Phantom Black",
      "Galaxy S21 Ultra 12GB RAM 256GB Storage",
      "Samsung S21 Ultra Camera Phone 256GB"
    ],
    "description": "Selling my Galaxy S21 Ultra in good condition. 256GB storage, 12GB RAM. Great camera quality and performance. Minor usage marks but works perfectly. Upgrading to newer model.",
    "keyFeatures": ["108MP Camera", "12GB RAM", "5G Ready", "256GB Storage"]
  },
  "pricingContext": {
    "originalPrice": 105000,
    "depreciationFactors": ["2+ years old", "minor wear"],
    "premiumFeatures": ["high storage", "flagship specs"]
  }
}

CRITICAL INSTRUCTIONS:
- Be precise about product identification - avoid generic descriptions
- Consider Indian market preferences (storage, brand value, specifications)
- Generate natural, conversion-focused copy that builds buyer confidence
- Include realistic pricing context based on Indian market knowledge`;

    return this.analyzeImageMemoized(imageUrl, prompt);
  }

  async generateListingCopy(productInfo: any, userPreferences?: any): Promise<any> {
    const cacheKey = `copy-${productInfo.brand}-${productInfo.model}-${productInfo.condition}`;
    const cached = pricingCache.get(cacheKey);
    if (cached) return cached;

    const result = await this.makeRateLimitedRequest(async () => {
      const prompt = `You are FlipBot's copywriting specialist. Generate compelling listing content for this product.

PRODUCT DETAILS:
${JSON.stringify(productInfo, null, 2)}

USER PREFERENCES:
${JSON.stringify(userPreferences || {}, null, 2)}

GENERATE LISTING CONTENT:
1. Create 3-4 title variations (≤55 characters each)
2. Write a natural, persuasive description (≤400 characters)
3. Highlight key selling points and features
4. Include genuine selling reason and contact preference

TONE GUIDELINES:
- Use first person naturally ("my", "I'm selling") 
- Be honest about condition without underselling
- Create urgency without being pushy
- Focus on value and specifications that matter to Indian buyers

OUTPUT FORMAT (JSON only):
{
  "titles": ["Title 1", "Title 2", "Title 3", "Title 4"],
  "description": "Natural listing description...",
  "highlights": ["Key Feature 1", "Key Feature 2", "Key Feature 3"],
  "sellingReason": "Upgrading to newer model",
  "confidence": 0.9
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are a copywriting expert specializing in Indian marketplace listings. Generate natural, conversion-optimized content."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.3,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("No response from OpenAI");
      
      return JSON.parse(content);
    });

    pricingCache.set(cacheKey, result);
    return result;
  }

  // Enhanced text-only product analysis for non-image inputs
  async analyzeProductFromText(productName: string, details: any): Promise<any> {
    const cacheKey = `text-${productName}-${JSON.stringify(details).slice(0, 50)}`;
    const cached = pricingCache.get(cacheKey);
    if (cached) return cached;

    const result = await this.makeRateLimitedRequest(async () => {
      const prompt = `You are FlipBot's product analysis specialist. Analyze this product information and provide structured details for marketplace listing.

PRODUCT INPUT:
Name: ${productName}
Details: ${JSON.stringify(details, null, 2)}

ANALYSIS OBJECTIVES:
1. Extract and normalize brand, model, specifications
2. Determine appropriate category and subcategory
3. Identify key features that impact value
4. Assess completeness of information

OUTPUT FORMAT (JSON only):
{
  "productInfo": {
    "brand": "extracted brand",
    "model": "extracted model", 
    "category": "category",
    "specifications": {
      "key": "value"
    }
  },
  "completeness": 0.8,
  "missingInfo": ["battery capacity", "warranty status"],
  "valueFactors": ["high storage", "recent model", "popular brand"],
  "marketCategory": "smartphones"
}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system", 
            content: "You are a product analysis expert. Extract and structure product information accurately."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        temperature: 0.1,
        response_format: { type: "json_object" }
      });

      const content = response.choices[0]?.message?.content;
      if (!content) throw new Error("No response from OpenAI");
      
      return JSON.parse(content);
    });

    pricingCache.set(cacheKey, result);
    return result;
  }
}

export const enhancedOpenAIService = new EnhancedOpenAIService();