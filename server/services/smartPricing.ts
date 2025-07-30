import { getCategoryConfig, PRICE_MULTIPLIERS, type CategoryConfig } from "@shared/pricing-attributes";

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
  calculatePrice(input: SmartPricingInput): SmartPricingResult {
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

    // Calculate precise price with all factors
    return this.calculatePrecisePrice(input, categoryConfig);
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

    // Apply condition factor
    const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition];
    adjustedPrice *= conditionMultiplier;
    appliedFactors.push({
      factor: 'condition',
      impact: conditionMultiplier,
      description: `${input.condition} condition`,
    });

    const userAttrs = input.userAttributes || {};
    const categoryKey = config.name.toLowerCase().includes('car') ? 'cars' :
                       config.name.toLowerCase().includes('smartphone') ? 'smartphones' :
                       config.name.toLowerCase().includes('laptop') ? 'laptops' :
                       config.name.toLowerCase().includes('bike') ? 'bikes' : 'electronics';

    // Apply year depreciation
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      const currentYear = new Date().getFullYear();
      const yearsOld = Math.max(0, currentYear - year);
      
      const depreciationRate = PRICE_MULTIPLIERS.yearDepreciation[categoryKey as keyof typeof PRICE_MULTIPLIERS.yearDepreciation] || 0.15;
      const yearMultiplier = Math.max(0.3, 1 - (yearsOld * depreciationRate));
      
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
        description: `${userAttrs.mileage} mileage`,
      });
    }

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

    const finalPrice = Math.round(adjustedPrice);

    return {
      finalPrice,
      priceRange: {
        min: Math.round(finalPrice * 0.9),
        max: Math.round(finalPrice * 1.1),
      },
      confidence: Math.min(0.95, input.aiConfidence + 0.2),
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