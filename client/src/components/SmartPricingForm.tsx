import { useState, useEffect } from "react";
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
  className?: string;
  // Auto-detected product info that will populate the form
  detectedBrand?: string;
  detectedModel?: string;
  detectedSpecs?: string;
}

export default function SmartPricingForm({
  category,
  basePrice,
  condition,
  aiConfidence,
  onPriceUpdate,
  className = "",
  detectedBrand = "",
  detectedModel = "",
  detectedSpecs = "",
}: SmartPricingFormProps) {
  const [userAttributes, setUserAttributes] = useState<Record<string, string | number>>({
    brand: detectedBrand,
    model: detectedModel,
  });
  const [extraInfo, setExtraInfo] = useState(detectedSpecs);
  const [pricingResult, setPricingResult] = useState<SmartPricingResult | null>(null);
  const { toast } = useToast();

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

  // Only recalculate pricing when user provides meaningful additional information
  useEffect(() => {
    // Don't auto-trigger pricing - only when user actually adds brand/model/extra info
    const hasUserInput = (userAttributes.brand && String(userAttributes.brand).length > 2) || 
                         (userAttributes.model && String(userAttributes.model).length > 2) || 
                         (extraInfo && extraInfo.length > 10);
    
    if (category && basePrice > 0 && hasUserInput) {
      const pricingData = {
        productName: `${category} item`,
        category,
        condition,
        brand: userAttributes.brand || '',
        model: userAttributes.model || '',
        additionalInfo: extraInfo || `Brand: ${userAttributes.brand}, Model: ${userAttributes.model}`,
      };
      
      console.log('🔍 User added details, recalculating pricing with:', pricingData);
      pricingMutation.mutate(pricingData);
    }
  }, [userAttributes.brand, userAttributes.model, extraInfo]); // Only watch user inputs, not basePrice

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

        {/* Auto-populated Extra info */}
        <div>
          <Label htmlFor="extraInfo" className="flex items-center gap-2">
            Additional Details
            {detectedSpecs && <Badge variant="secondary" className="text-xs">Auto-detected</Badge>}
          </Label>
          <Textarea
            id="extraInfo"
            placeholder="Add specific details to refine pricing (e.g., warranty, condition notes, accessories)..."
            value={extraInfo}
            className={detectedSpecs ? "border-blue-300 bg-blue-50" : ""}
            onChange={(e) => setExtraInfo(e.target.value)}
          />
          <p className="text-xs text-slate-500 mt-1">
            Only add details if you want to refine pricing - the initial AI analysis is already quite accurate
          </p>
        </div>

        {/* Pricing Results */}
        {pricingResult && (
          <div className="mt-6 p-4 bg-slate-50 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-slate-900">AI Pricing Suggestion</h4>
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
              <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-slate-900">Quick Sale</span>
                    <span className="font-bold text-green-600">₹{pricingResult.quickPrice?.toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-slate-500">Immediate liquidity (24-48 hours) - very aggressive</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onPriceUpdate(pricingResult.quickPrice || 0, pricingResult.confidenceScore || 0.7);
                    toast({
                      title: "Quick Sale pricing selected!",
                      description: `Price updated to ₹${pricingResult.quickPrice?.toLocaleString()} for immediate liquidity`,
                    });
                  }}
                  className="ml-3 text-xs"
                >
                  Use This
                </Button>
              </div>

              {/* Balanced Option - Recommended */}
              <div className="flex items-center justify-between p-3 border-2 border-purple-200 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-purple-700">Balanced</span>
                    <Badge variant="secondary" className="text-xs px-2 py-0">Recommended</Badge>
                    <span className="font-bold text-purple-900">₹{pricingResult.medianPrice?.toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-purple-600">Fair market value (~7 days) - balanced approach</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    onPriceUpdate(pricingResult.medianPrice || 0, pricingResult.confidenceScore || 0.7);
                    toast({
                      title: "Balanced pricing selected!",
                      description: `Price updated to ₹${pricingResult.medianPrice?.toLocaleString()} for balanced approach`,
                    });
                  }}
                  className="ml-3 text-xs flipbot-gradient"
                >
                  Use This
                </Button>
              </div>

              {/* Max Cash Option */}
              <div className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 transition-colors">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-medium text-slate-900">Max Cash</span>
                    <span className="font-bold text-orange-600">₹{pricingResult.maxPrice?.toLocaleString()}</span>
                  </div>
                  <p className="text-xs text-slate-500">Optimistic but possible (2-3 weeks) - patient seller</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    onPriceUpdate(pricingResult.maxPrice || 0, pricingResult.confidenceScore || 0.7);
                    toast({
                      title: "Max Cash pricing selected!",
                      description: `Price updated to ₹${pricingResult.maxPrice?.toLocaleString()} for patient selling approach`,
                    });
                  }}
                  className="ml-3 text-xs"
                >
                  Use This
                </Button>
              </div>
            </div>
            
            {pricingResult.appliedFactors && pricingResult.appliedFactors.length > 0 && (
              <div className="mt-3 text-xs text-slate-500 border-t pt-2">
                <strong>Analysis:</strong> {pricingResult.appliedFactors[0]?.description}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}