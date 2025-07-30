// Category-specific pricing attributes configuration
export interface AttributeConfig {
  field: string;
  label: string;
  type: 'select' | 'number' | 'text' | 'range';
  required: boolean;
  priceImpact: 'critical' | 'moderate' | 'minor';
  options?: string[];
  placeholder?: string;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
  };
}

export interface CategoryConfig {
  name: string;
  attributes: AttributeConfig[];
  confidenceThreshold: number; // AI confidence required to skip manual input
}

export const PRICING_CATEGORIES: Record<string, CategoryConfig> = {
  cars: {
    name: "Cars & Vehicles",
    confidenceThreshold: 0.8,
    attributes: [
      {
        field: "brand",
        label: "Brand",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Maruti Suzuki", "Hyundai", "Tata", "Mahindra", "Honda", "Toyota", "Ford", "Volkswagen", "Skoda", "BMW", "Mercedes", "Audi", "Other"],
      },
      {
        field: "model",
        label: "Model",
        type: "text",
        required: true,
        priceImpact: "critical",
        placeholder: "e.g., Swift, City, Creta, Nexon",
      },
      {
        field: "year",
        label: "Manufacturing Year",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: Array.from({ length: 15 }, (_, i) => (2025 - i).toString()),
      },
      {
        field: "mileage",
        label: "Kilometers Driven",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Under 20,000 km", "20,000-50,000 km", "50,000-80,000 km", "80,000-1,20,000 km", "Over 1,20,000 km"],
      },
      {
        field: "fuelType",
        label: "Fuel Type",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Petrol", "Diesel", "CNG", "Electric", "Hybrid"],
      },
      {
        field: "engineSize",
        label: "Engine Size",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["800cc-1000cc", "1000cc-1200cc", "1200cc-1500cc", "1500cc-2000cc", "Above 2000cc"],
      },
      {
        field: "variant",
        label: "Variant/Trim",
        type: "text",
        required: false,
        priceImpact: "moderate",
        placeholder: "e.g., VXi, ZXi, Base, Top Model",
      },
    ],
  },

  smartphones: {
    name: "Smartphones",
    confidenceThreshold: 0.85,
    attributes: [
      {
        field: "brand",
        label: "Brand",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Apple", "Samsung", "OnePlus", "Xiaomi", "Oppo", "Vivo", "Google", "Nothing", "Realme", "Other"],
      },
      {
        field: "model",
        label: "Model",
        type: "text",
        required: true,
        priceImpact: "critical",
        placeholder: "e.g., iPhone 14 Pro, Galaxy S23, OnePlus 11",
      },
      {
        field: "storage",
        label: "Storage Capacity",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["64GB", "128GB", "256GB", "512GB", "1TB"],
      },
      {
        field: "ram",
        label: "RAM",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["4GB", "6GB", "8GB", "12GB", "16GB"],
      },
      {
        field: "purchaseYear",
        label: "Purchase Year",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: Array.from({ length: 8 }, (_, i) => (2025 - i).toString()),
      },
      {
        field: "batteryHealth",
        label: "Battery Health",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["90-100%", "80-89%", "70-79%", "60-69%", "Below 60%", "Unknown"],
      },
      {
        field: "warrantyLeft",
        label: "Warranty Status",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["Under warranty", "Warranty expired", "Extended warranty", "Don't know"],
      },
    ],
  },

  laptops: {
    name: "Laptops & Computers",
    confidenceThreshold: 0.8,
    attributes: [
      {
        field: "brand",
        label: "Brand",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Apple", "Dell", "HP", "Lenovo", "Asus", "Acer", "MSI", "Razer", "Microsoft", "Other"],
      },
      {
        field: "processor",
        label: "Processor",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: [
          "Apple M1", "Apple M1 Pro", "Apple M1 Max", "Apple M2", "Apple M2 Pro", "Apple M2 Max", "Apple M3",
          "Intel i3 11th Gen", "Intel i3 12th Gen", "Intel i3 13th Gen",
          "Intel i5 11th Gen", "Intel i5 12th Gen", "Intel i5 13th Gen",
          "Intel i7 11th Gen", "Intel i7 12th Gen", "Intel i7 13th Gen",
          "Intel i9 11th Gen", "Intel i9 12th Gen", "Intel i9 13th Gen",
          "AMD Ryzen 3", "AMD Ryzen 5", "AMD Ryzen 7", "AMD Ryzen 9"
        ],
      },
      {
        field: "ram",
        label: "RAM",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["4GB", "8GB", "16GB", "32GB", "64GB"],
      },
      {
        field: "storage",
        label: "Storage Type & Size",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["256GB SSD", "512GB SSD", "1TB SSD", "2TB SSD", "256GB HDD", "512GB HDD", "1TB HDD", "2TB HDD"],
      },
      {
        field: "purchaseYear",
        label: "Purchase Year",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: Array.from({ length: 10 }, (_, i) => (2025 - i).toString()),
      },
      {
        field: "graphics",
        label: "Graphics Card",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["Integrated", "GTX 1650", "GTX 1660", "RTX 3050", "RTX 3060", "RTX 3070", "RTX 3080", "RTX 4060", "RTX 4070", "RTX 4080", "Apple Integrated"],
      },
      {
        field: "condition",
        label: "Physical Condition",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["Excellent - Like new", "Good - Minor wear", "Fair - Visible wear", "Poor - Significant damage"],
      },
    ],
  },

  bikes: {
    name: "Bikes & Motorcycles",
    confidenceThreshold: 0.8,
    attributes: [
      {
        field: "year",
        label: "Manufacturing Year",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: Array.from({ length: 15 }, (_, i) => (2025 - i).toString()),
      },
      {
        field: "mileage",
        label: "Kilometers Driven",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["Under 10,000 km", "10,000-25,000 km", "25,000-50,000 km", "50,000-75,000 km", "Over 75,000 km"],
      },
      {
        field: "engineCC",
        label: "Engine Capacity (CC)",
        type: "number",
        required: false,
        priceImpact: "moderate",
        validation: { min: 50, max: 2000 },
        placeholder: "e.g., 150, 200, 350",
      },
      {
        field: "papers",
        label: "Papers & Registration",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: ["All papers clear", "Transfer pending", "Hypothecated to bank", "Papers missing"],
      },
    ],
  },

  electronics: {
    name: "Electronics",
    confidenceThreshold: 0.75,
    attributes: [
      {
        field: "purchaseYear",
        label: "Purchase Year",
        type: "select",
        required: true,
        priceImpact: "critical",
        options: Array.from({ length: 8 }, (_, i) => (2025 - i).toString()),
      },
      {
        field: "warrantyLeft",
        label: "Warranty Status",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["Under warranty", "Warranty expired", "Extended warranty", "Don't know"],
      },
      {
        field: "accessories",
        label: "Accessories Included",
        type: "text",
        required: false,
        priceImpact: "minor",
        placeholder: "e.g., Original box, charger, cables",
      },
    ],
  },
};

