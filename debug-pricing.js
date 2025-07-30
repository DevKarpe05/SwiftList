// Debug the pricing calculation directly
import { HybridPricingService } from './server/services/stablePricing.js';

console.log('🔍 DEBUGGING PRICING CALCULATION...\n');

async function debugPricing() {
  try {
    const pricingService = new HybridPricingService();
    
    console.log('Testing guitar pricing with base price ₹25,000...');
    
    const input = {
      category: 'music',
      basePrice: 25000,
      condition: 'good',
      userAttributes: { brand: 'Yamaha', year: '2020' }
    };
    
    console.log('Input:', JSON.stringify(input, null, 2));
    
    const result = await pricingService.calculatePrice(input);
    
    console.log('\n=== RESULT ===');
    console.log('Quick Price:', result.quickPrice);
    console.log('Median Price:', result.medianPrice);
    console.log('Max Price:', result.maxPrice);
    console.log('Confidence:', result.confidence);
    console.log('Market Comps:', result.marketComps?.length || 0);
    console.log('Applied Factors:', result.appliedFactors?.length || 0);
    
    if (result.quickPrice === 3 || result.medianPrice === 3) {
      console.log('\n❌ BUG FOUND: Price is showing ₹3!');
      console.log('This suggests a calculation error in the pricing service.');
    } else {
      console.log('\n✅ Pricing looks normal');
    }
    
  } catch (error) {
    console.error('❌ Error during pricing calculation:', error);
  }
}

debugPricing();