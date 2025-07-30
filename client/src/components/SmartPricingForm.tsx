import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { Calculator, AlertCircle, CheckCircle, TrendingUp } from "lucide-react";

interface AttributeConfig {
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

interface CategoryAttributes {
  hasAttributes: boolean;
  categoryName: string;
  attributes: AttributeConfig[];
  confidenceThreshold: number;
}

interface SmartPricingResult {
  // Core pricing strategies
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  
  // Confidence and transparency
  confidence: 'green' | 'amber' | 'red';
  confidenceScore?: number;
  
  // Market analysis
  marketComps?: Array<{
    price: number;
    title: string;
    location: string;
    age: number;
    source: 'olx' | 'quikr';
  }>;
  marketMedian?: number;
  depreciationValue?: number;
  blendWeight?: number;
  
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
  className?: string;
}

export default function SmartPricingForm({
  category,
  basePrice,
  condition,
  aiConfidence,
  onPriceUpdate,
  className = "",
}: SmartPricingFormProps) {
  const [userAttributes, setUserAttributes] = useState<Record<string, string | number>>({});
  const [extraInfo, setExtraInfo] = useState("");
  const [pricingResult, setPricingResult] = useState<SmartPricingResult | null>(null);
  const { toast } = useToast();

  // Fetch category attributes
  const { data: categoryData } = useQuery<CategoryAttributes>({
    queryKey: ['/api/category-attributes', category],
    enabled: !!category,
  });

  // Smart pricing calculation
  const pricingMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/smart-pricing', data);
      return response.json();
    },
    onSuccess: (result: SmartPricingResult) => {
      setPricingResult(result);
      // Use medianPrice from the new pricing structure
      const priceToUse = result.medianPrice || result.finalPrice || 0;
      const confidenceToUse = typeof result.confidence === 'string' ? 0.8 : result.confidence;
      onPriceUpdate(priceToUse, confidenceToUse);
      
      if (result.needsUserInput && result.missingCriticalAttributes && result.missingCriticalAttributes.length > 0) {
        toast({
          title: "More info needed for accurate pricing",
          description: `Please provide: ${result.missingCriticalAttributes.join(', ')}`,
          variant: "default",
        });
      } else {
        toast({
          title: "Smart pricing calculated!",
          description: `Adjusted price: ₹${(result.medianPrice || result.finalPrice || 0).toLocaleString()}`,
        });
      }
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

  // Calculate pricing when inputs change
  useEffect(() => {
    if (category && basePrice > 0) {
      console.log('🔍 SmartPricingForm: Triggering pricing calculation with:', {
        category,
        basePrice,
        condition,
        aiConfidence: aiConfidence / 100,
        userAttributes,
        extraInfo,
      });
      
      const pricingData = {
        category,
        basePrice,
        condition,
        aiConfidence: aiConfidence / 100,
        userAttributes,
        extraInfo,
      };
      
      pricingMutation.mutate(pricingData);
    }
  }, [category, basePrice, condition, aiConfidence, userAttributes, extraInfo]);

  const handleAttributeChange = (field: string, value: string | number) => {
    setUserAttributes(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  if (!categoryData?.hasAttributes) {
    return null;
  }

  const criticalAttributes = categoryData?.attributes?.filter((attr: AttributeConfig) => attr.priceImpact === 'critical') || [];
  const hasUnfilledCritical = criticalAttributes.some((attr: AttributeConfig) => 
    attr.required && !userAttributes[attr.field]
  );

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Calculator className="w-5 h-5" />
          <span>Smart Pricing for {categoryData?.categoryName || 'Product'}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Critical Attributes */}
        {criticalAttributes.length > 0 && (
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-3 block">
              Critical Information for Accurate Pricing
            </Label>
            <div className="grid gap-4">
              {criticalAttributes.map((attr: AttributeConfig) => (
                <div key={attr.field}>
                  <Label htmlFor={attr.field} className="text-sm font-medium mb-1 block">
                    {attr.label}
                    {attr.required && <span className="text-red-500 ml-1">*</span>}
                  </Label>
                  
                  {attr.type === 'select' && (
                    <Select
                      value={userAttributes[attr.field] as string || ""}
                      onValueChange={(value) => handleAttributeChange(attr.field, value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={`Select ${attr.label.toLowerCase()}`} />
                      </SelectTrigger>
                      <SelectContent>
                        {attr.options?.map((option: string) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  
                  {attr.type === 'number' && (
                    <Input
                      id={attr.field}
                      type="number"
                      value={userAttributes[attr.field] || ""}
                      onChange={(e) => handleAttributeChange(attr.field, parseInt(e.target.value) || 0)}
                      placeholder={attr.placeholder}
                      min={attr.validation?.min}
                      max={attr.validation?.max}
                    />
                  )}
                  
                  {attr.type === 'text' && (
                    <Input
                      id={attr.field}
                      value={userAttributes[attr.field] as string || ""}
                      onChange={(e) => handleAttributeChange(attr.field, e.target.value)}
                      placeholder={attr.placeholder}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Optional Attributes */}
        {(categoryData?.attributes?.filter((attr: AttributeConfig) => attr.priceImpact !== 'critical') || []).length > 0 && (
          <div>
            <Label className="text-sm font-medium text-slate-700 mb-3 block">
              Additional Details (Optional)
            </Label>
            <div className="grid gap-3">
              {categoryData?.attributes
                ?.filter((attr: AttributeConfig) => attr.priceImpact !== 'critical')
                .map((attr: AttributeConfig) => (
                  <div key={attr.field}>
                    <Label htmlFor={attr.field} className="text-xs text-slate-600 mb-1 block">
                      {attr.label}
                    </Label>
                    
                    {attr.type === 'select' && (
                      <Select
                        value={userAttributes[attr.field] as string || ""}
                        onValueChange={(value) => handleAttributeChange(attr.field, value)}
                      >
                        <SelectTrigger className="h-8">
                          <SelectValue placeholder={`Select ${attr.label.toLowerCase()}`} />
                        </SelectTrigger>
                        <SelectContent>
                          {attr.options?.map((option: string) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    
                    {attr.type === 'text' && (
                      <Input
                        id={attr.field}
                        className="h-8"
                        value={userAttributes[attr.field] as string || ""}
                        onChange={(e) => handleAttributeChange(attr.field, e.target.value)}
                        placeholder={attr.placeholder}
                      />
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Extra Information */}
        <div>
          <Label htmlFor="extraInfo" className="text-sm font-medium text-slate-700 mb-2 block">
            Any key details that affect price?
          </Label>
          <Textarea
            id="extraInfo"
            value={extraInfo}
            onChange={(e) => setExtraInfo(e.target.value)}
            placeholder="e.g., service record, warranty, defects, accidents, original purchase receipt..."
            className="resize-none"
            rows={3}
          />
          <p className="text-xs text-slate-500 mt-1">
            Mention any service history, damage, warranty details, or special features
          </p>
        </div>

        {/* Pricing Result */}
        {pricingResult && (
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-slate-900">Hybrid Pricing Analysis</h3>
              <Badge 
                variant={
                  pricingResult.confidence === 'green' || 
                  (typeof pricingResult.confidence === 'number' && pricingResult.confidence >= 0.8) 
                    ? "default" : "secondary"
                }
                className="flex items-center space-x-1"
              >
                {(pricingResult.confidence === 'green' || 
                  (typeof pricingResult.confidence === 'number' && pricingResult.confidence >= 0.8)) ? (
                  <CheckCircle className="w-3 h-3" />
                ) : (
                  <AlertCircle className="w-3 h-3" />
                )}
                <span>
                  {typeof pricingResult.confidence === 'string' 
                    ? pricingResult.confidence.toUpperCase()
                    : `${Math.round(pricingResult.confidence * 100)}%`} confidence
                </span>
              </Badge>
            </div>

            <div className="bg-slate-50 rounded-lg p-4 space-y-3">
              {/* Three pricing strategies */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 bg-blue-50 rounded-lg text-center">
                  <div className="text-xs text-blue-600 font-medium">⚡ Quick Sale</div>
                  <div className="text-lg font-bold text-blue-700">
                    ₹{pricingResult.quickPrice.toLocaleString()}
                  </div>
                  <div className="text-xs text-blue-600">1-2 days</div>
                </div>
                
                <div className="p-3 bg-green-50 rounded-lg text-center border-2 border-green-200">
                  <div className="text-xs text-green-600 font-medium">⚖️ Balanced</div>
                  <div className="text-lg font-bold text-green-700">
                    ₹{pricingResult.medianPrice.toLocaleString()}
                  </div>
                  <div className="text-xs text-green-600">~1 week</div>
                </div>
                
                <div className="p-3 bg-purple-50 rounded-lg text-center">
                  <div className="text-xs text-purple-600 font-medium">💰 Max Cash</div>
                  <div className="text-lg font-bold text-purple-700">
                    ₹{pricingResult.maxPrice.toLocaleString()}
                  </div>
                  <div className="text-xs text-purple-600">2-3 weeks</div>
                </div>
              </div>
              
              {/* Market analysis summary */}
              {pricingResult.marketComps && pricingResult.marketComps.length > 0 && (
                <div className="p-2 bg-white rounded border">
                  <div className="text-sm text-slate-600">
                    <strong>Market Analysis:</strong> {pricingResult.marketComps.length} comparables found
                    {pricingResult.blendWeight !== undefined && (
                      <span className="ml-2 text-xs">
                        ({Math.round(pricingResult.blendWeight * 100)}% market data, {Math.round((1 - pricingResult.blendWeight) * 100)}% depreciation)
                      </span>
                    )}
                  </div>
                  {pricingResult.sellingTimeEstimate && (
                    <div className="text-xs text-slate-500 mt-1">
                      💡 {pricingResult.sellingTimeEstimate}
                    </div>
                  )}
                </div>
              )}

              {pricingResult.appliedFactors.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-slate-700 mb-2 flex items-center">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Price Adjustments Applied
                  </h4>
                  <div className="space-y-1">
                    {pricingResult.appliedFactors.map((factor, index) => (
                      <div key={index} className="flex justify-between text-xs">
                        <span className="text-slate-600">{factor.description}</span>
                        <span className={`font-medium ${
                          factor.impact > 1 ? 'text-green-600' : 
                          factor.impact < 1 ? 'text-red-600' : 'text-slate-600'
                        }`}>
                          {factor.impact > 1 ? '+' : ''}{Math.round((factor.impact - 1) * 100)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {hasUnfilledCritical && (
                <div className="flex items-start space-x-2 text-xs text-amber-700 bg-amber-50 p-2 rounded">
                  <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span>
                    Fill in critical details above for more accurate pricing
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}