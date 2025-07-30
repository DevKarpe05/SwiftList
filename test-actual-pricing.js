// Test actual pricing logic step by step
console.log('=== ACTUAL PRICING LOGIC TEST ===');

// Simulate the exact logic from StablePricingService
function testPricing(input) {
  console.log(`\nTesting: Base ₹${input.basePrice}, Condition: ${input.condition}, Category: ${input.category}`);
  console.log(`Attributes:`, input.userAttributes);
  
  let adjustedPrice = input.basePrice;
  const appliedFactors = [];
  
  // 1. Condition multiplier
  const conservativeConditionMultipliers = {
    'new': 1.0,
    'like-new': 0.95,
    'good': 0.9,
    'fair': 0.85,
    'needs-repair': 0.75
  };
  
  const conditionMultiplier = conservativeConditionMultipliers[input.condition] || 0.9;
  adjustedPrice *= conditionMultiplier;
  appliedFactors.push({ factor: 'condition', impact: conditionMultiplier });
  console.log(`After condition (${input.condition}): ₹${Math.round(adjustedPrice)} (${(conditionMultiplier * 100).toFixed(1)}%)`);
  
  // 2. Brand multiplier (simplified - just check if brand exists)
  if (input.userAttributes?.brand) {
    // For testing, assume Apple = 1.1, others = 1.0
    const brandMultiplier = input.userAttributes.brand === 'Apple' ? 1.1 : 1.0;
    const lightBrandMultiplier = Math.min(1.15, Math.max(1.0, brandMultiplier));
    
    if (lightBrandMultiplier > 1.0) {
      adjustedPrice *= lightBrandMultiplier;
      appliedFactors.push({ factor: 'brand', impact: lightBrandMultiplier });
      console.log(`After brand (${input.userAttributes.brand}): ₹${Math.round(adjustedPrice)} (${(lightBrandMultiplier * 100).toFixed(1)}%)`);
    }
  }
  
  // 3. Age depreciation
  if (input.userAttributes?.year) {
    const year = parseInt(input.userAttributes.year);
    const currentYear = 2025;
    const yearsOld = Math.max(0, currentYear - year);
    
    if (yearsOld > 1) {
      const depreciation = Math.min(0.08, (yearsOld - 1) * 0.02);
      const yearMultiplier = Math.max(0.92, 1 - depreciation);
      
      adjustedPrice *= yearMultiplier;
      appliedFactors.push({ factor: 'age', impact: yearMultiplier });
      console.log(`After age (${yearsOld} years): ₹${Math.round(adjustedPrice)} (${(yearMultiplier * 100).toFixed(1)}%)`);
    }
  }
  
  // 4. Final price with minimum
  const finalPrice = Math.max(1000, Math.round(adjustedPrice));
  
  console.log(`Final: ₹${finalPrice}`);
  console.log(`Total reduction: ${((1 - finalPrice/input.basePrice) * 100).toFixed(1)}%`);
  console.log(`Hit minimum floor: ${finalPrice === 1000 ? 'YES' : 'NO'}`);
  
  return { finalPrice, appliedFactors };
}

// Test cases
const testCases = [
  {
    category: 'laptops',
    basePrice: 50000,
    condition: 'good',
    userAttributes: { brand: 'Apple', year: '2022' }
  },
  {
    category: 'electronics',
    basePrice: 5000,  // Low price to test minimum floor
    condition: 'fair',
    userAttributes: { year: '2019' }
  },
  {
    category: 'laptops',
    basePrice: 25000,
    condition: 'good',
    userAttributes: { brand: 'Dell', year: '2021' }
  }
];

testCases.forEach((test, i) => {
  testPricing(test);
});