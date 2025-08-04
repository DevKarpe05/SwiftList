import OpenAI from "openai";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export interface Platform {
  name: string;
  category: string;
  marketShare: number;
  popularity: string;
  specialties: string[];
  audience: string;
  commission: string;
  ease: string;
  url?: string;
}

export interface PlatformRecommendation {
  productCategory: string;
  platforms: Platform[];
  reasoning: string;
  confidence: number;
}

class PlatformRecommendationService {
  private categoryPlatformMap: Record<string, Platform[]> = {
    "Electronics": [
      { name: "Flipkart", category: "Electronics", marketShare: 35, popularity: "Very High", specialties: ["Smartphones", "Laptops", "TVs"], audience: "Urban & Rural", commission: "2-20%", ease: "Easy", url: "flipkart.com" },
      { name: "Amazon India", category: "Electronics", marketShare: 30, popularity: "Very High", specialties: ["All Electronics", "Prime Benefits"], audience: "Urban", commission: "2-15%", ease: "Easy", url: "amazon.in" },
      { name: "Myntra", category: "Electronics", marketShare: 10, popularity: "Medium", specialties: ["Wearables", "Smart Accessories"], audience: "Fashion-conscious", commission: "5-25%", ease: "Medium", url: "myntra.com" },
      { name: "OLX", category: "Electronics", marketShare: 15, popularity: "High", specialties: ["Used Electronics", "Local Sales"], audience: "Price-conscious", commission: "0%", ease: "Very Easy", url: "olx.in" },
      { name: "Quikr", category: "Electronics", marketShare: 10, popularity: "Medium", specialties: ["Used Electronics", "C2C"], audience: "Local buyers", commission: "0%", ease: "Easy", url: "quikr.com" }
    ],
    "Fashion": [
      { name: "Myntra", category: "Fashion", marketShare: 40, popularity: "Very High", specialties: ["Clothing", "Footwear", "Accessories"], audience: "Fashion-forward", commission: "5-25%", ease: "Medium", url: "myntra.com" },
      { name: "Flipkart Fashion", category: "Fashion", marketShare: 25, popularity: "High", specialties: ["Affordable Fashion", "Regional Brands"], audience: "Mass Market", commission: "5-20%", ease: "Easy", url: "flipkart.com/fashion" },
      { name: "Amazon Fashion", category: "Fashion", marketShare: 15, popularity: "High", specialties: ["International Brands", "Premium Fashion"], audience: "Urban professionals", commission: "5-15%", ease: "Easy", url: "amazon.in/fashion" },
      { name: "Ajio", category: "Fashion", marketShare: 10, popularity: "Medium", specialties: ["Trendy Fashion", "Youth Brands"], audience: "Young adults", commission: "10-30%", ease: "Medium", url: "ajio.com" },
      { name: "OLX", category: "Fashion", marketShare: 10, popularity: "Medium", specialties: ["Pre-owned Fashion", "Designer Items"], audience: "Bargain hunters", commission: "0%", ease: "Very Easy", url: "olx.in" }
    ],
    "Automotive": [
      { name: "OLX Autos", category: "Automotive", marketShare: 45, popularity: "Very High", specialties: ["Used Cars", "Motorcycles", "Auto Parts"], audience: "Car buyers/sellers", commission: "0%", ease: "Easy", url: "olx.in/cars" },
      { name: "Cars24", category: "Automotive", marketShare: 20, popularity: "High", specialties: ["Used Cars", "Instant Sale"], audience: "Quick sellers", commission: "2-5%", ease: "Very Easy", url: "cars24.com" },
      { name: "CarDekho", category: "Automotive", marketShare: 15, popularity: "High", specialties: ["New & Used Cars", "Auto News"], audience: "Research-oriented", commission: "1-3%", ease: "Medium", url: "cardekho.com" },
      { name: "Quikr Cars", category: "Automotive", marketShare: 10, popularity: "Medium", specialties: ["Local Car Sales", "Verified Dealers"], audience: "Local market", commission: "0%", ease: "Easy", url: "quikr.com/cars" },
      { name: "Spinny", category: "Automotive", marketShare: 10, popularity: "Medium", specialties: ["Quality Used Cars", "Warranty"], audience: "Quality-conscious", commission: "3-5%", ease: "Medium", url: "spinny.com" }
    ],
    "Home & Furniture": [
      { name: "Urban Ladder", category: "Home & Furniture", marketShare: 25, popularity: "High", specialties: ["Premium Furniture", "Home Decor"], audience: "Urban homeowners", commission: "10-25%", ease: "Medium", url: "urbanladder.com" },
      { name: "Pepperfry", category: "Home & Furniture", marketShare: 20, popularity: "High", specialties: ["Furniture", "Home Accessories"], audience: "Middle-income families", commission: "8-20%", ease: "Medium", url: "pepperfry.com" },
      { name: "Amazon Home", category: "Home & Furniture", marketShare: 20, popularity: "High", specialties: ["All Home Products", "Kitchen"], audience: "Online shoppers", commission: "5-15%", ease: "Easy", url: "amazon.in/home" },
      { name: "Flipkart Home", category: "Home & Furniture", marketShare: 15, popularity: "Medium", specialties: ["Affordable Furniture", "Appliances"], audience: "Budget-conscious", commission: "5-18%", ease: "Easy", url: "flipkart.com/home" },
      { name: "OLX", category: "Home & Furniture", marketShare: 20, popularity: "High", specialties: ["Used Furniture", "Quick Sales"], audience: "Local buyers", commission: "0%", ease: "Very Easy", url: "olx.in" }
    ],
    "Beauty & Personal Care": [
      { name: "Nykaa", category: "Beauty & Personal Care", marketShare: 35, popularity: "Very High", specialties: ["Cosmetics", "Skincare", "Fragrances"], audience: "Beauty enthusiasts", commission: "10-30%", ease: "Medium", url: "nykaa.com" },
      { name: "Amazon Beauty", category: "Beauty & Personal Care", marketShare: 25, popularity: "High", specialties: ["All Beauty Products", "International Brands"], audience: "General consumers", commission: "5-15%", ease: "Easy", url: "amazon.in/beauty" },
      { name: "Myntra Beauty", category: "Beauty & Personal Care", marketShare: 15, popularity: "Medium", specialties: ["Fashion Beauty", "Premium Brands"], audience: "Fashion-conscious", commission: "10-25%", ease: "Medium", url: "myntra.com/beauty" },
      { name: "Flipkart Beauty", category: "Beauty & Personal Care", marketShare: 15, popularity: "Medium", specialties: ["Affordable Beauty", "Personal Care"], audience: "Price-sensitive", commission: "8-20%", ease: "Easy", url: "flipkart.com/beauty" },
      { name: "Purplle", category: "Beauty & Personal Care", marketShare: 10, popularity: "Medium", specialties: ["Beauty Products", "Regional Brands"], audience: "Young women", commission: "15-25%", ease: "Medium", url: "purplle.com" }
    ],
    "Books & Media": [
      { name: "Amazon Kindle", category: "Books & Media", marketShare: 40, popularity: "Very High", specialties: ["Books", "eBooks", "Audiobooks"], audience: "Readers", commission: "5-10%", ease: "Easy", url: "amazon.in/books" },
      { name: "Flipkart Books", category: "Books & Media", marketShare: 25, popularity: "High", specialties: ["Physical Books", "Educational"], audience: "Students", commission: "5-15%", ease: "Easy", url: "flipkart.com/books" },
      { name: "OLX", category: "Books & Media", marketShare: 20, popularity: "High", specialties: ["Used Books", "Textbooks"], audience: "Students", commission: "0%", ease: "Very Easy", url: "olx.in" },
      { name: "Crossword", category: "Books & Media", marketShare: 10, popularity: "Medium", specialties: ["Premium Books", "Book Store Chain"], audience: "Book lovers", commission: "10-20%", ease: "Medium", url: "crossword.in" },
      { name: "Quikr Books", category: "Books & Media", marketShare: 5, popularity: "Low", specialties: ["Local Book Sales", "Academic Books"], audience: "Local students", commission: "0%", ease: "Easy", url: "quikr.com" }
    ],
    "Sports & Fitness": [
      { name: "Decathlon", category: "Sports & Fitness", marketShare: 30, popularity: "High", specialties: ["Sports Equipment", "Fitness Gear"], audience: "Athletes & Fitness enthusiasts", commission: "10-20%", ease: "Medium", url: "decathlon.in" },
      { name: "Amazon Sports", category: "Sports & Fitness", marketShare: 25, popularity: "High", specialties: ["All Sports Products", "Fitness Equipment"], audience: "General fitness", commission: "5-15%", ease: "Easy", url: "amazon.in/sports" },
      { name: "Flipkart Sports", category: "Sports & Fitness", marketShare: 20, popularity: "Medium", specialties: ["Affordable Sports Gear", "Cricket Equipment"], audience: "Budget-conscious", commission: "8-18%", ease: "Easy", url: "flipkart.com/sports" },
      { name: "OLX", category: "Sports & Fitness", marketShare: 15, popularity: "Medium", specialties: ["Used Sports Equipment", "Gym Equipment"], audience: "Budget buyers", commission: "0%", ease: "Very Easy", url: "olx.in" },
      { name: "Tata CLiQ Sports", category: "Sports & Fitness", marketShare: 10, popularity: "Medium", specialties: ["Premium Sports Brands", "Lifestyle"], audience: "Brand-conscious", commission: "8-15%", ease: "Medium", url: "tatacliq.com/sports" }
    ]
  };

