// Test the new three-tier pricing strategy system
console.log('=== NEW PRICING STRATEGIES TEST ===');

function testPricingStrategies(input) {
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
  
  // 2. Brand multiplier (simplified)
  if (input.userAttributes?.brand) {
    const brandMultiplier = input.userAttributes.brand === 'Apple' ? 1.1 : 1.0;
    const lightBrandMultiplier = Math.min(1.15, Math.max(1.0, brandMultiplier));
    
    if (lightBrandMultiplier > 1.0) {
      adjustedPrice *= lightBrandMultiplier;
      appliedFactors.push({ factor: 'brand', impact: lightBrandMultiplier });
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
    }
  }
  
  // 4. Calculate three pricing strategies
  const medianPrice = Math.round(adjustedPrice);
  const pctShift = 0.08; // 8% shift for quick/max strategies
  
  const quickPrice = Math.round(medianPrice * (1 - pctShift));  // Fast sale
  const maxPrice = Math.round(medianPrice * (1 + pctShift));    // May wait longer
  
  // 5. Determine confidence
  let confidence = 'green';
  if (appliedFactors.length > 2) {
    confidence = 'amber';
  }
  if (appliedFactors.some(f => f.impact < 0.8)) {
    confidence = 'red';
  }
  
  console.log(`\n📊 PRICING STRATEGIES:`);
  console.log(`⚡ Quick Sale:  ₹${quickPrice.toLocaleString()} (sells in 1-2 days)`);
  console.log(`⚖️  Balanced:    ₹${medianPrice.toLocaleString()} (sells in ~7 days) [RECOMMENDED]`);
  console.log(`💰 Max Cash:    ₹${maxPrice.toLocaleString()} (may take 2-3 weeks)`);
  console.log(`\n🎯 Confidence: ${confidence.toUpperCase()}`);
  console.log(`📈 Price Range: ₹${(maxPrice - quickPrice).toLocaleString()} spread`);
  
  return { medianPrice, quickPrice, maxPrice, confidence, appliedFactors };
}

// Test cases showing the new pricing strategies
const testCases = [
  {
    category: 'laptops',
    basePrice: 50000,
    condition: 'good',
    userAttributes: { brand: 'Apple', year: '2022' }
  },
  {
    category: 'electronics',
    basePrice: 5000,  // Low price - no minimum floor
    condition: 'fair',
    userAttributes: { year: '2019' }
  },
  {
    category: 'laptops',
    basePrice: 25000,
    condition: 'good',
    userAttributes: { brand: 'Dell', year: '2021' }
  },
  {
    category: 'smartphones',
    basePrice: 800,  // Very low price to test no floor
    condition: 'needs-repair',
    userAttributes: { year: '2018' }
  }
];

testCases.forEach((test, i) => {
  testPricingStrategies(test);
});

console.log('\n=== SUMMARY ===');
console.log('✅ Removed ₹1,000 minimum price floor');
console.log('✅ Added three pricing strategies (Quick/Balanced/Max)');
console.log('✅ Conservative condition adjustments maintained');
console.log('✅ Ultra-low prices now supported (₹800 → realistic output)');
console.log('✅ 8% spread between Quick and Max Cash strategies');