// Price impact multipliers
export const PRICE_MULTIPLIERS = {
  // Year depreciation (per year old) - Now handled in smartPricing.ts with more conservative rates
  yearDepreciation: {
    cars: 0.08, // 8% per year
    smartphones: 0.15, // 15% per year
    laptops: 0.12, // 12% per year
    bikes: 0.10, // 10% per year
    electronics: 0.12, // 12% per year
  },

  // Brand multipliers
  brandMultipliers: {
    laptops: {
      "Apple": 1.4,
      "Dell": 1.1,
      "HP": 1.0,
      "Lenovo": 1.05,
      "Asus": 1.1,
      "Acer": 0.9,
      "MSI": 1.2,
      "Razer": 1.3,
      "Microsoft": 1.2,
      "Other": 0.8,
    },
    smartphones: {
      "Apple": 1.3,
      "Samsung": 1.1,
      "OnePlus": 1.05,
      "Xiaomi": 0.9,
      "Oppo": 0.85,
      "Vivo": 0.85,
      "Google": 1.1,
      "Nothing": 0.95,
      "Realme": 0.8,
      "Other": 0.7,
    },
    cars: {
      "BMW": 1.5,
      "Mercedes": 1.6,
      "Audi": 1.4,
      "Toyota": 1.2,
      "Honda": 1.15,
      "Hyundai": 1.05,
      "Maruti Suzuki": 1.0,
      "Tata": 0.9,
      "Mahindra": 0.95,
      "Ford": 0.9,
      "Volkswagen": 1.1,
      "Skoda": 1.05,
      "Other": 0.8,
    },
  },
  
  // Mileage impact (for vehicles)
  mileageImpact: {
    cars: {
      "Under 20,000 km": 1.1,
      "20,000-50,000 km": 1.0,
      "50,000-80,000 km": 0.9,
      "80,000-1,20,000 km": 0.8,
      "Over 1,20,000 km": 0.7,
    },
    bikes: {
      "Under 10,000 km": 1.1,
      "10,000-25,000 km": 1.0,
      "25,000-50,000 km": 0.9,
      "50,000-75,000 km": 0.8,
      "Over 75,000 km": 0.7,
    },
  },

  // Condition modifiers
  conditionImpact: {
    "new": 1.0,
    "like-new": 0.95,
    "good": 0.85,
    "fair": 0.7,
    "needs-repair": 0.5,
  },
};

export function getCategoryConfig(category: string): CategoryConfig | null {
  const normalizedCategory = category.toLowerCase();
  
  // Category mapping
  const categoryMap: Record<string, string> = {
    'car': 'cars',
    'vehicle': 'cars',
    'automobile': 'cars',
    'phone': 'smartphones',
    'mobile': 'smartphones',
    'smartphone': 'smartphones',
    'laptop': 'laptops',
    'computer': 'laptops',
    'bike': 'bikes',
    'motorcycle': 'bikes',
    'electronics': 'electronics',
    'electronic': 'electronics',
  };

  const mappedCategory = categoryMap[normalizedCategory] || normalizedCategory;
  return PRICING_CATEGORIES[mappedCategory] || null;
}