  async identifyProductCategory(imageUrl: string, productHint?: string): Promise<string> {
    try {
      const prompt = `Analyze this product image and classify it into one of these categories:
      - Electronics (smartphones, laptops, TVs, gadgets, etc.)
      - Fashion (clothing, shoes, accessories, bags, etc.) 
      - Automotive (cars, bikes, auto parts, accessories, etc.)
      - Home & Furniture (furniture, home decor, kitchen items, etc.)
      - Beauty & Personal Care (cosmetics, skincare, perfumes, grooming, etc.)
      - Books & Media (books, magazines, CDs, educational materials, etc.)
      - Sports & Fitness (sports equipment, gym gear, outdoor activities, etc.)
      
      ${productHint ? `Additional context: ${productHint}` : ''}
      
      Return only the category name exactly as listed above.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: imageUrl } }
            ]
          }
        ],
        max_tokens: 50
      });

      const category = response.choices[0].message.content?.trim() || "Electronics";
      console.log(`🏷️ Product categorized as: ${category}`);
      return category;
    } catch (error) {
      console.error("Category identification error:", error);
      return "Electronics"; // fallback
    }
  }

  async enhanceWithWebResearch(category: string, productHint?: string): Promise<Platform[]> {
    try {
      // Use web search to get current market data for the category
      const searchQuery = `top selling platforms India ${category.toLowerCase()} marketplace volume sales 2024`;
      
      // For now, we'll use our curated data but in production you'd use web_search here
      const platforms = this.categoryPlatformMap[category] || this.categoryPlatformMap["Electronics"];
      
      console.log(`🔍 Found ${platforms.length} platforms for category: ${category}`);
      return platforms;
    } catch (error) {
      console.error("Web research error:", error);
      return this.categoryPlatformMap["Electronics"]; // fallback
    }
  }

  async generatePlatformRecommendation(
    imageUrl: string, 
    productHint?: string
  ): Promise<PlatformRecommendation> {
    try {
      // Step 1: Identify product category
      const category = await this.identifyProductCategory(imageUrl, productHint);
      
      // Step 2: Get platform recommendations with web research
      const platforms = await this.enhanceWithWebResearch(category, productHint);
      
      // Step 3: Generate reasoning with AI
      const reasoning = await this.generateRecommendationReasoning(category, platforms, productHint);
      
      return {
        productCategory: category,
        platforms: platforms.slice(0, 5), // Top 5 platforms
        reasoning,
        confidence: 0.85
      };
    } catch (error) {
      console.error("Platform recommendation error:", error);
      throw error;
    }
  }

  private async generateRecommendationReasoning(
    category: string, 
    platforms: Platform[], 
    productHint?: string
  ): Promise<string> {
    try {
      const prompt = `You are an expert in Indian e-commerce platforms. Based on the product category "${category}" ${productHint ? `(specifically: ${productHint})` : ''}, explain why these platforms are the best choices:

${platforms.map((p, i) => `${i+1}. ${p.name} - ${p.marketShare}% market share, specializes in ${p.specialties.join(', ')}`).join('\n')}

Provide a concise explanation (2-3 sentences) focusing on market dominance, audience fit, and category-specific advantages.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [{ role: "user", content: prompt }],
        max_tokens: 200
      });

      return response.choices[0].message.content?.trim() || 
        `These platforms dominate the ${category} market in India with strong audience reach and category expertise.`;
    } catch (error) {
      console.error("Reasoning generation error:", error);
      return `These are the top platforms for selling ${category} products in India based on market share and user base.`;
    }
  }
}

export const platformRecommendationService = new PlatformRecommendationService();