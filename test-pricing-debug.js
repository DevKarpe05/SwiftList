// Debug pricing calculations
const testInputs = [
  {
    basePrice: 50000,
    condition: 'good',
    userAttributes: { brand: 'Apple', year: '2022' }
  },
  {
    basePrice: 30000,
    condition: 'good', 
    userAttributes: { brand: 'Dell', year: '2021' }
  },
  {
    basePrice: 15000,
    condition: 'fair',
    userAttributes: { year: '2020' }
  }
];

console.log('=== PRICING DEBUG TEST ===');
testInputs.forEach((input, i) => {
  console.log(`\nTest ${i + 1}:`);
  console.log(`Base: ₹${input.basePrice}, Condition: ${input.condition}`);
  console.log(`Attributes:`, input.userAttributes);
  
  // Simulate the calculation
  let adjusted = input.basePrice;
  
  // Conservative condition factor
  const conditionMultipliers = {
    'new': 1.0,
    'like-new': 0.95, 
    'good': 0.9,  // Much less aggressive
    'fair': 0.85, // Much less aggressive
    'needs-repair': 0.75
  };
  adjusted *= conditionMultipliers[input.condition] || 0.85;
  console.log(`After condition (${input.condition}): ₹${Math.round(adjusted)}`);
  
  // Age factor
  if (input.userAttributes.year) {
    const year = parseInt(input.userAttributes.year);
    const yearsOld = 2025 - year;
    if (yearsOld > 1) {
      const depreciation = Math.min(0.08, (yearsOld - 1) * 0.02);
      const yearMultiplier = Math.max(0.92, 1 - depreciation);
      adjusted *= yearMultiplier;
      console.log(`After age (${yearsOld} years): ₹${Math.round(adjusted)}`);
    }
  }
  
  const final = Math.max(1000, Math.round(adjusted));
  console.log(`Final price: ₹${final}`);
  console.log(`Reduction: ${((1 - final/input.basePrice) * 100).toFixed(1)}%`);
});