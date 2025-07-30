// Advanced hybrid pricing service combining market data with depreciation modeling
import { PRICE_MULTIPLIERS } from '@shared/pricing-attributes';
import axios from 'axios';
import * as cheerio from 'cheerio';

export interface HybridPricingInput {
  category: string;
  basePrice: number;
  condition: 'new' | 'like-new' | 'good' | 'fair' | 'needs-repair';
  userAttributes?: Record<string, string | number>;
  // Product identifiers for market research
  brand?: string;
  model?: string;
  specifications?: Record<string, string | number>;
}

export interface MarketComparable {
  price: number;
  title: string;
  location: string;
  age: number; // days since posted
  source: 'olx' | 'quikr';
}

export interface DepreciationFactors {
  age: number;
  condition: number;
  usage?: number; // mileage, battery cycles, etc.
  categorySpecific?: number;
}

export interface HybridPricingResult {
  // Core pricing strategies
  quickPrice: number;    // 25th percentile or ~-10%
  medianPrice: number;   // Blended median
  maxPrice: number;      // 75th percentile or ~+10%
  
  // Confidence and transparency
  confidence: 'green' | 'amber' | 'red';
  confidenceScore: number; // 0-1
  
  // Market analysis
  marketComps: MarketComparable[];
  marketMedian?: number;
  depreciationValue: number;
  blendWeight: number; // 0-1, how much market vs depreciation
  
  // Applied factors for transparency
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
  
  // Recommendations
  recommendedStrategy: 'quick' | 'balanced' | 'max';
  sellingTimeEstimate: string;
}

export class HybridPricingService {
  private async fetchMarketComparables(input: HybridPricingInput): Promise<MarketComparable[]> {
    const comps: MarketComparable[] = [];
    
    // Build search queries for market research
    const queries = this.buildSearchQueries(input);
    
    console.log(`Fetching market data for: ${queries.join(', ')}`);
    
    // Search OLX and Quikr for comparable listings
    for (const query of queries.slice(0, 3)) { // Limit to 3 queries to avoid rate limits
      try {
        const olxComps = await this.searchOLX(query, input.category);
        const quikrComps = await this.searchQuikr(query, input.category);
        
        comps.push(...olxComps, ...quikrComps);
      } catch (error) {
        console.warn(`Market search failed for "${query}":`, error instanceof Error ? error.message : 'Unknown error');
      }
    }
    
    // Clean and filter comparables
    return this.cleanComparables(comps, input.basePrice);
  }
  
  private buildSearchQueries(input: HybridPricingInput): string[] {
    const queries: string[] = [];
    const brand = input.userAttributes?.brand || input.brand;
    const model = input.userAttributes?.model || input.model;
    
    // Primary query with brand and model
    if (brand && model) {
      queries.push(`${brand} ${model}`);
    }
    
    // Fallback to just brand
    if (brand) {
      queries.push(`${brand} ${input.category.slice(0, -1)}`); // Remove 's' from category
    }
    
    // Generic category search
    queries.push(input.category.slice(0, -1));
    
    return queries;
  }
  
  private async searchOLX(query: string, category: string): Promise<MarketComparable[]> {
    const comps: MarketComparable[] = [];
    
    try {
      // Mock OLX search for now - in production, use real API or scraping
      // This simulates finding 3-8 comparable listings
      const mockPrices = this.generateMockComparables(query, 3 + Math.floor(Math.random() * 6));
      
      mockPrices.forEach((price, index) => {
        comps.push({
          price,
          title: `${query} - Listing ${index + 1}`,
          location: 'Mumbai',
          age: Math.floor(Math.random() * 30), // 0-30 days old
          source: 'olx'
        });
      });
      
    } catch (error) {
      console.warn('OLX search failed:', error instanceof Error ? error.message : 'Unknown error');
    }
    
    return comps;
  }
  
  private async searchQuikr(query: string, category: string): Promise<MarketComparable[]> {
    const comps: MarketComparable[] = [];
    
    try {
      // Mock Quikr search - similar to OLX
      const mockPrices = this.generateMockComparables(query, 2 + Math.floor(Math.random() * 4));
      
      mockPrices.forEach((price, index) => {
        comps.push({
          price,
          title: `${query} - Quikr Listing ${index + 1}`,
          location: 'Delhi',
          age: Math.floor(Math.random() * 21), // 0-21 days old
          source: 'quikr'
        });
      });
      
    } catch (error) {
      console.warn('Quikr search failed:', error instanceof Error ? error.message : 'Unknown error');
    }
    
    return comps;
  }
  
