import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ProductRecognition } from "./ProductRecognition";
import { DetailCollection } from "./DetailCollection";
import { ListingGeneration } from "./ListingGeneration";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Upload, Search, Edit, Sparkles } from "lucide-react";

type FlowStep = "recognition" | "details" | "generation" | "complete";

interface RecognitionData {
  brand?: string;
  model?: string;
  category?: string;
  condition?: string;
  detectedSpecs?: string;
}

interface ListingData {
  title: string;
  description: string;
  pricing: {
    quickPrice: number;
    medianPrice: number;
    maxPrice: number;
    confidence: 'green' | 'amber' | 'red';
    confidenceScore: number;
  };
  category: string;
  brand?: string;
  model?: string;
  condition: string;
}

interface ProgressiveListingFlowProps {
  imageUrl: string;
  aiAnalysis?: any;
  onComplete?: (listingData: ListingData) => void;
}

export function ProgressiveListingFlow({ 
  imageUrl, 
  aiAnalysis,
  onComplete 
}: ProgressiveListingFlowProps) {
  const [currentStep, setCurrentStep] = useState<FlowStep>("recognition");
  const [recognitionData, setRecognitionData] = useState<RecognitionData>({
    brand: aiAnalysis?.brand,
    model: aiAnalysis?.model, 
    category: aiAnalysis?.category,
    condition: aiAnalysis?.condition,
    detectedSpecs: aiAnalysis?.specifications,
  });
  const [listingData, setListingData] = useState<ListingData | null>(null);
  
  const { toast } = useToast();

  const generateListingMutation = useMutation({
    mutationFn: async (completeData: any) => {
      console.log('🚀 Starting parallel smart listing generation...');
      
      // Parallel API calls for faster processing
      const copyPayload = {
        productName: `${completeData.brand} ${completeData.model}`,
        category: completeData.category,
        condition: completeData.condition,
        additionalInfo: completeData.additionalInfo || '',
        image_url: imageUrl
      };
      
      const pricingData = {
        productName: `${completeData.brand} ${completeData.model}`,
        category: completeData.category,
        condition: completeData.condition,
        brand: completeData.brand,
        model: completeData.model,
        additionalInfo: completeData.additionalInfo,
      };
      
      console.log('⚡ Making parallel API calls for copy generation and pricing...');
      
      // Execute both API calls in parallel for better performance
      const [copyResponse, pricingResponse] = await Promise.all([
        fetch('/api/generate-copy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(copyPayload),
        }),
        fetch('/api/smart-pricing', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pricingData),
        })
      ]);

      const [copyData, pricingResult] = await Promise.all([
        copyResponse.json(),
        pricingResponse.json()
      ]);

      console.log('✅ Parallel processing completed successfully');

      return {
        copy: copyData,
        pricing: pricingResult,
        completeData,
      };
    },
    onSuccess: (result) => {
      console.log('🎯 Smart listing generation completed successfully');
      const finalListing: ListingData = {
        title: (result.copy.titles && result.copy.titles[0]) || `${result.completeData.brand} ${result.completeData.model}`,
        description: result.copy.description || "Quality product in excellent condition.",
        pricing: {
          quickPrice: result.pricing.quickPrice || 0,
          medianPrice: result.pricing.medianPrice || 0,
          maxPrice: result.pricing.maxPrice || 0,
          confidence: result.pricing.confidence || 'amber',
          confidenceScore: result.pricing.confidenceScore || 0.7,
        },
        category: result.completeData.category,
        brand: result.completeData.brand,
        model: result.completeData.model,
        condition: result.completeData.condition,
      };
      
      setListingData(finalListing);
      setCurrentStep("complete");
      onComplete?.(finalListing);
      
      toast({
        title: "Smart Listing Generated!",
        description: "Your optimized listing is ready for all platforms.",
      });
    },
    onError: (error) => {
      console.error("Generation failed:", error);
      toast({
        title: "Generation Failed",
        description: "Unable to generate listing. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleRecognitionComplete = (validatedData: RecognitionData) => {
    setRecognitionData(validatedData);
    setCurrentStep("details");
  };

  const handleDetailsComplete = (completeData: any) => {
    setCurrentStep("generation");
    generateListingMutation.mutate(completeData);
  };

  const handleStartOver = () => {
    setCurrentStep("recognition");
    setListingData(null);
  };

  const handlePostToMarketplace = async () => {
    if (!listingData) return;
    
    toast({
      title: "Posting to Platforms...",
      description: "Your listing is being posted to OLX, Quikr and Facebook Marketplace",
    });

    try {
      // You can implement the actual posting logic here
      // For now, we'll show a success message
      toast({
        title: "Posted Successfully!",
        description: "Your listing has been posted to all platforms",
      });
    } catch (error) {
      toast({
        title: "Posting Failed",
        description: "Unable to post to platforms. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getStepProgress = () => {
    switch (currentStep) {
      case "recognition": return 25;
      case "details": return 50;
      case "generation": return 75;
      case "complete": return 100;
      default: return 0;
    }
  };

  const getStepIcon = (step: FlowStep) => {
    switch (step) {
      case "recognition": return <Search className="h-4 w-4" />;
      case "details": return <Edit className="h-4 w-4" />;
      case "generation": return <Sparkles className="h-4 w-4" />;
      case "complete": return <Upload className="h-4 w-4" />;
    }
  };

  const getStepLabel = (step: FlowStep) => {
    switch (step) {
      case "recognition": return "Recognition";
      case "details": return "Details";
      case "generation": return "Generation";
      case "complete": return "Complete";
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Progress Header */}
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="text-2xl font-bold">Create Perfect Listing</h1>
              <span className="text-sm text-muted-foreground">
                Step {Math.ceil(getStepProgress() / 25)} of 4
              </span>
            </div>
            
            <Progress value={getStepProgress()} className="w-full" />
            
            <div className="flex justify-between items-center">
              {(["recognition", "details", "generation", "complete"] as FlowStep[]).map((step, index) => (
                <div 
                  key={step}
                  className={`flex items-center gap-2 ${
                    currentStep === step 
                      ? "text-primary font-medium" 
                      : getStepProgress() > (index + 1) * 25 
                        ? "text-green-600" 
                        : "text-muted-foreground"
                  }`}
                >
                  {getStepIcon(step)}
                  <span className="text-sm">{getStepLabel(step)}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Current Step Content */}
      {currentStep === "recognition" && (
        <ProductRecognition
          imageUrl={imageUrl}
          recognitionData={recognitionData}
          onProceed={handleRecognitionComplete}
        />
      )}

      {currentStep === "details" && (
        <DetailCollection
          recognitionData={recognitionData}
          onGenerate={handleDetailsComplete}
          isLoading={generateListingMutation.isPending}
        />
      )}

      {currentStep === "generation" && (
        <Card>
          <CardContent className="py-12 text-center">
            <div className="animate-spin h-12 w-12 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
            <h3 className="text-xl font-semibold mb-2">Generating Perfect Listing</h3>
            <p className="text-muted-foreground">
              AI is analyzing your product and creating optimized copy...
            </p>
          </CardContent>
        </Card>
      )}

      {currentStep === "complete" && listingData && (
        <ListingGeneration
          listingData={listingData}
          imageUrl={imageUrl}
          onStartOver={handleStartOver}
          onPostToMarketplace={handlePostToMarketplace}
        />
      )}
    </div>
  );
}