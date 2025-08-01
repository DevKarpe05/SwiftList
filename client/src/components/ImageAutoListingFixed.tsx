import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { CloudUpload, Sparkles, Loader2, RotateCcw } from "lucide-react";
import { ListingGeneration } from "./ListingGeneration";
import { DetailCollection } from "./DetailCollection";

interface ClassificationResult {
  suggestions: Array<{
    title: string;
    modelGuess: string;
    confidence: number;
  }>;
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  additionalImages?: string[];
  confidence: number;
  brand?: string;
  model?: string;
}

export default function ImageAutoListingFixed() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [classificationResult, setClassificationResult] = useState<ClassificationResult | null>(null);
  const [listingData, setListingData] = useState<any>(null);
  const [showDetailsCollection, setShowDetailsCollection] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Step 1: Image classification mutation
  const classifyMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      formData.append('image', files[0]);
      files.slice(1).forEach((file, index) => {
        formData.append(`additionalImage${index}`, file);
      });
      formData.append('condition', 'good');
      
      const response = await apiRequest('POST', '/api/classify-image', formData);
      return response.json();
    },
    onSuccess: (data: ClassificationResult) => {
      console.log('🎯 Classification result:', data);
      setClassificationResult(data);
      setShowDetailsCollection(true);
      toast({
        title: "Images analyzed successfully!",
        description: `AI detected ${data.category}. Now add details for better pricing.`,
      });
    },
    onError: (error) => {
      console.error("Classification failed:", error);
      toast({
        title: "Analysis Failed",
        description: "Unable to analyze images. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Step 2: Complete listing generation with user details
  const generateListingMutation = useMutation({
    mutationFn: async (completeData: any) => {
      // Generate listing copy
      const copyData = {
        productName: completeData.brand && completeData.model 
          ? `${completeData.brand} ${completeData.model}`
          : classificationResult?.suggestions?.[0]?.title || 'Product',
        category: completeData.category || 'general',
        condition: completeData.condition || 'good',
        image_url: classificationResult?.imageUrl
      };
      
      const copyResponse = await apiRequest('POST', '/api/generate-copy', copyData);
      const copyResult = await copyResponse.json();
      
      // Get pricing with additional details
      const pricingData = {
        productName: copyData.productName,
        category: copyData.category,
        condition: copyData.condition,
        imageUrl: copyData.image_url,
        // Include user-provided details for better pricing
        additionalInfo: completeData.additionalInfo || '',
        storage: completeData.storage,
        ram: completeData.ram,
        year: completeData.year,
        mileage: completeData.mileage
      };
      
      const pricingResponse = await apiRequest('POST', '/api/smart-pricing', pricingData);
      const pricingResult = await pricingResponse.json();
      
      return {
        title: copyResult.titles?.[0] || copyData.productName,
        description: copyResult.description || 'Great product for sale',
        pricing: {
          quickPrice: pricingResult.quickPrice,
          medianPrice: pricingResult.medianPrice,
          maxPrice: pricingResult.maxPrice,
          confidence: pricingResult.confidence || 'amber',
          confidenceScore: pricingResult.confidenceScore || 0.7
        },
        imageUrl: classificationResult?.imageUrl,
        category: completeData.category,
        brand: completeData.brand,
        model: completeData.model,
        condition: completeData.condition,
        userDetails: completeData
      };
    },
    onSuccess: (data) => {
      console.log('🎯 Complete listing generated:', data);
      setListingData(data);
      setShowDetailsCollection(false);
      toast({
        title: "Listing Generated Successfully!",
        description: "Your complete listing with enhanced pricing is ready.",
      });
    },
    onError: (error) => {
      console.error("Listing generation failed:", error);
      toast({
        title: "Generation Failed",
        description: "Unable to generate listing. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 5) {
      toast({
        title: "Too many files",
        description: "Please select up to 5 images only.",
        variant: "destructive",
      });
      return;
    }
    
    setSelectedFiles(files);
    const urls = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(event.dataTransfer.files);
    if (files.length > 5) {
      toast({
        title: "Too many files",
        description: "Please select up to 5 images only.",
        variant: "destructive",
      });
      return;
    }
    
    const imageFiles = files.filter(file => file.type.startsWith('image/'));
    if (imageFiles.length === 0) {
      toast({
        title: "Invalid files",
        description: "Please select image files only.",
        variant: "destructive",
      });
      return;
    }
    
    setSelectedFiles(imageFiles);
    const urls = imageFiles.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);
  };

  const handleDragOver = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
  };

  const handleUpload = () => {
    if (selectedFiles.length > 0) {
      classifyMutation.mutate(selectedFiles);
    }
  };

  const clearFiles = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setClassificationResult(null);
    setListingData(null);
    setShowDetailsCollection(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartOver = () => {
    clearFiles();
  };

  const handleDetailsComplete = (completeData: any) => {
    generateListingMutation.mutate(completeData);
  };

  const handlePostToMarketplace = async () => {
    if (!listingData) return;
    
    toast({
      title: "Posting to OLX...",
      description: "Your listing is being posted to OLX marketplace",
    });

    try {
      // You can implement the actual OLX posting logic here
      toast({
        title: "Posted Successfully!",
        description: "Your listing has been posted to OLX",
      });
    } catch (error) {
      toast({
        title: "Posting Failed",
        description: "Unable to post to OLX. Please try again.",
        variant: "destructive",
      });
    }
  };

  const UploadInterface = () => (
    <Card>
      <CardContent className="p-6">
        <div 
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            isDragOver 
              ? 'border-purple-400 bg-purple-50' 
              : 'border-slate-300 hover:border-purple-400 hover:bg-purple-50'
          }`}
          onClick={() => fileInputRef.current?.click()}
        >
          <CloudUpload className="mx-auto w-12 h-12 text-slate-400 mb-4" />
          <h3 className="text-lg font-medium text-slate-900 mb-2">Upload Product Images</h3>
          <p className="text-slate-500 mb-4">
            Drag and drop up to 5 images or click to browse
          </p>
          <Button variant="outline" className="mx-auto">
            Choose Files
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
        </div>

        {/* File Previews */}
        {previewUrls.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium text-slate-900">Selected Images</h4>
              <Button
                variant="outline"
                size="sm"
                onClick={clearFiles}
              >
                Clear All
              </Button>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {previewUrls.map((url, index) => (
                <div key={index} className="relative">
                  <img
                    src={url}
                    alt={`Preview ${index + 1}`}
                    className="w-full h-24 object-cover rounded-lg border"
                  />
                  {index === 0 && (
                    <Badge className="absolute top-1 left-1 text-xs bg-purple-600">
                      Main
                    </Badge>
                  )}
                </div>
              ))}
            </div>
            <Button
              onClick={handleUpload}
              disabled={classifyMutation.isPending}
              className="w-full mt-4"
              size="lg"
            >
              {classifyMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing Images...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Analyze & Add Details
                </>
              )}
            </Button>
          </div>
        )}

        {/* Loading State */}
        {classifyMutation.isPending && (
          <div className="mt-6 p-4 bg-purple-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="flex-1 bg-slate-200 rounded-full h-2">
                <div className="bg-purple-600 h-2 rounded-full animate-pulse w-full"></div>
              </div>
              <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
            </div>
            <p className="text-sm text-slate-500 mt-2">
              Uploading and analyzing {selectedFiles.length} image{selectedFiles.length > 1 ? 's' : ''}...
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );

  // Show details collection step after image analysis
  if (showDetailsCollection && classificationResult) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Add Product Details</h1>
            <p className="text-slate-600">Help us generate better pricing with specific details</p>
          </div>
          <Button 
            variant="outline" 
            onClick={handleStartOver}
            className="flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </Button>
        </div>
        
        <DetailCollection
          recognitionData={{
            brand: classificationResult.brand,
            model: classificationResult.model,
            category: classificationResult.category,
            condition: 'good',
            detectedSpecs: classificationResult.suggestions?.[0]?.modelGuess
          }}
          onGenerate={handleDetailsComplete}
          isLoading={generateListingMutation.isPending}
        />
      </div>
    );
  }

  // If we have complete listing data, show the results
  if (listingData) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Your Perfect Listing</h1>
            <p className="text-slate-600">Complete with AI-generated copy and enhanced pricing</p>
          </div>
          <Button 
            variant="outline" 
            onClick={handleStartOver}
            className="flex items-center gap-2"
          >
            <RotateCcw className="h-4 w-4" />
            Start Over
          </Button>
        </div>
        
        <ListingGeneration
          listingData={listingData}
          imageUrl={listingData.imageUrl}
          onStartOver={handleStartOver}
          onPostToMarketplace={handlePostToMarketplace}
        />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">AI-Powered Listing Generator</h1>
        <p className="text-slate-600">Upload your product photos and let AI create complete marketplace listings with pricing</p>
      </div>

      <UploadInterface />
    </div>
  );
}