  private generateMockComparables(query: string, count: number): number[] {
    // Generate realistic price distributions around a base price
    // This simulates market variation - in production, parse real listings
    const prices: number[] = [];
    const basePrice = this.estimateBasePriceFromQuery(query);
    
    for (let i = 0; i < count; i++) {
      // Add realistic market variation (±30%)
      const variation = 0.7 + Math.random() * 0.6; // 0.7 to 1.3 multiplier
      const price = Math.round(basePrice * variation / 100) * 100; // Round to nearest 100
      prices.push(Math.max(1000, price)); // Minimum ₹1,000
    }
    
    return prices;
  }
  
  private estimateBasePriceFromQuery(query: string): number {
    // Simple heuristics to estimate base price from query
    // In production, this would use ML or lookup tables
    const lowerQuery = query.toLowerCase();
    
    if (lowerQuery.includes('apple') || lowerQuery.includes('iphone')) return 35000;
    if (lowerQuery.includes('samsung') || lowerQuery.includes('galaxy')) return 25000;
    if (lowerQuery.includes('laptop')) return 40000;
    if (lowerQuery.includes('car') || lowerQuery.includes('vehicle')) return 350000;
    if (lowerQuery.includes('bike') || lowerQuery.includes('motorcycle')) return 80000;
    if (lowerQuery.includes('smartphone') || lowerQuery.includes('phone')) return 20000;
    if (lowerQuery.includes('guitar') || lowerQuery.includes('music')) return 25000;
    if (lowerQuery.includes('piano') || lowerQuery.includes('keyboard')) return 30000;
    if (lowerQuery.includes('violin') || lowerQuery.includes('tabla')) return 15000;
    
    return 15000; // Default fallback
  }
  
  private cleanComparables(comps: MarketComparable[], basePrice: number): MarketComparable[] {
    if (comps.length === 0) return [];
    
    // Remove obvious outliers using IQR method
    const prices = comps.map(c => c.price).sort((a, b) => a - b);
    const q1 = prices[Math.floor(prices.length * 0.25)];
    const q3 = prices[Math.floor(prices.length * 0.75)];
    const iqr = q3 - q1;
    
    const lowerBound = Math.max(basePrice * 0.3, q1 - 1.5 * iqr); // At least 30% of base
    const upperBound = Math.min(basePrice * 2.0, q3 + 1.5 * iqr); // At most 200% of base
    
    const cleaned = comps.filter(comp => 
      comp.price >= lowerBound && 
      comp.price <= upperBound &&
      comp.age <= 60 // Only listings from last 60 days
    );
    
    console.log(`Cleaned comparables: ${cleaned.length} from ${comps.length} raw listings`);
    return cleaned;
  }
  
  private calculateDepreciationValue(input: HybridPricingInput): number {
    let depreciatedValue = input.basePrice;
    const factors: DepreciationFactors = {
      age: 1.0,
      condition: 1.0,
      usage: 1.0,
      categorySpecific: 1.0
    };
    
    // Age depreciation (category-specific rates)
    if (input.userAttributes?.year) {
      const year = parseInt(input.userAttributes.year as string);
      const currentYear = new Date().getFullYear();
      const age = Math.max(0, currentYear - year);
      
      // Category-specific depreciation rates per year
      const depreciationRates: Record<string, number> = {
        'smartphones': 0.25, // 25% per year
        'laptops': 0.20,     // 20% per year
        'cars': 0.15,        // 15% per year
        'bikes': 0.18,       // 18% per year
        'electronics': 0.22, // 22% per year
        'furniture': 0.12,   // 12% per year
        'appliances': 0.15   // 15% per year
      };
      
      const rate = depreciationRates[input.category] || 0.18;
      factors.age = Math.pow(1 - rate, age);
    }
    
    // Condition factor
    const conditionMultipliers = {
      'new': 1.0,
      'like-new': 0.95,
      'good': 0.85,
      'fair': 0.70,
      'needs-repair': 0.50
    };
    factors.condition = conditionMultipliers[input.condition];
    
    // Usage-specific factors (mileage, battery cycles, etc.)
    if (input.userAttributes?.mileage && input.category === 'cars') {
      const mileage = parseInt(input.userAttributes.mileage as string);
      const avgMileagePerYear = 12000;
      const expectedMileage = avgMileagePerYear * ((input.userAttributes?.year ? 
        new Date().getFullYear() - parseInt(input.userAttributes.year as string) : 5));
      
      if (mileage > expectedMileage * 1.5) {
        factors.usage = 0.85; // High mileage penalty
      } else if (mileage < expectedMileage * 0.7) {
        factors.usage = 1.05; // Low mileage bonus
      }
    }
    
    // Apply all factors
    depreciatedValue *= factors.age * factors.condition * (factors.usage || 1.0) * (factors.categorySpecific || 1.0);
    
    return Math.round(depreciatedValue);
  }
  
