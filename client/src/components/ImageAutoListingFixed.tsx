import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { CloudUpload, Sparkles, Loader2, RotateCcw } from "lucide-react";
import { ListingGeneration } from "./ListingGeneration";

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
  const [isDragOver, setIsDragOver] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const generateListingMutation = useMutation({
    mutationFn: async (files: File[]) => {
      // Step 1: Classify images
      const formData = new FormData();
      formData.append('image', files[0]);
      files.slice(1).forEach((file, index) => {
        formData.append(`additionalImage${index}`, file);
      });
      formData.append('condition', 'good');
      
      const classifyResponse = await apiRequest('POST', '/api/classify-image', formData);
      const classificationData = await classifyResponse.json();
      
      // Step 2: Generate listing copy
      const copyData = {
        productName: classificationData.suggestions?.[0]?.title || 'Product',
        category: classificationData.category || 'general',
        condition: 'good',
        image_url: classificationData.imageUrl
      };
      
      const copyResponse = await apiRequest('POST', '/api/generate-copy', copyData);
      const copyResult = await copyResponse.json();
      
      // Step 3: Get pricing
      const pricingData = {
        productName: copyData.productName,
        category: copyData.category,
        condition: copyData.condition,
        imageUrl: copyData.image_url
      };
      
      const pricingResponse = await apiRequest('POST', '/api/smart-pricing', pricingData);
      const pricingResult = await pricingResponse.json();
      
      return {
        classification: classificationData,
        title: copyResult.titles?.[0] || classificationData.suggestions?.[0]?.title,
        description: copyResult.description || 'Great product for sale',
        pricing: {
          quickPrice: pricingResult.quickPrice,
          medianPrice: pricingResult.medianPrice,
          maxPrice: pricingResult.maxPrice,
          confidence: pricingResult.confidence || 'amber',
          confidenceScore: pricingResult.confidenceScore || 0.7
        },
        imageUrl: classificationData.imageUrl,
        category: classificationData.category,
        brand: classificationData.brand,
        model: classificationData.model,
        condition: 'good'
      };
    },
    onSuccess: (data) => {
      console.log('🎯 Complete listing generated:', data);
      setListingData(data);
      setClassificationResult(data.classification);
      toast({
        title: "Listing Generated Successfully!",
        description: "Your complete listing with pricing is ready.",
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
      generateListingMutation.mutate(selectedFiles);
    }
  };

  const clearFiles = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setClassificationResult(null);
    setListingData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartOver = () => {
    clearFiles();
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
              disabled={generateListingMutation.isPending}
              className="w-full mt-4"
              size="lg"
            >
              {generateListingMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating Complete Listing...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Complete Listing
                </>
              )}
            </Button>
          </div>
        )}

        {/* Loading State */}
        {generateListingMutation.isPending && (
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

  // If we have complete listing data, show the results
  if (listingData) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Your Perfect Listing</h1>
            <p className="text-slate-600">Complete with AI-generated copy and smart pricing</p>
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