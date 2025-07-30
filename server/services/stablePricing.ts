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
    
    console.log(`Stable Pricing - Base: ₹${input.basePrice}, Category: ${input.category}`);
    
    // Apply very conservative condition factor 
    const conservativeConditionMultipliers = {
      'new': 1.0,
      'like-new': 0.95,
      'good': 0.9,  // Only 10% reduction for "good" instead of 15%
      'fair': 0.85, // Only 15% reduction for "fair" instead of 30%
      'needs-repair': 0.75 // 25% reduction for needs repair instead of 50%
    };
    
    const conditionMultiplier = conservativeConditionMultipliers[input.condition] || 0.9;
    
    adjustedPrice *= conditionMultiplier;
    
    appliedFactors.push({
      factor: 'condition',
      impact: conditionMultiplier,
      description: `${input.condition} condition`,
    });
    
    // Very light brand adjustment (max 15% premium)
    if (userAttrs.brand && input.category) {
      // Get category-specific brand multipliers
      const categoryBrands = PRICE_MULTIPLIERS.brandMultipliers[input.category as keyof typeof PRICE_MULTIPLIERS.brandMultipliers];
      const brandMultiplier = categoryBrands?.[userAttrs.brand as string] || 1.0;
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
    
    // Ultra-conservative age depreciation (max 2% per year, minimum 90% retention)
    if (userAttrs.year || userAttrs.purchaseYear) {
      const year = parseInt(userAttrs.year as string || userAttrs.purchaseYear as string);
      if (!isNaN(year) && year > 1990 && year <= new Date().getFullYear()) { // Sanity check
        const currentYear = new Date().getFullYear();
        const yearsOld = Math.max(0, currentYear - year);
        
        // Ultra-conservative depreciation - only for items older than 1 year
        if (yearsOld > 1) {
          const depreciation = Math.min(0.08, (yearsOld - 1) * 0.02); // Max 8% total, 2% per year after first year
          const yearMultiplier = Math.max(0.92, 1 - depreciation); // Minimum 92% retention
          
          adjustedPrice *= yearMultiplier;
          appliedFactors.push({
            factor: 'age',
            impact: yearMultiplier,
            description: `${yearsOld} years old`,
          });
          
          console.log(`Age depreciation: ${yearsOld} years -> ${(depreciation * 100).toFixed(1)}% reduction`);
        }
      }
    }
    
    // Round the final price - no minimum floor for lower ticket items
    const finalPrice = Math.round(adjustedPrice);
    
    // Calculate three pricing strategies
    const medianPrice = finalPrice;
    const pctShift = 0.08; // 8% shift for quick/max strategies
    
    const quickPrice = Math.round(medianPrice * (1 - pctShift));  // Fast sale
    const maxPrice = Math.round(medianPrice * (1 + pctShift));    // May wait longer
    
    // Determine confidence based on applied factors
    let confidence: 'green' | 'amber' | 'red' = 'green';
    if (appliedFactors.length > 2) {
      confidence = 'amber';
    }
    if (appliedFactors.some(f => f.impact < 0.8)) {
      confidence = 'red';
    }
    
    console.log(`Stable Pricing - Base: ₹${input.basePrice} -> Median: ₹${medianPrice}`);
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