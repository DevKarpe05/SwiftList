// Stable pricing service that avoids constant recalculation
import { PRICE_MULTIPLIERS } from '@shared/pricing-attributes';

export interface StablePricingInput {
  category: string;
  basePrice: number;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  userAttributes?: Record<string, string | number>;
}

export interface StablePricingResult {
  finalPrice: number;
  priceRange: { min: number; max: number };
  confidence: number;
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
}

export class StablePricingService {
  calculatePrice(input: StablePricingInput): StablePricingResult {
    const userAttrs = input.userAttributes || {};
    let adjustedPrice = input.basePrice;
    const appliedFactors: Array<{ factor: string; impact: number; description: string }> = [];
    
    console.log(`Stable Pricing - Base: ₹${input.basePrice}, Category: ${input.category}`);
    
    // Only apply condition factor - no other aggressive adjustments
    const conditionMultiplier = PRICE_MULTIPLIERS.conditionImpact[input.condition] || 0.85;
    adjustedPrice *= conditionMultiplier;
    
    appliedFactors.push({
      factor: 'condition',
      impact: conditionMultiplier,
      description: `${input.condition} condition`,
    });
    
    // Very light brand adjustment (max 15% premium)
    if (userAttrs.brand) {
      const brandMultiplier = PRICE_MULTIPLIERS.brandPremiums[userAttrs.brand as string] || 1.0;
      const lightBrandMultiplier = Math.min(1.15, Math.max(1.0, brandMultiplier));
      
      if (lightBrandMultiplier > 1.0) {
        adjustedPrice *= lightBrandMultiplier;
        appliedFactors.push({
          factor: 'brand',
          impact: lightBrandMultiplier,
          description: `${userAttrs.brand} brand premium`,
        });
      }
    }
    
    // Minimal age depreciation (max 3% per year, minimum 80% retention)
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      if (!isNaN(year) && year > 1990) { // Sanity check
        const currentYear = new Date().getFullYear();
        const yearsOld = Math.max(0, currentYear - year);
        
        // Very conservative depreciation
        const depreciation = Math.min(0.2, yearsOld * 0.03); // Max 20% total, 3% per year
        const yearMultiplier = Math.max(0.8, 1 - depreciation);
        
        if (yearMultiplier < 1.0) {
          adjustedPrice *= yearMultiplier;
          appliedFactors.push({
            factor: 'age',
            impact: yearMultiplier,
            description: `${yearsOld} years old`,
          });
        }
      }
    }
    
    // Ensure minimum price and round
    const finalPrice = Math.max(500, Math.round(adjustedPrice));
    
    console.log(`Stable Pricing - Final: ₹${finalPrice} (factors: ${appliedFactors.length})`);
    
    return {
      finalPrice,
      priceRange: {
        min: Math.round(finalPrice * 0.9),
        max: Math.round(finalPrice * 1.1),
      },
      confidence: 0.8, // Fixed confidence to avoid fluctuations
      appliedFactors,
    };
  }
}