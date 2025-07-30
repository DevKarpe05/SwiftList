import { getCategoryConfig, PRICE_MULTIPLIERS, type CategoryConfig } from "@shared/pricing-attributes";
import { MarketPricingService } from './marketPricingService';

export interface SmartPricingInput {
  category: string;
  basePrice: number;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  aiConfidence: number;
  userAttributes?: Record<string, string | number>;
  extraInfo?: string;
}

export interface SmartPricingResult {
  finalPrice: number;
  priceRange: { min: number; max: number };
  confidence: number;
  missingCriticalAttributes: string[];
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
  needsUserInput: boolean;
}

export class SmartPricingService {
  private marketPricingService = new MarketPricingService();

  async calculatePrice(input: SmartPricingInput): Promise<SmartPricingResult> {
    const categoryConfig = getCategoryConfig(input.category);
    
    if (!categoryConfig) {
      // Fallback for unknown categories
      return this.basicPricing(input);
    }

    const missingCriticalAttributes = this.findMissingCriticalAttributes(
      categoryConfig,
      input.userAttributes || {}
    );

    const needsUserInput = 
      input.aiConfidence < categoryConfig.confidenceThreshold || 
      missingCriticalAttributes.length > 0;

    if (needsUserInput && missingCriticalAttributes.length > 0) {
      // Return price range with low confidence
      return {
        finalPrice: input.basePrice,
        priceRange: {
          min: Math.round(input.basePrice * 0.7),
          max: Math.round(input.basePrice * 1.3),
        },
        confidence: Math.min(input.aiConfidence, 0.6),
        missingCriticalAttributes,
        appliedFactors: [],
        needsUserInput: true,
      };
    }

    // Try to get market pricing first
    const marketPricing = await this.getMarketBasedPricing(input, categoryConfig);
    if (marketPricing && marketPricing.confidence > 0.5) { // Lower threshold
      return marketPricing;
    }

    // Fallback to stable manual calculation
    return this.calculateStablePrice(input, categoryConfig);
  }

  private findMissingCriticalAttributes(
    config: CategoryConfig,
    userAttributes: Record<string, string | number>
  ): string[] {
    return config.attributes
      .filter(attr => 
        attr.required && 
        attr.priceImpact === 'critical' && 
        !userAttributes[attr.field]
      )
      .map(attr => attr.field);
  }

