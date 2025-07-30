// Stable pricing service that avoids constant recalculation
import { PRICE_MULTIPLIERS } from '@shared/pricing-attributes';

export interface StablePricingInput {
  category: string;
  basePrice: number;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  userAttributes?: Record<string, string | number>;
}

export interface StablePricingResult {
  medianPrice: number;      // renamed from finalPrice
  quickPrice: number;       // ≈ -8% vs median - sells in 1-2 days
  maxPrice: number;         // ≈ +8% vs median - may take 2-3 weeks
  confidence: 'green' | 'amber' | 'red';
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
    
    console.log(`Reasonable Pricing - Base: ₹${input.basePrice}, Category: ${input.category}`);
    
    // Much more reasonable condition adjustments
    const conditionMultipliers = {
      'new': 1.0,
      'like-new': 0.98,      // 2% off
      'good': 0.97,          // 3% off - most items are "good"
      'fair': 0.93,          // 7% off 
      'needs-repair': 0.85   // 15% off for repair needed
    };
    
    const conditionMultiplier = conditionMultipliers[input.condition] || 0.97;
    adjustedPrice *= conditionMultiplier;
    
    if (conditionMultiplier < 1.0) {
      appliedFactors.push({
        factor: 'condition',
        impact: conditionMultiplier,
        description: `${input.condition} condition`,
      });
    }
    
    // Small brand premium only for premium brands
    if (userAttrs.brand && input.category) {
      const categoryBrands = PRICE_MULTIPLIERS.brandMultipliers[input.category as keyof typeof PRICE_MULTIPLIERS.brandMultipliers];
      const brandMultiplier = categoryBrands?.[userAttrs.brand as string] || 1.0;
      const lightBrandMultiplier = Math.min(1.10, Math.max(1.0, brandMultiplier)); // Max 10% premium
      
      if (lightBrandMultiplier > 1.0) {
        adjustedPrice *= lightBrandMultiplier;
        appliedFactors.push({
          factor: 'brand',
          impact: lightBrandMultiplier,
          description: `${userAttrs.brand} brand premium`,
        });
      }
    }
    
    // Very minimal age depreciation - only for items older than 3 years
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      if (!isNaN(year) && year > 1990 && year <= new Date().getFullYear()) {
        const currentYear = new Date().getFullYear();
        const yearsOld = Math.max(0, currentYear - year);
        
        // Only depreciate items older than 3 years, and very lightly
        if (yearsOld > 3) {
          const depreciationRate = 0.01; // 1% per year
          const totalDepreciation = Math.min(0.04, (yearsOld - 3) * depreciationRate); // Max 4% total
          const ageMultiplier = Math.max(0.96, 1 - totalDepreciation); // Minimum 96% retention
          
          adjustedPrice *= ageMultiplier;
          appliedFactors.push({
            factor: 'age',
            impact: ageMultiplier,
            description: `${yearsOld} years old`,
          });
        }
      }
    }
    
    // Round and ensure we don't go below 90% of original price unless severely damaged
    const finalPrice = Math.max(
      Math.round(adjustedPrice),
      input.condition === 'needs-repair' ? Math.round(input.basePrice * 0.8) : Math.round(input.basePrice * 0.90)
    );
    
    // Calculate three pricing strategies
    const medianPrice = finalPrice;
    const pctShift = 0.08; // 8% shift for quick/max strategies
    
    const quickPrice = Math.round(medianPrice * (1 - pctShift));  // Fast sale
    const maxPrice = Math.round(medianPrice * (1 + pctShift));    // Patient sale
    
    // Simple confidence based on number of adjustments
    let confidence: 'green' | 'amber' | 'red' = 'green';
    if (appliedFactors.length >= 2) {
      confidence = 'amber';
    }
    if (appliedFactors.length >= 3 || appliedFactors.some(f => f.impact < 0.9)) {
      confidence = 'red';
    }
    
    console.log(`Reasonable Pricing - Base: ₹${input.basePrice} -> Median: ₹${medianPrice} (${Math.round(medianPrice/input.basePrice*100)}% retained)`);
    console.log(`Strategy Prices - Quick: ₹${quickPrice}, Balanced: ₹${medianPrice}, Max: ₹${maxPrice}`);
    console.log(`Applied factors:`, appliedFactors.map(f => `${f.factor}: ${(f.impact * 100).toFixed(1)}%`));
    
    return {
      medianPrice,
      quickPrice,
      maxPrice,
      confidence,
      appliedFactors,
    };
  }
}