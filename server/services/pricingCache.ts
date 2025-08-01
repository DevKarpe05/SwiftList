import memoize from "memoizee";

// Enhanced caching layer for pricing operations
export class PricingCache {
  private cache = new Map<string, any>();
  private cacheExpiry = 15 * 60 * 1000; // 15 minutes
  
  // Memoized pricing functions to avoid duplicate API calls
  createMemoizedPricingFunction<T extends (...args: any[]) => Promise<any>>(
    fn: T,
    keyGenerator?: (...args: Parameters<T>) => string
  ): T {
    return memoize(fn, {
      maxAge: this.cacheExpiry,
      promise: true,
      normalizer: keyGenerator ? (args) => keyGenerator(...args) : undefined,
      max: 100 // Limit cache size
    }) as T;
  }

  // Generate consistent cache keys
  generateCacheKey(productName: string, condition: string, brand?: string, model?: string): string {
    return `${brand || 'unknown'}-${model || productName}-${condition}-general`
      .toLowerCase()
      .replace(/[^\w-]/g, '')
      .replace(/\s+/g, '-');
  }

  // Direct cache operations for custom logic
  get(key: string): any {
    const cached = this.cache.get(key);
    if (cached && cached.timestamp && (Date.now() - cached.timestamp) < this.cacheExpiry) {
      return cached.data;
    }
    return null;
  }

  set(key: string, data: any): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    });
  }

  clear(): void {
    this.cache.clear();
  }

  // Cache statistics for debugging
  getStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }
}

export const pricingCache = new PricingCache();