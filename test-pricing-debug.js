// Quick test to debug pricing calculation
const testPricing = {
  category: 'laptops',
  basePrice: 80000,
  condition: 'good',
  aiConfidence: 0.8,
  userAttributes: {
    brand: 'Apple',
    purchaseYear: '2022', // 3 years old
    ram: '16GB',
    storage: '512GB SSD'
  }
};

// Expected calculation:
// Base: 80000
// Brand multiplier (Apple): 80000 * 1.4 = 112000
// Age (3 years, 12% per year): 112000 * (1 - 3*0.12) = 112000 * 0.64 = 71680
// RAM (16GB): 71680 * 1.15 = 82432
// Storage (512GB SSD): 82432 * 1.1 * 1.1 = 99710.32
// Condition (good): 99710.32 * 0.85 = 84753.77

console.log('Expected final price should be around ₹84,754');
console.log('If it\'s showing ₹1, there\'s a bug in the calculation logic');