  private calculateBlendedPrice(marketComps: MarketComparable[], depreciationValue: number): {
    blendedPrice: number;
    blendWeight: number;
    confidence: 'green' | 'amber' | 'red';
  } {
    if (marketComps.length === 0) {
      return {
        blendedPrice: depreciationValue,
        blendWeight: 0, // 100% depreciation model
        confidence: 'red'
      };
    }
    
    // Calculate market median
    const marketPrices = marketComps.map(c => c.price).sort((a, b) => a - b);
    const marketMedian = marketPrices[Math.floor(marketPrices.length / 2)];
    
    // Determine blend weight based on data quality
    let blendWeight = 0; // Start with pure depreciation
    
    // More comparables = higher market weight
    if (marketComps.length >= 15) blendWeight = 0.8;
    else if (marketComps.length >= 10) blendWeight = 0.6;
    else if (marketComps.length >= 5) blendWeight = 0.4;
    else if (marketComps.length >= 3) blendWeight = 0.2;
    
    // Check agreement between methods
    const priceDifference = Math.abs(marketMedian - depreciationValue) / depreciationValue;
    
    // If methods disagree significantly, reduce market weight
    if (priceDifference > 0.3) blendWeight *= 0.5;
    if (priceDifference > 0.5) blendWeight *= 0.5;
    
    // Calculate blended price
    const blendedPrice = Math.round(
      marketMedian * blendWeight + depreciationValue * (1 - blendWeight)
    );
    
    // Determine confidence
    let confidence: 'green' | 'amber' | 'red' = 'green';
    if (marketComps.length < 5 || priceDifference > 0.2) confidence = 'amber';
    if (marketComps.length < 3 || priceDifference > 0.4) confidence = 'red';
    
    return { blendedPrice, blendWeight, confidence };
  }
  
  async calculatePrice(input: HybridPricingInput): Promise<HybridPricingResult> {
    console.log(`🔍 Hybrid Pricing Analysis for ${input.category} - Base: ₹${input.basePrice.toLocaleString()}`);
    
    // Step 1: Fetch market comparables
    const marketComps = await this.fetchMarketComparables(input);
    
    // Step 2: Calculate depreciation value
    const depreciationValue = this.calculateDepreciationValue(input);
    
    // Step 3: Blend the two approaches
    const { blendedPrice, blendWeight, confidence } = this.calculateBlendedPrice(marketComps, depreciationValue);
    
    // Step 4: Generate three pricing strategies
    let quickPrice: number, maxPrice: number;
    
    if (marketComps.length >= 3) {
      // Use percentiles from market data
      const sortedPrices = marketComps.map(c => c.price).sort((a, b) => a - b);
      quickPrice = sortedPrices[Math.floor(sortedPrices.length * 0.25)] || Math.round(blendedPrice * 0.9);
      maxPrice = sortedPrices[Math.floor(sortedPrices.length * 0.75)] || Math.round(blendedPrice * 1.1);
    } else {
      // Fall back to percentage adjustments
      quickPrice = Math.round(blendedPrice * 0.9); // -10%
      maxPrice = Math.round(blendedPrice * 1.1);   // +10%
    }
    
    // Build applied factors for transparency
    const appliedFactors = [];
    
    if (blendWeight > 0) {
      appliedFactors.push({
        factor: 'market_data',
        impact: blendWeight,
        description: `${marketComps.length} market comparables (${Math.round(blendWeight * 100)}% weight)`
      });
    }
    
    if (blendWeight < 1) {
      appliedFactors.push({
        factor: 'depreciation_model',
        impact: 1 - blendWeight,
        description: `Age/condition depreciation (${Math.round((1 - blendWeight) * 100)}% weight)`
      });
    }
    
    // Determine recommended strategy and time estimates
    const recommendedStrategy: 'quick' | 'balanced' | 'max' = confidence === 'red' ? 'quick' : 'balanced';
    const timeEstimates = {
      quick: 'Should sell in 1-2 days',
      balanced: 'Typical sale time: ~1 week',
      max: 'Higher return, may take 2-3 weeks'
    };
    
    const result: HybridPricingResult = {
      quickPrice,
      medianPrice: blendedPrice,
      maxPrice,
      confidence,
      confidenceScore: marketComps.length >= 10 ? 0.9 : Math.max(0.3, marketComps.length * 0.1),
      marketComps,
      marketMedian: marketComps.length > 0 ? 
        marketComps.map(c => c.price).sort((a, b) => a - b)[Math.floor(marketComps.length / 2)] : 
        undefined,
      depreciationValue,
      blendWeight,
      appliedFactors,
      recommendedStrategy,
      sellingTimeEstimate: timeEstimates[recommendedStrategy]
    };
    
    console.log(`📊 Final Pricing: Quick ₹${quickPrice.toLocaleString()} | Balanced ₹${blendedPrice.toLocaleString()} | Max ₹${maxPrice.toLocaleString()}`);
    console.log(`🎯 Confidence: ${confidence.toUpperCase()} (${marketComps.length} comps, ${Math.round(blendWeight * 100)}% market weight)`);
    
    return result;
  }
}