  private async getMarketBasedPricing(
    input: SmartPricingInput,
    config: CategoryConfig
  ): Promise<SmartPricingResult | null> {
    try {
      const userAttrs = input.userAttributes || {};
      
      // Extract key product details for market search
      const productCategory = config.name;
      const brand = userAttrs.brand as string;
      const model = userAttrs.model as string;
      
      console.log(`Market Pricing - Searching for: ${brand} ${model} in ${productCategory}`);
      
      // Get market analysis
      const marketAnalysis = await this.marketPricingService.getPricingAnalysis(
        productCategory,
        brand,
        model,
        userAttrs
      );
      
      if (marketAnalysis.sampleSize < 3) {
        console.log(`Market Pricing - Insufficient data: ${marketAnalysis.sampleSize} samples`);
        return null; // Not enough market data
      }
      
      // Use median price as it's more resistant to outliers
      let finalPrice = marketAnalysis.medianPrice;
      
      // Apply condition adjustments to market price
      const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition];
      finalPrice *= conditionMultiplier;
      
      // Apply age adjustment if we have year data
      if (userAttrs.year || userAttrs.purchaseYear) {
        const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
        const currentYear = new Date().getFullYear();
        const yearsOld = Math.max(0, currentYear - year);
        
        // Market prices might already reflect age, so apply lighter depreciation
        if (yearsOld > 0) {
          const ageMultiplier = Math.max(0.7, 1 - (yearsOld * 0.05)); // Very conservative 5% per year
          finalPrice *= ageMultiplier;
        }
      }
      
      finalPrice = Math.max(500, Math.round(finalPrice));
      
      console.log(`Market Pricing - Result: ₹${finalPrice} (from ${marketAnalysis.sampleSize} samples)`);
      
      return {
        finalPrice,
        priceRange: {
          min: Math.round(marketAnalysis.priceRange.min * conditionMultiplier),
          max: Math.round(marketAnalysis.priceRange.max * conditionMultiplier),
        },
        confidence: marketAnalysis.confidence,
        missingCriticalAttributes: [],
        appliedFactors: [
          {
            factor: 'market_data',
            impact: 1.0,
            description: `Based on ${marketAnalysis.sampleSize} similar listings`,
          },
          {
            factor: 'condition',
            impact: conditionMultiplier,
            description: `${input.condition} condition adjustment`,
          },
        ],
        needsUserInput: false,
      };
    } catch (error) {
      console.error('Market pricing failed:', error);
      return null;
    }
  }

  private calculateStablePrice(
    input: SmartPricingInput,
    config: CategoryConfig
  ): SmartPricingResult {
    const userAttrs = input.userAttributes || {};
    let adjustedPrice = input.basePrice;
    const appliedFactors: Array<{ factor: string; impact: number; description: string }> = [];
    
    console.log(`Stable Pricing - Starting with base price: ₹${input.basePrice}`);
    
    // Apply brand premium (lighter impact)
    if (userAttrs.brand) {
      const brandMultiplier = PRICE_MULTIPLIERS.brandPremiums[userAttrs.brand as string] || 1.0;
      const limitedBrandMultiplier = Math.min(1.2, brandMultiplier); // Cap brand premium at 20%
      
      adjustedPrice *= limitedBrandMultiplier;
      appliedFactors.push({
        factor: 'brand',
        impact: limitedBrandMultiplier,
        description: `${userAttrs.brand} brand premium`,
      });
    }
    
    // Apply condition factor
    const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition];
    adjustedPrice *= conditionMultiplier;
    appliedFactors.push({
      factor: 'condition',
      impact: conditionMultiplier,
      description: `${input.condition} condition`,
    });
    
    // Conservative age depreciation (if any)
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      const currentYear = new Date().getFullYear();
      const yearsOld = Math.max(0, currentYear - year);
      
      // Very conservative depreciation - maximum 5% per year
      const maxDepreciation = yearsOld * 0.05; // 5% per year
      const yearMultiplier = Math.max(0.7, 1 - maxDepreciation); // Minimum 70% retention
      
      adjustedPrice *= yearMultiplier;
      appliedFactors.push({
        factor: 'age',
        impact: yearMultiplier,
        description: `${yearsOld} years old`,
      });
      
      console.log(`Stable Pricing - Age adjustment: ${yearsOld} years, multiplier: ${yearMultiplier}`);
    }
    
    const finalPrice = Math.max(1000, Math.round(adjustedPrice)); // Higher minimum
    
    console.log(`Stable Pricing - Final: ₹${finalPrice} (from base ₹${input.basePrice})`);
    
    return {
      finalPrice,
      priceRange: {
        min: Math.round(finalPrice * 0.9),
        max: Math.round(finalPrice * 1.1),
      },
      confidence: Math.min(0.85, input.aiConfidence + 0.15),
      missingCriticalAttributes: [],
      appliedFactors,
      needsUserInput: false,
    };
  }

  private calculatePrecisePrice(
    input: SmartPricingInput,
    config: CategoryConfig
  ): SmartPricingResult {
    let adjustedPrice = input.basePrice;
    const appliedFactors: Array<{
      factor: string;
      impact: number;
      description: string;
    }> = [];

    // Ensure minimum base price
    if (adjustedPrice < 1000) {
      adjustedPrice = Math.max(adjustedPrice, 1000); // Minimum ₹1000 for any product
    }

    const userAttrs = input.userAttributes || {};
    const categoryKey = config.name.toLowerCase().includes('car') ? 'cars' :
                       config.name.toLowerCase().includes('smartphone') ? 'smartphones' :
                       config.name.toLowerCase().includes('laptop') ? 'laptops' :
                       config.name.toLowerCase().includes('bike') ? 'bikes' : 'electronics';

    // Apply brand multiplier first (most important for pricing)
    if (userAttrs.brand && PRICE_MULTIPLIERS.brandMultipliers[categoryKey as keyof typeof PRICE_MULTIPLIERS.brandMultipliers]) {
      const brandFactors = PRICE_MULTIPLIERS.brandMultipliers[categoryKey as keyof typeof PRICE_MULTIPLIERS.brandMultipliers];
      const brandMultiplier = (brandFactors as any)[userAttrs.brand as string] || 1.0;
      
      adjustedPrice *= brandMultiplier;
      appliedFactors.push({
        factor: 'brand',
        impact: brandMultiplier,
        description: `${userAttrs.brand} brand premium`,
      });
    }

    // Apply year depreciation (more gradual)
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      const currentYear = new Date().getFullYear();
      const yearsOld = Math.max(0, currentYear - year);
      
      // Use much more conservative depreciation rates
      let yearMultiplier = 1.0;
      if (yearsOld > 0) {
        if (categoryKey === 'cars') {
          yearMultiplier = Math.max(0.6, 1 - (yearsOld * 0.08)); // 8% per year, min 60%
        } else if (categoryKey === 'laptops') {
          yearMultiplier = Math.max(0.5, 1 - (yearsOld * 0.12)); // 12% per year, min 50%
        } else if (categoryKey === 'smartphones') {
          yearMultiplier = Math.max(0.4, 1 - (yearsOld * 0.15)); // 15% per year, min 40%
        } else {
          yearMultiplier = Math.max(0.5, 1 - (yearsOld * 0.10)); // 10% per year, min 50%
        }
      }
      
      console.log(`Pricing Debug - Category: ${categoryKey}, Years Old: ${yearsOld}, Base Price: ${adjustedPrice}, Year Multiplier: ${yearMultiplier}`);
      
      adjustedPrice *= yearMultiplier;
      appliedFactors.push({
        factor: 'age',
        impact: yearMultiplier,
        description: `${yearsOld} years old`,
      });
    }

    // Apply mileage factor (for vehicles)
    if (userAttrs.mileage && PRICE_MULTIPLIERS.mileageImpact[categoryKey as keyof typeof PRICE_MULTIPLIERS.mileageImpact]) {
      const mileageFactors = PRICE_MULTIPLIERS.mileageImpact[categoryKey as keyof typeof PRICE_MULTIPLIERS.mileageImpact];
      const mileageMultiplier = (mileageFactors as any)[userAttrs.mileage as string] || 1.0;
      
      adjustedPrice *= mileageMultiplier;
      appliedFactors.push({
        factor: 'mileage',
        impact: mileageMultiplier,
        description: `${userAttrs.mileage} usage`,
      });
    }

    // Apply RAM/Storage multipliers for tech products
    if (categoryKey === 'laptops' || categoryKey === 'smartphones') {
      if (userAttrs.ram) {
        const ramValue = parseInt(userAttrs.ram as string);
        let ramMultiplier = 1.0;
        
        if (categoryKey === 'laptops') {
          if (ramValue >= 32) ramMultiplier = 1.3;
          else if (ramValue >= 16) ramMultiplier = 1.15;
          else if (ramValue >= 8) ramMultiplier = 1.0;
          else ramMultiplier = 0.8;
        } else {
          if (ramValue >= 12) ramMultiplier = 1.2;
          else if (ramValue >= 8) ramMultiplier = 1.1;
          else if (ramValue >= 6) ramMultiplier = 1.0;
          else ramMultiplier = 0.85;
        }
        
        adjustedPrice *= ramMultiplier;
        appliedFactors.push({
          factor: 'ram',
          impact: ramMultiplier,
          description: `${userAttrs.ram} RAM`,
        });
      }

      if (userAttrs.storage) {
        const storageStr = userAttrs.storage as string;
        let storageMultiplier = 1.0;
        
        if (storageStr.includes('SSD')) {
          storageMultiplier = 1.1; // SSD premium
        }
        
        const storageValue = parseInt(storageStr);
        if (storageValue >= 1000) storageMultiplier *= 1.2; // 1TB+
        else if (storageValue >= 512) storageMultiplier *= 1.1; // 512GB
        else if (storageValue >= 256) storageMultiplier *= 1.0; // 256GB
        else storageMultiplier *= 0.9; // Below 256GB
        
        adjustedPrice *= storageMultiplier;
        appliedFactors.push({
          factor: 'storage',
          impact: storageMultiplier,
          description: `${userAttrs.storage} storage`,
        });
      }
    }

    // Apply condition factor last
    const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition];
    adjustedPrice *= conditionMultiplier;
    appliedFactors.push({
      factor: 'condition',
      impact: conditionMultiplier,
      description: `${input.condition} condition`,
    });

    // Apply extra info sentiment analysis
    if (input.extraInfo) {
      const sentimentImpact = this.analyzeExtraInfoSentiment(input.extraInfo);
      adjustedPrice *= sentimentImpact.multiplier;
      
      if (sentimentImpact.multiplier !== 1.0) {
        appliedFactors.push({
          factor: 'condition_notes',
          impact: sentimentImpact.multiplier,
          description: sentimentImpact.reason,
        });
      }
    }

    const finalPrice = Math.max(500, Math.round(adjustedPrice)); // Absolute minimum ₹500
    
    console.log(`Pricing Debug - Final calculation: Base ${input.basePrice} -> Adjusted ${adjustedPrice} -> Final ${finalPrice}`);
    console.log(`Applied factors:`, appliedFactors);

    return {
      finalPrice,
      priceRange: {
        min: Math.round(finalPrice * 0.85),
        max: Math.round(finalPrice * 1.15),
      },
      confidence: Math.min(0.95, input.aiConfidence + 0.25),
      missingCriticalAttributes: [],
      appliedFactors,
      needsUserInput: false,
    };
  }

  private analyzeExtraInfoSentiment(extraInfo: string): { multiplier: number; reason: string } {
    const lowerText = extraInfo.toLowerCase();
    
    // Negative indicators
    const negativeKeywords = [
      'scratch', 'dent', 'damage', 'broken', 'crack', 'issue', 'problem',
      'repair', 'defect', 'fault', 'worn', 'accident', 'collision'
    ];
    
    // Positive indicators
    const positiveKeywords = [
      'excellent', 'mint', 'pristine', 'perfect', 'new', 'unused',
      'original', 'warranty', 'service', 'maintained', 'clean'
    ];

    let negativeCount = 0;
    let positiveCount = 0;

    negativeKeywords.forEach(keyword => {
      if (lowerText.includes(keyword)) negativeCount++;
    });

    positiveKeywords.forEach(keyword => {
      if (lowerText.includes(keyword)) positiveCount++;
    });

    if (negativeCount > positiveCount) {
      const impact = Math.max(0.8, 1 - (negativeCount * 0.05));
      return {
        multiplier: impact,
        reason: 'condition issues mentioned',
      };
    } else if (positiveCount > negativeCount) {
      const impact = Math.min(1.1, 1 + (positiveCount * 0.02));
      return {
        multiplier: impact,
        reason: 'excellent condition noted',
      };
    }

    return { multiplier: 1.0, reason: 'neutral condition info' };
  }

  private basicPricing(input: SmartPricingInput): SmartPricingResult {
    const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition];
    const adjustedPrice = Math.round(input.basePrice * conditionMultiplier);

    return {
      finalPrice: adjustedPrice,
      priceRange: {
        min: Math.round(adjustedPrice * 0.8),
        max: Math.round(adjustedPrice * 1.2),
      },
      confidence: input.aiConfidence,
      missingCriticalAttributes: [],
      appliedFactors: [
        {
          factor: 'condition',
          impact: conditionMultiplier,
          description: `${input.condition} condition`,
        },
      ],
      needsUserInput: false,
    };
  }
}

export const smartPricingService = new SmartPricingService();