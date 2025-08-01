import React, { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Calculator, AlertCircle, CheckCircle, TrendingUp } from "lucide-react";

interface SmartPricingResult {
  // Core pricing strategies
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  
  // Confidence and transparency
  confidence: 'green' | 'amber' | 'red';
  confidenceScore?: number;
  
  // Applied factors for transparency
  appliedFactors: Array<{
    factor: string;
    impact: number;
    description: string;
  }>;
  
  // Recommendations
  recommendedStrategy?: 'quick' | 'balanced' | 'max';
  sellingTimeEstimate?: string;
  
  // Backward compatibility
  finalPrice?: number;
  priceRange?: { min: number; max: number };
  missingCriticalAttributes?: string[];
  needsUserInput?: boolean;
}

interface SmartPricingFormProps {
  category: string;
  basePrice: number;
  condition: string;
  aiConfidence: number;
  onPriceUpdate: (price: number, confidence: number) => void;
  onDescriptionUpdate?: (description: string) => void;
  className?: string;
  // Auto-detected product info that will populate the form
  detectedBrand?: string;
  detectedModel?: string;
  detectedSpecs?: string;
  originalDescription?: string;
}

export default function SmartPricingForm({
  category,
  basePrice,
  condition,
  aiConfidence,
  onPriceUpdate,
  onDescriptionUpdate,
  className = "",
  detectedBrand = "",
  detectedModel = "",
  detectedSpecs = "",
  originalDescription = "",
}: SmartPricingFormProps) {
  const [userAttributes, setUserAttributes] = useState<Record<string, string | number>>({
    brand: detectedBrand,
    model: detectedModel,
  });
  const [extraInfo, setExtraInfo] = useState(detectedSpecs);
  const [pricingResult, setPricingResult] = useState<SmartPricingResult | null>(null);
  const [selectedPriceOption, setSelectedPriceOption] = useState<'quick' | 'balanced' | 'max' | 'custom' | null>(null);
  const [customPrice, setCustomPrice] = useState<string>("");
  const { toast } = useToast();

  // Structured product details state
  const [selectedCondition, setSelectedCondition] = useState<string>('');
  const [selectedStorage, setSelectedStorage] = useState<string>('');
  const [selectedRAM, setSelectedRAM] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [selectedMileage, setSelectedMileage] = useState<string>('');
  
  // Additional specification inputs
  const [specifications, setSpecifications] = useState<Record<string, string>>({});

  // Category-specific prompts for additional details
  const getCategoryPrompts = (category: string): { placeholder: string; examples: string[] } => {
    const categoryLower = category.toLowerCase();
    
    if (categoryLower.includes('phone') || categoryLower.includes('mobile') || categoryLower.includes('smartphone')) {
      return {
        placeholder: "Storage, RAM, condition details, accessories included...",
        examples: ["128GB storage", "6GB RAM", "Original box included", "Minor scratches on back", "Charger included"]
      };
    }
    
    if (categoryLower.includes('car') || categoryLower.includes('vehicle') || categoryLower.includes('auto')) {
      return {
        placeholder: "Year, mileage, fuel type, ownership, accident history...",
        examples: ["2019 model", "45,000 km driven", "Petrol", "First owner", "No accidents", "Service records available"]
      };
    }
    
    if (categoryLower.includes('bike') || categoryLower.includes('motorcycle') || categoryLower.includes('scooter')) {
      return {
        placeholder: "Year, mileage, engine CC, ownership, condition...",
        examples: ["2020 model", "15,000 km", "150CC engine", "Second owner", "Well maintained"]
      };
    }
    
    if (categoryLower.includes('laptop') || categoryLower.includes('computer') || categoryLower.includes('macbook')) {
      return {
        placeholder: "RAM, storage, processor, graphics, warranty, condition...",
        examples: ["16GB RAM", "512GB SSD", "Intel i7", "Gaming graphics", "2 years warranty left", "Excellent condition"]
      };
    }
    
    if (categoryLower.includes('watch') || categoryLower.includes('smartwatch')) {
      return {
        placeholder: "Strap material, water resistance, warranty, condition...",
        examples: ["Leather strap", "Water resistant", "6 months warranty", "Minor wear on strap"]
      };
    }
    
    if (categoryLower.includes('camera') || categoryLower.includes('photography')) {
      return {
        placeholder: "Lens included, shutter count, accessories, warranty...",
        examples: ["Kit lens included", "Low shutter count", "Camera bag included", "1 year warranty"]
      };
    }
    
    if (categoryLower.includes('furniture') || categoryLower.includes('sofa') || categoryLower.includes('table')) {
      return {
        placeholder: "Dimensions, material, age, condition, delivery...",
        examples: ["Solid wood", "3 years old", "Minor scratches", "Buyer pickup required"]
      };
    }
    
    if (categoryLower.includes('book') || categoryLower.includes('textbook')) {
      return {
        placeholder: "Edition, condition, markings, subject, publication year...",
        examples: ["Latest edition", "Minimal highlighting", "Engineering textbook", "Published 2023"]
      };
    }
    
    // Default for general items
    return {
      placeholder: "Storage, RAM, condition, age, accessories, warranty, special features...",
      examples: ["128GB storage", "8GB RAM", "Excellent condition", "2 years old", "All accessories included", "Original packaging", "Box & charger included"]
    };
  };

  const categoryPrompts = getCategoryPrompts(category);

  // Get category-specific options based on detected product info
  const getCategoryOptions = (category: string, detectedBrand?: string, detectedSpecs?: string) => {
    const categoryLower = category.toLowerCase();
    const brandLower = (detectedBrand || '').toLowerCase();
    const specsLower = (detectedSpecs || '').toLowerCase();
    
    // Enhanced detection using AI-provided information
    const isPhone = categoryLower.includes('phone') || categoryLower.includes('mobile') || categoryLower.includes('smartphone') ||
                    brandLower.includes('iphone') || brandLower.includes('samsung') || brandLower.includes('oneplus') ||
                    specsLower.includes('android') || specsLower.includes('ios');
    
    const isLaptop = categoryLower.includes('laptop') || categoryLower.includes('computer') || categoryLower.includes('macbook') ||
                     brandLower.includes('dell') || brandLower.includes('hp') || brandLower.includes('lenovo') ||
                     brandLower.includes('macbook') || specsLower.includes('windows') || specsLower.includes('processor');
    
    const isCar = categoryLower.includes('car') || categoryLower.includes('vehicle') || categoryLower.includes('auto') ||
                  brandLower.includes('toyota') || brandLower.includes('honda') || brandLower.includes('maruti') ||
                  brandLower.includes('hyundai') || specsLower.includes('petrol') || specsLower.includes('diesel');
    
    const isBike = categoryLower.includes('bike') || categoryLower.includes('motorcycle') || categoryLower.includes('scooter') ||
                   brandLower.includes('yamaha') || brandLower.includes('bajaj') || brandLower.includes('royal enfield');
                   
    if (isPhone) {
      return {
        conditions: ['Excellent', 'Very Good', 'Good', 'Fair'],
        storage: ['64GB', '128GB', '256GB', '512GB', '1TB'],
        ram: ['4GB', '6GB', '8GB', '12GB', '16GB'],
        showStorage: true,
        showRAM: true,
        showYear: false,
        showMileage: false,
        specifications: [
          { key: 'battery', label: 'Battery Health', type: 'select', options: ['100%', '95-99%', '90-94%', '85-89%', '80-84%', 'Below 80%'] },
          { key: 'color', label: 'Color', type: 'select', options: ['Black', 'White', 'Blue', 'Red', 'Purple', 'Green', 'Gold', 'Silver', 'Rose Gold'] },
          { key: 'network', label: 'Network', type: 'select', options: ['5G', '4G LTE', '3G'] },
          { key: 'warranty', label: 'Warranty', type: 'input', placeholder: 'e.g., 6 months remaining' }
        ]
      };
    }
    
    if (isLaptop) {
      return {
        conditions: ['Excellent', 'Very Good', 'Good', 'Fair'],
        storage: ['256GB SSD', '512GB SSD', '1TB SSD', '2TB SSD'],
        ram: ['8GB', '16GB', '32GB', '64GB'],
        showStorage: true,
        showRAM: true,
        showYear: false,
        showMileage: false,
        specifications: [
          { key: 'processor', label: 'Processor', type: 'select', options: ['Intel i3', 'Intel i5', 'Intel i7', 'Intel i9', 'AMD Ryzen 3', 'AMD Ryzen 5', 'AMD Ryzen 7', 'Apple M1', 'Apple M2', 'Apple M3'] },
          { key: 'graphics', label: 'Graphics', type: 'select', options: ['Integrated', 'NVIDIA GTX', 'NVIDIA RTX', 'AMD Radeon', 'Intel Iris'] },
          { key: 'screen', label: 'Screen Size', type: 'select', options: ['11"', '13"', '14"', '15"', '16"', '17"'] },
          { key: 'os', label: 'Operating System', type: 'select', options: ['Windows 11', 'Windows 10', 'macOS', 'Linux'] },
          { key: 'warranty', label: 'Warranty', type: 'input', placeholder: 'e.g., 1 year remaining' }
        ]
      };
    }
    
    if (isCar) {
      return {
        conditions: ['Excellent', 'Very Good', 'Good', 'Fair'],
        years: ['2024', '2023', '2022', '2021', '2020', '2019', '2018', '2017'],
        mileage: ['Under 10,000 km', '10,000-25,000 km', '25,000-50,000 km', '50,000-75,000 km', '75,000+ km'],
        showStorage: false,
        showRAM: false,
        showYear: true,
        showMileage: true,
        specifications: [
          { key: 'fuel', label: 'Fuel Type', type: 'select', options: ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid'] },
          { key: 'transmission', label: 'Transmission', type: 'select', options: ['Manual', 'Automatic', 'CVT'] },
          { key: 'ownership', label: 'Ownership', type: 'select', options: ['1st Owner', '2nd Owner', '3rd Owner', '4th+ Owner'] },
          { key: 'insurance', label: 'Insurance', type: 'select', options: ['Valid', 'Expired', 'Third Party', 'Comprehensive'] },
          { key: 'rto', label: 'RTO', type: 'input', placeholder: 'e.g., DL-8C' }
        ]
      };
    }
    
    // Default for non-tech items - no storage/RAM unless it's clearly a tech product
    return {
      conditions: ['Excellent', 'Very Good', 'Good', 'Fair'],
      showStorage: false,
      showRAM: false,
      showYear: false,
      showMileage: false,
      specifications: [
        { key: 'processor', label: 'Processor', type: 'input', placeholder: 'e.g., Intel i5, Apple M1' },
        { key: 'age', label: 'Age', type: 'input', placeholder: 'e.g., 2 years old' },
        { key: 'warranty', label: 'Warranty', type: 'input', placeholder: 'e.g., 6 months remaining' },
        { key: 'accessories', label: 'Accessories', type: 'input', placeholder: 'e.g., Original box, manual' }
      ]
    };
  };

  const categoryOptions = getCategoryOptions(category, detectedBrand, detectedSpecs);

  // Auto-update description based on selected details
  const updateDescriptionFromDetails = () => {
    const brand = userAttributes.brand || '';
    const model = userAttributes.model || '';
    const additionalNotes = extraInfo.trim();
    const category = userAttributes.category || 'general';
    
    // Create compelling, human-like seller copy
    let description = '';
    
    // Simple, natural opening
    if (brand && model) {
      if (selectedCondition === 'Excellent') {
        description += `Selling my ${brand} ${model} in excellent condition. `;
      } else if (selectedCondition === 'Very Good') {
        description += `Looking to sell my ${brand} ${model}. It's been great but I've upgraded. `;
      } else if (selectedCondition === 'Good') {
        description += `Selling my ${brand} ${model} in good condition. `;
      } else {
        description += `Selling my ${brand} ${model}. Good value for the price. `;
      }
    } else {
      description += `Selling this item in good condition. `;
    }
    
    // Condition details in natural language
    if (selectedCondition) {
      const conditionText = selectedCondition.toLowerCase();
      if (conditionText === 'excellent') {
        description += `Looks almost like new with no visible wear. `;
      } else if (conditionText === 'very good') {
        description += `Shows minimal wear from normal use. `;
      } else if (conditionText === 'good') {
        description += `Has some minor wear but works perfectly. `;
      } else if (conditionText === 'fair') {
        description += `Shows normal wear but functions well. `;
      }
    }
    
    // Build compelling specs section
    const specs = [];
    const specDetails = [];
    
    if (selectedStorage) {
      specs.push(selectedStorage);
      if (selectedStorage.includes('512GB') || selectedStorage.includes('1TB')) {
        specDetails.push('tons of storage space');
      } else if (selectedStorage.includes('256GB')) {
        specDetails.push('plenty of room for all your files');
      }
    }
    
    if (selectedRAM) {
      specs.push(selectedRAM);
      if (selectedRAM.includes('16GB') || selectedRAM.includes('32GB')) {
        specDetails.push('lightning-fast multitasking');
      } else if (selectedRAM.includes('8GB')) {
        specDetails.push('smooth performance');
      }
    }
    
    if (selectedYear) {
      specs.push(`${selectedYear} model`);
      const year = parseInt(selectedYear);
      if (year >= 2023) {
        specDetails.push('still under warranty period');
      } else if (year >= 2021) {
        specDetails.push('recent model with modern features');
      }
    }
    
    if (selectedMileage) {
      specs.push(selectedMileage);
      if (selectedMileage.includes('Under')) {
        specDetails.push('barely broken in');
      }
    }
    
    // Add custom specifications with sales flair
    Object.entries(specifications).forEach(([key, value]) => {
      if (value.trim()) {
        const specOption = categoryOptions.specifications?.find(spec => spec.key === key);
        if (specOption) {
          if (key === 'battery' && value.includes('100%')) {
            specDetails.push('battery health is perfect');
          } else if (key === 'processor' && value.includes('M1')) {
            specDetails.push('Apple Silicon performance');
          } else if (key === 'fuel' && value === 'Petrol') {
            specDetails.push('reliable petrol engine');
          }
          specs.push(`${specOption.label}: ${value}`);
        }
      }
    });
    
    // Write specs naturally
    if (specs.length > 0) {
      if (specDetails.length > 0) {
        description += `Specs: ${specs.join(', ')} - ${specDetails.join(' and ')}. `;
      } else {
        description += `Specs: ${specs.join(', ')}. `;
      }
    }
    
    // Category-specific selling points
    const categoryStr = String(category).toLowerCase();
    if (categoryStr.includes('phone')) {
      description += `Perfect daily driver that won't let you down. `;
    } else if (categoryStr.includes('laptop')) {
      description += `Ready for work, gaming, or whatever you throw at it. `;
    } else if (categoryStr.includes('car')) {
      description += `Well-maintained and ready for many more miles. `;
    }
    
    // Additional details with sales spin
    if (additionalNotes) {
      description += `Bonus: ${additionalNotes}. `;
    }
    
    // Simple, natural closing
    const closings = [
      `Feel free to message with any questions.`,
      `Happy to provide more details if needed.`,
      `Contact me if you're interested.`,
      `Open to reasonable offers.`
    ];
    
    description += closings[Math.floor(Math.random() * closings.length)];
    
    onDescriptionUpdate?.(description);
  };

  // Update description whenever details change
  React.useEffect(() => {
    updateDescriptionFromDetails();
  }, [selectedCondition, selectedStorage, selectedRAM, selectedYear, selectedMileage, userAttributes.brand, userAttributes.model, extraInfo, specifications]);

  // Simple pricing calculation
  const pricingMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/smart-pricing', data);
      return response.json();
    },
    onSuccess: (result: SmartPricingResult) => {
      setPricingResult(result);
      // Use medianPrice from the pricing result
      const priceToUse = result.medianPrice || result.finalPrice || 0;
      const confidenceToUse = result.confidenceScore || 0.8;
      onPriceUpdate(priceToUse, confidenceToUse);
      
      toast({
        title: "AI pricing calculated!",
        description: `Suggested price: ₹${priceToUse.toLocaleString()}`,
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Pricing calculation failed",
        description: error instanceof Error ? error.message : "Failed to calculate smart pricing",
        variant: "destructive",
      });
    },
  });

  // Auto-populate form when detected info becomes available
  useEffect(() => {
    if (detectedBrand || detectedModel || detectedSpecs) {
      setUserAttributes(prev => ({
        ...prev,
        brand: detectedBrand || prev.brand,
        model: detectedModel || prev.model,
      }));
      if (detectedSpecs) {
        setExtraInfo(detectedSpecs);
      }
    }
  }, [detectedBrand, detectedModel, detectedSpecs]);

  // Recalculate pricing when user provides meaningful additional information or changes condition/specs
  useEffect(() => {
    const hasUserInput = (userAttributes.brand && String(userAttributes.brand).length > 2) || 
                         (userAttributes.model && String(userAttributes.model).length > 2) || 
                         (extraInfo && extraInfo.length > 10) ||
                         selectedCondition ||
                         selectedStorage ||
                         selectedRAM ||
                         selectedYear ||
                         selectedMileage ||
                         Object.keys(specifications).length > 0;
    
    if (category && basePrice > 0 && hasUserInput) {
      // Build comprehensive additional info with all user inputs
      const additionalInfoParts = [];
      
      if (extraInfo) additionalInfoParts.push(extraInfo);
      
      // Add structured selections
      if (selectedCondition) additionalInfoParts.push(`Condition: ${selectedCondition}`);
      if (selectedStorage) additionalInfoParts.push(`Storage: ${selectedStorage}`);
      if (selectedRAM) additionalInfoParts.push(`RAM: ${selectedRAM}`);
      if (selectedYear) additionalInfoParts.push(`Year: ${selectedYear}`);
      if (selectedMileage) additionalInfoParts.push(`Mileage: ${selectedMileage}`);
      
      // Add custom specifications
      Object.entries(specifications).forEach(([key, value]) => {
        if (value) additionalInfoParts.push(`${key}: ${value}`);
      });
      
      const fullAdditionalInfo = additionalInfoParts.length > 0 
        ? additionalInfoParts.join(', ')
        : `Brand: ${userAttributes.brand}, Model: ${userAttributes.model}`;
      
      const pricingData = {
        productName: `${userAttributes.brand || category} ${userAttributes.model || 'item'}`,
        category,
        condition: selectedCondition || condition,
        brand: userAttributes.brand || '',
        model: userAttributes.model || '',
        additionalInfo: fullAdditionalInfo,
      };
      
      console.log('💰 Recalculating pricing with updated details:', pricingData);
      pricingMutation.mutate(pricingData);
    }
  }, [
    userAttributes.brand, 
    userAttributes.model, 
    extraInfo, 
    selectedCondition, 
    selectedStorage, 
    selectedRAM, 
    selectedYear, 
    selectedMileage, 
    specifications,
    category,
    basePrice,
    condition
  ]);

  const handleAttributeChange = (field: string, value: string | number) => {
    setUserAttributes(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  // Simplified - no complex attributes needed
  const showSimpleForm = category && basePrice > 0;

  if (!showSimpleForm) {
    return null;
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Calculator className="w-5 h-5" />
          <span>AI Pricing Analysis</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Auto-populated Brand/Model inputs */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="brand" className="flex items-center gap-2">
              Brand
              {detectedBrand && <Badge variant="secondary" className="text-xs">Auto-detected</Badge>}
            </Label>
            <Input
              id="brand"
              placeholder="e.g. Apple, Samsung"
              value={userAttributes.brand || ''}
              onChange={(e) => handleAttributeChange('brand', e.target.value)}
              className={detectedBrand ? "border-blue-300 bg-blue-50" : ""}
            />
          </div>
          <div>
            <Label htmlFor="model" className="flex items-center gap-2">
              Model
              {detectedModel && <Badge variant="secondary" className="text-xs">Auto-detected</Badge>}
            </Label>
            <Input
              id="model"
              placeholder="e.g. iPhone 13, Galaxy S23"
              value={userAttributes.model || ''}
              onChange={(e) => handleAttributeChange('model', e.target.value)}
              className={detectedModel ? "border-blue-300 bg-blue-50" : ""}
            />
          </div>
        </div>

        {/* Structured Product Details */}
        <div className="space-y-4">
          <Label className="text-base font-medium text-slate-700">Product Details</Label>
          
          {/* Condition Selection */}
          <div>
            <Label className="text-sm font-medium text-slate-600 mb-2 block">Condition</Label>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.conditions.map((condition) => (
                <button
                  key={condition}
                  type="button"
                  onClick={() => setSelectedCondition(condition === selectedCondition ? '' : condition)}
                  className={`px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                    selectedCondition === condition
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-blue-300 hover:bg-blue-50'
                  }`}
                >
                  {condition}
                </button>
              ))}
            </div>
          </div>

          {/* Storage Selection */}
          {categoryOptions.showStorage && (
            <div>
              <Label className="text-sm font-medium text-slate-600 mb-2 block">Storage</Label>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.storage?.map((storage) => (
                  <button
                    key={storage}
                    type="button"
                    onClick={() => setSelectedStorage(storage === selectedStorage ? '' : storage)}
                    className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                      selectedStorage === storage
                        ? 'bg-green-500 text-white border-green-500'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-green-300 hover:bg-green-50'
                    }`}
                  >
                    {storage}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* RAM Selection */}
          {categoryOptions.showRAM && (
            <div>
              <Label className="text-sm font-medium text-slate-600 mb-2 block">RAM</Label>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.ram?.map((ram) => (
                  <button
                    key={ram}
                    type="button"
                    onClick={() => setSelectedRAM(ram === selectedRAM ? '' : ram)}
                    className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                      selectedRAM === ram
                        ? 'bg-purple-500 text-white border-purple-500'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-purple-300 hover:bg-purple-50'
                    }`}
                  >
                    {ram}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Year Selection */}
          {categoryOptions.showYear && (
            <div>
              <Label className="text-sm font-medium text-slate-600 mb-2 block">Year</Label>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.years?.map((year) => (
                  <button
                    key={year}
                    type="button"
                    onClick={() => setSelectedYear(year === selectedYear ? '' : year)}
                    className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                      selectedYear === year
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-orange-300 hover:bg-orange-50'
                    }`}
                  >
                    {year}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mileage Selection */}
          {categoryOptions.showMileage && (
            <div>
              <Label className="text-sm font-medium text-slate-600 mb-2 block">Mileage</Label>
              <div className="flex flex-wrap gap-2">
                {categoryOptions.mileage?.map((mileage) => (
                  <button
                    key={mileage}
                    type="button"
                    onClick={() => setSelectedMileage(mileage === selectedMileage ? '' : mileage)}
                    className={`px-3 py-2 rounded-lg border text-sm transition-colors ${
                      selectedMileage === mileage
                        ? 'bg-red-500 text-white border-red-500'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-red-300 hover:bg-red-50'
                    }`}
                  >
                    {mileage}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Additional Specifications */}
          {categoryOptions.specifications && categoryOptions.specifications.length > 0 && (
            <div>
              <Label className="text-sm font-medium text-slate-600 mb-3 block">Additional Specifications</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {categoryOptions.specifications.map((spec) => (
                  <div key={spec.key}>
                    <Label className="text-xs text-slate-500 mb-1 block">{spec.label}</Label>
                    {spec.type === 'select' ? (
                      <div className="flex flex-wrap gap-1">
                        {spec.options?.map((option: string) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              const currentValue = specifications[spec.key];
                              setSpecifications(prev => ({
                                ...prev,
                                [spec.key]: currentValue === option ? '' : option
                              }));
                            }}
                            className={`px-2 py-1 text-xs rounded border transition-colors ${
                              specifications[spec.key] === option
                                ? 'bg-indigo-500 text-white border-indigo-500'
                                : 'bg-white text-slate-600 border-slate-300 hover:border-indigo-300 hover:bg-indigo-50'
                            }`}
                          >
                            {option}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Input
                        placeholder={spec.placeholder}
                        value={specifications[spec.key] || ''}
                        onChange={(e) => setSpecifications(prev => ({
                          ...prev,
                          [spec.key]: e.target.value
                        }))}
                        className="text-sm"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Additional Notes */}
          <div>
            <Label htmlFor="extraInfo" className="flex items-center gap-2">
              Additional Notes
              {detectedSpecs && <Badge variant="secondary" className="text-xs">Auto-detected</Badge>}
            </Label>
            <Textarea
              id="extraInfo"
              placeholder="Any other important details (warranty, accessories, etc.)..."
              value={extraInfo}
              className={detectedSpecs ? "border-blue-300 bg-blue-50" : ""}
              rows={2}
              onChange={(e) => setExtraInfo(e.target.value)}
            />
            
            {/* Quick-add suggestions */}
            <div className="mt-2">
              <div className="text-xs text-slate-500 mb-2">💡 Quick add for {category}:</div>
              <div className="flex flex-wrap gap-1">
                {categoryPrompts.examples.slice(0, 4).map((example, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      const currentInfo = extraInfo.trim();
                      const newInfo = currentInfo 
                        ? `${currentInfo}, ${example.toLowerCase()}`
                        : example;
                      setExtraInfo(newInfo);
                    }}
                    className="text-xs px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded border text-slate-600 hover:text-slate-800 transition-colors"
                  >
                    + {example}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Pricing Results with Selection */}
        {pricingResult && (
          <div className="mt-6 p-4 bg-slate-50 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium text-slate-900">AI Pricing Strategy</h4>
              <Badge 
                variant={pricingResult.confidence === 'green' ? 'default' : 
                        pricingResult.confidence === 'amber' ? 'secondary' : 'destructive'}
              >
                {pricingResult.confidence === 'green' ? 'High Confidence' : 
                 pricingResult.confidence === 'amber' ? 'Medium Confidence' : 'Low Confidence'}
              </Badge>
            </div>
            
            <div className="space-y-3">
              {/* Quick Sale Option */}
              <div 
                className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  selectedPriceOption === 'quick' 
                    ? 'border-green-500 bg-green-50 ring-2 ring-green-200' 
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => {
                  setSelectedPriceOption('quick');
                  onPriceUpdate(pricingResult.quickPrice || 0, pricingResult.confidenceScore || 0.7);
                  toast({
                    title: "Quick Sale selected!",
                    description: `₹${pricingResult.quickPrice?.toLocaleString()} - Fast liquidation strategy`,
                  });
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-sm font-medium ${selectedPriceOption === 'quick' ? 'text-green-700' : 'text-slate-900'}`}>
                        ⚡ Quick Sale
                      </span>
                      <span className={`font-bold ${selectedPriceOption === 'quick' ? 'text-green-800' : 'text-slate-700'}`}>
                        ₹{pricingResult.quickPrice?.toLocaleString()}
                      </span>
                    </div>
                    <p className={`text-xs ${selectedPriceOption === 'quick' ? 'text-green-600' : 'text-slate-500'}`}>
                      Sell within 24-48 hours • Fast cash needed
                    </p>
                  </div>
                  {selectedPriceOption === 'quick' && (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  )}
                </div>
              </div>

              {/* Balanced Option - Recommended */}
              <div 
                className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  selectedPriceOption === 'balanced' 
                    ? 'border-green-500 bg-green-50 ring-2 ring-green-200' 
                    : 'border-blue-200 bg-blue-50 hover:border-blue-300'
                }`}
                onClick={() => {
                  setSelectedPriceOption('balanced');
                  onPriceUpdate(pricingResult.medianPrice || 0, pricingResult.confidenceScore || 0.7);
                  toast({
                    title: "Balanced pricing selected!",
                    description: `₹${pricingResult.medianPrice?.toLocaleString()} - Recommended fair market value`,
                  });
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-sm font-medium ${selectedPriceOption === 'balanced' ? 'text-green-700' : 'text-blue-700'}`}>
                        🎯 Balanced
                      </span>
                      <Badge variant="secondary" className="text-xs px-2 py-0">Recommended</Badge>
                      <span className={`font-bold ${selectedPriceOption === 'balanced' ? 'text-green-800' : 'text-blue-800'}`}>
                        ₹{pricingResult.medianPrice?.toLocaleString()}
                      </span>
                    </div>
                    <p className={`text-xs ${selectedPriceOption === 'balanced' ? 'text-green-600' : 'text-blue-600'}`}>
                      Fair market value • Sell within 5-7 days
                    </p>
                  </div>
                  {selectedPriceOption === 'balanced' && (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  )}
                </div>
              </div>

              {/* Max Cash Option */}
              <div 
                className={`p-3 border-2 rounded-lg cursor-pointer transition-all ${
                  selectedPriceOption === 'max' 
                    ? 'border-green-500 bg-green-50 ring-2 ring-green-200' 
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => {
                  setSelectedPriceOption('max');
                  onPriceUpdate(pricingResult.maxPrice || 0, pricingResult.confidenceScore || 0.7);
                  toast({
                    title: "Max Cash selected!",
                    description: `₹${pricingResult.maxPrice?.toLocaleString()} - Premium pricing for patient sellers`,
                  });
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-sm font-medium ${selectedPriceOption === 'max' ? 'text-green-700' : 'text-slate-900'}`}>
                        💰 Max Cash
                      </span>
                      <span className={`font-bold ${selectedPriceOption === 'max' ? 'text-green-800' : 'text-orange-600'}`}>
                        ₹{pricingResult.maxPrice?.toLocaleString()}
                      </span>
                    </div>
                    <p className={`text-xs ${selectedPriceOption === 'max' ? 'text-green-600' : 'text-slate-500'}`}>
                      Premium pricing • Patient seller (2-3 weeks)
                    </p>
                  </div>
                  {selectedPriceOption === 'max' && (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  )}
                </div>
              </div>

              {/* Custom Price Option */}
              <div 
                className={`p-3 border-2 rounded-lg transition-all ${
                  selectedPriceOption === 'custom' 
                    ? 'border-green-500 bg-green-50 ring-2 ring-green-200' 
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-sm font-medium ${selectedPriceOption === 'custom' ? 'text-green-700' : 'text-slate-900'}`}>
                        ⚙️ Custom Price
                      </span>
                      {selectedPriceOption === 'custom' && (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        placeholder="Enter your price"
                        value={customPrice}
                        onChange={(e) => setCustomPrice(e.target.value)}
                        onClick={() => setSelectedPriceOption('custom')}
                        className={`w-40 h-8 text-sm ${selectedPriceOption === 'custom' ? 'border-green-500' : ''}`}
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          const price = parseInt(customPrice.replace(/,/g, ''));
                          if (price > 0) {
                            setSelectedPriceOption('custom');
                            onPriceUpdate(price, 0.8);
                            toast({
                              title: "Custom price set!",
                              description: `₹${price.toLocaleString()} - Your custom pricing`,
                            });
                          }
                        }}
                        disabled={!customPrice || parseInt(customPrice.replace(/,/g, '')) <= 0}
                        className="h-8 text-xs"
                      >
                        Set Price
                      </Button>
                    </div>
                    <p className={`text-xs mt-1 ${selectedPriceOption === 'custom' ? 'text-green-600' : 'text-slate-500'}`}>
                      Set your own price based on specific knowledge
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            {pricingResult.appliedFactors && pricingResult.appliedFactors.length > 0 && (
              <div className="mt-4 text-xs text-slate-500 border-t pt-3">
                <strong>AI Analysis:</strong> {pricingResult.appliedFactors[0]?.description}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}