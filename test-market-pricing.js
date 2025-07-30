// Test the market pricing service
const testMarketSearch = {
  category: 'laptops',
  brand: 'Apple',
  model: 'MacBook Pro',
  specifications: {
    ram: '16GB',
    storage: '512GB SSD',
    purchaseYear: '2022'
  }
};

console.log('Testing market pricing with:', testMarketSearch);
console.log('Expected: Real prices from OLX/Quikr, not manual calculations');
console.log('Median pricing should be more accurate than AI guessing!');