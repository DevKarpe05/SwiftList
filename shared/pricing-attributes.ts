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
        priceImpact: "moderate",
        options: ["Petrol", "Diesel", "CNG", "Electric", "Hybrid"],
      },
      {
        field: "variant",
        label: "Variant/Trim",
        type: "text",
        required: false,
        priceImpact: "moderate",
        placeholder: "e.g., VXi, ZXi, Base, Top Model",
      },
      {
        field: "serviceHistory",
        label: "Service Record",
        type: "select",
        required: false,
        priceImpact: "minor",
        options: ["Complete service record", "Partial service record", "No service record", "Self-maintained"],
      },
    ],
  },

  smartphones: {
    name: "Smartphones",
    confidenceThreshold: 0.85,
    attributes: [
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
        field: "warrantyLeft",
        label: "Warranty Status",
        type: "select",
        required: false,
        priceImpact: "moderate",
        options: ["Under warranty", "Warranty expired", "Extended warranty", "Don't know"],
      },
      {
        field: "originalInvoice",
        label: "Original Purchase Invoice",
        type: "select",
        required: false,
        priceImpact: "minor",
        options: ["Available", "Not available"],
      },
    ],
  },

  laptops: {
    name: "Laptops & Computers",
    confidenceThreshold: 0.8,
    attributes: [
      {
        field: "processor",
        label: "Processor",
        type: "text",
        required: true,
        priceImpact: "critical",
        placeholder: "e.g., Intel i5 11th Gen, AMD Ryzen 5",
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
        label: "Storage",
        type: "text",
        required: true,
        priceImpact: "critical",
        placeholder: "e.g., 512GB SSD, 1TB HDD",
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
        type: "text",
        required: false,
        priceImpact: "moderate",
        placeholder: "e.g., Integrated, GTX 1650, RTX 3060",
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
  // Year depreciation (per year old)
  yearDepreciation: {
    cars: 0.12, // 12% per year
    smartphones: 0.25, // 25% per year
    laptops: 0.18, // 18% per year
    bikes: 0.15, // 15% per year
    electronics: 0.20, // 20% per year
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