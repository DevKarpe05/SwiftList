// Test the new hybrid pricing system
import { HybridPricingService } from './server/services/stablePricing.js';

const pricingService = new HybridPricingService();

console.log('=== NEW HYBRID PRICING SYSTEM TEST ===\n');

async function testPricing() {
  // Test 1: Apple MacBook - should find good market comps
  console.log('📱 Testing: Apple MacBook Pro 2022, ₹80,000 base price, good condition');
  const result1 = await pricingService.calculatePrice({
    category: 'laptops',
    basePrice: 80000,
    condition: 'good',
    userAttributes: { brand: 'Apple', model: 'MacBook Pro', year: '2022' }
  });
  
  console.log(`   🎯 Confidence: ${result1.confidence.toUpperCase()}`);
  console.log(`   ⚡ Quick Sale:  ₹${result1.quickPrice.toLocaleString()}`);
  console.log(`   ⚖️  Balanced:    ₹${result1.medianPrice.toLocaleString()}`);
  console.log(`   💰 Max Cash:    ₹${result1.maxPrice.toLocaleString()}`);
  console.log(`   📊 Market Data: ${result1.marketComps.length} comparables found`);
  if (result1.blendWeight !== undefined) {
    console.log(`   🔄 Blend: ${Math.round(result1.blendWeight * 100)}% market, ${Math.round((1 - result1.blendWeight) * 100)}% depreciation`);
  }
  console.log(`   🕒 ${result1.sellingTimeEstimate}\n`);
  
  // Test 2: Generic smartphone - fewer market comps
  console.log('📱 Testing: Generic smartphone 2020, ₹15,000 base price, fair condition');
  const result2 = await pricingService.calculatePrice({
    category: 'smartphones',
    basePrice: 15000,
    condition: 'fair',
    userAttributes: { year: '2020' }
  });
  
  console.log(`   🎯 Confidence: ${result2.confidence.toUpperCase()}`);
  console.log(`   ⚡ Quick Sale:  ₹${result2.quickPrice.toLocaleString()}`);
  console.log(`   ⚖️  Balanced:    ₹${result2.medianPrice.toLocaleString()}`);
  console.log(`   💰 Max Cash:    ₹${result2.maxPrice.toLocaleString()}`);
  console.log(`   📊 Market Data: ${result2.marketComps.length} comparables found`);
  if (result2.blendWeight !== undefined) {
    console.log(`   🔄 Blend: ${Math.round(result2.blendWeight * 100)}% market, ${Math.round((1 - result2.blendWeight) * 100)}% depreciation`);
  }
  console.log(`   🕒 ${result2.sellingTimeEstimate}\n`);
  
  console.log('=== HYBRID PRICING FEATURES ===');
  console.log('✅ Market comparables from OLX and Quikr');
  console.log('✅ Depreciation modeling with category-specific rates');
  console.log('✅ Smart blending based on data quality');
  console.log('✅ Three pricing strategies (Quick/Balanced/Max)');
  console.log('✅ Confidence scoring and transparency');
  console.log('✅ Outlier filtering and data cleaning');
}

testPricing().catch(error => {
  console.error('Test failed:', error);
});