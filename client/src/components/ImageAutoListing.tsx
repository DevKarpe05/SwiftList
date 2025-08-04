import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import { CloudUpload, Sparkles, Loader2, Zap, Save, Rocket, Scissors } from "lucide-react";
import { ProgressiveListingFlow } from "./ProgressiveListingFlow";
import SmartPricingForm from "./SmartPricingForm";
import { ImageEnhancementService } from "@/lib/imageEnhancement";


interface TitleSuggestion {
  title: string;
  modelGuess: string;
  confidence: number;
}

interface ClassificationResult {
  suggestions: TitleSuggestion[];
  description: string;
  price: number;
  category: string;
  imageUrl: string;
  additionalImages?: string[];
  confidence: number;
  // Auto-detected details
  brand?: string;
  model?: string;
  // Instant pricing tiers
  quickPrice?: number;
  medianPrice?: number;
  maxPrice?: number;
}

export default function ImageAutoListing() {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [classificationResult, setClassificationResult] = useState<ClassificationResult | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState<string>('');
  const [customTitle, setCustomTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [price, setPrice] = useState<number>(0);
  const [autoEnhance, setAutoEnhance] = useState(true);
  const [enhanceUpscale, setEnhanceUpscale] = useState(true);
  const [enhanceBackground, setEnhanceBackground] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const aiPrice = classificationResult?.medianPrice || classificationResult?.price || 0;

  const classifyMutation = useMutation({
    mutationFn: async (files: File[]) => {
      const formData = new FormData();
      // Add primary image (first file)
      formData.append('image', files[0]);
      // Add additional images
      files.slice(1).forEach((file, index) => {
        formData.append(`additionalImage${index}`, file);
      });
      formData.append('condition', 'good');
      
      const response = await apiRequest('POST', '/api/classify-image-fast', formData);
      return response.json();
    },
    onSuccess: (data: ClassificationResult) => {
      console.log('⚡ Fast classification result:', data);
      setClassificationResult(data);
      setDescription(data.description || '');
      setPrice(data.medianPrice || data.price || 0);
      
      const aiPriceValue = data.medianPrice || data.price || 0;
      toast({
        title: `${selectedFiles.length} image${selectedFiles.length > 1 ? 's' : ''} analyzed in seconds!`,
        description: `AI detected ${data.category} - ₹${aiPriceValue.toLocaleString()} estimated`,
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
        title: "Classification failed",
        description: error instanceof Error ? error.message : "Failed to analyze image",
        variant: "destructive",
      });
    },
  });

  const saveDraftMutation = useMutation({
    mutationFn: async (listingData: any) => {
      const response = await apiRequest('POST', '/api/listings', listingData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Draft saved successfully!",
        description: "Your listing has been saved as a draft.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
      resetForm();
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
        title: "Save failed",
        description: error instanceof Error ? error.message : "Failed to save listing",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = async (files: File[]) => {
    // Validate files
    const validFiles = files.filter(file => {
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: `${file.name} is not an image file`,
          variant: "destructive",
        });
        return false;
      }
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: `${file.name} is larger than 10MB`,
          variant: "destructive",
        });
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    // Limit to 5 images max
    let filesToProcess = validFiles.slice(0, 5);
    if (validFiles.length > 5) {
      toast({
        title: "Too many images",
        description: "Maximum 5 images allowed. Using first 5 images.",
        variant: "destructive",
      });
    }

    setSelectedFiles(filesToProcess);
    const urls = filesToProcess.map(file => URL.createObjectURL(file));
    setPreviewUrls(urls);

    // Auto-enhance images if enabled
    if (autoEnhance && (enhanceUpscale || enhanceBackground)) {
      setIsEnhancing(true);
      
      try {
        toast({
          title: "Enhancing Images",
          description: `${enhanceUpscale ? 'Upscaling' : ''}${enhanceUpscale && enhanceBackground ? ' and ' : ''}${enhanceBackground ? 'removing backgrounds' : ''} for better AI analysis...`,
        });

        const enhancedFiles = await Promise.all(
          filesToProcess.map(async (file) => {
            const result = await ImageEnhancementService.enhanceImage(file, {
              upscale: enhanceUpscale,
              removeBackground: enhanceBackground,
              targetWidth: 2048,
              targetHeight: 2048,
            });

            if (result.success && result.enhancedImage) {
              // Convert enhanced image URL back to file
              const enhancedFile = await ImageEnhancementService.urlToFile(
                result.enhancedImage, 
                `enhanced_${file.name}`
              );
              return enhancedFile;
            } else {
              console.warn(`Enhancement failed for ${file.name}:`, result.error);
              return file; // Fall back to original
            }
          })
        );

        filesToProcess = enhancedFiles;
        setSelectedFiles(enhancedFiles);
        
        // Update preview URLs with enhanced images
        const enhancedUrls = enhancedFiles.map(file => URL.createObjectURL(file));
        setPreviewUrls(enhancedUrls);

        toast({
          title: "Enhancement Complete",
          description: "Images enhanced successfully. Analyzing...",
        });
        
      } catch (error) {
        console.error('Enhancement error:', error);
        toast({
          title: "Enhancement Warning",
          description: "Some images couldn't be enhanced. Using originals.",
          variant: "destructive",
        });
      } finally {
        setIsEnhancing(false);
      }
    }
    
    // Start classification with processed files
    classifyMutation.mutate(filesToProcess);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(e.dataTransfer.files);
    handleFileSelect(files);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files) {
      handleFileSelect(Array.from(files));
    }
  };

  const resetForm = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setClassificationResult(null);
    setSelectedTitle("");
    setCustomTitle("");
    setDescription("");
    setPrice(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSaveDraft = () => {
    if (!classificationResult) return;

    const finalTitle = selectedTitle === 'custom' ? customTitle : 
      classificationResult.suggestions.find((_, index) => selectedTitle === `suggestion${index + 1}`)?.title || '';

    const listingData = {
      title: finalTitle,
      description,
      price,
      imageUrl: classificationResult.imageUrl,
      additionalImages: classificationResult.additionalImages || [],
      category: classificationResult.category,
      condition: 'good',
      isVerified: classificationResult.confidence >= 0.8,
      titleSuggestions: classificationResult.suggestions.map((suggestion, index) => ({
        title: suggestion.title,
        confidence: suggestion.confidence,
        isSelected: selectedTitle === `suggestion${index + 1}`,
      })),
    };

    saveDraftMutation.mutate(listingData);
  };

  const handlePostListing = () => {
    handleSaveDraft(); // For now, posting is the same as saving
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8">
      {/* Upload Area */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-xl font-semibold text-slate-900 mb-4">Upload Product Photo</h2>
          
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center upload-area cursor-pointer transition-all ${
              isDragOver ? 'border-purple-500 bg-purple-50' : 'border-slate-300'
            }`}
            onDrop={handleDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleInputChange}
              className="hidden"
            />
            
            {previewUrls.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {previewUrls.map((url, index) => (
                    <div key={index} className="relative">
                      <img 
                        src={url} 
                        alt={`Preview ${index + 1}`} 
                        className="w-full h-32 object-cover rounded-lg border border-slate-200"
                      />
                      {index === 0 && (
                        <div className="absolute top-2 left-2 bg-purple-600 text-white text-xs px-2 py-1 rounded">
                          Main
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      resetForm();
                    }}
                  >
                    Clear All
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    Add More
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="mx-auto w-12 h-12 bg-slate-100 rounded-lg flex items-center justify-center mb-4">
                  <CloudUpload className="w-6 h-6 text-slate-500" />
                </div>
                <p className="text-lg font-medium text-slate-900 mb-2">Drop your images here</p>
                <p className="text-sm text-slate-500 mb-4">or click to browse files</p>
                <Button className="flipbot-gradient">
                  Choose Images
                </Button>
                <p className="text-xs text-slate-400 mt-2">Up to 5 images • PNG, JPG, WEBP • 10MB each</p>
              </>
            )}
          </div>

          {/* Enhancement Options */}
          <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Zap className="w-4 h-4 text-blue-600" />
                <Label className="text-sm font-medium text-slate-700">Auto-Enhance Images</Label>
              </div>
              <Switch
                checked={autoEnhance}
                onCheckedChange={setAutoEnhance}
              />
            </div>
            
            {autoEnhance && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Zap className="w-3 h-3 text-purple-600" />
                    <Label className="text-xs text-slate-600">Upscale to 2048x2048</Label>
                  </div>
                  <Switch
                    checked={enhanceUpscale}
                    onCheckedChange={setEnhanceUpscale}
                    size="sm"
                  />
                </div>
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Scissors className="w-3 h-3 text-green-600" />
                    <Label className="text-xs text-slate-600">Remove Background</Label>
                  </div>
                  <Switch
                    checked={enhanceBackground}
                    onCheckedChange={setEnhanceBackground}
                    size="sm"
                  />
                </div>
                
                <p className="text-xs text-slate-500">
                  Enhanced images improve AI analysis accuracy for better listings
                </p>
              </div>
            )}
          </div>

          {/* Upload Progress */}
          {(classifyMutation.isPending || isEnhancing) && (
            <div className="mt-4">
              <div className="flex items-center space-x-3">
                <div className="flex-1 bg-slate-200 rounded-full h-2">
                  <div className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full animate-pulse transition-all duration-500" style={{width: '75%'}}></div>
                </div>
                <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
              </div>
              <p className="text-sm text-slate-500 mt-2">
                {isEnhancing 
                  ? "Enhancing images for better AI analysis..." 
                  : "AI scanning product details • Estimated time: 10-15 seconds"
                }
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Results Panel */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-2 mb-4">
            <h2 className="text-xl font-semibold text-slate-900">AI Analysis Results</h2>
            <Badge variant="secondary" className="bg-pink-100 text-pink-700">
              <Sparkles className="w-3 h-3 mr-1" />
              AI Powered
            </Badge>
          </div>

          {!classificationResult ? (
            <div className="text-center py-12">
              <div className="mx-auto w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <Sparkles className="w-8 h-8 text-slate-400" />
              </div>
              <h3 className="text-lg font-medium text-slate-900 mb-2">Upload images to get started</h3>
              <p className="text-slate-500">Our AI will analyze your product from multiple angles and generate optimized listings.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Title Suggestions */}
              <div>
                <Label className="text-sm font-medium text-slate-700 mb-3 block">
                  Choose a title (AI Suggestions)
                </Label>
                <RadioGroup value={selectedTitle} onValueChange={setSelectedTitle}>
                  {classificationResult.suggestions.map((suggestion, index) => (
                    <div key={index} className="flex items-start space-x-3 p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
                      <RadioGroupItem value={`suggestion${index + 1}`} className="mt-1" />
                      <div className="flex-1">
                        <div className="font-medium text-slate-900">{suggestion.title}</div>
                        <div className="text-xs text-slate-500">
                          Confidence: <span className="font-medium">{suggestion.confidence}%</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-start space-x-3 p-3 border border-slate-200 rounded-lg hover:bg-slate-50">
                    <RadioGroupItem value="custom" className="mt-1" />
                    <div className="flex-1">
                      <div className="font-medium text-slate-900 mb-2">Custom Title</div>
                      {selectedTitle === 'custom' && (
                        <Input
                          placeholder="Enter your own title..."
                          value={customTitle}
                          onChange={(e) => setCustomTitle(e.target.value)}
                          className="text-sm"
                        />
                      )}
                    </div>
                  </div>
                </RadioGroup>
              </div>



              {/* Description */}
              <div>
                <Label htmlFor="description" className="text-sm font-medium text-slate-700 mb-2 block">
                  Description
                </Label>
                <Textarea
                  id="description"
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="AI-generated description will appear here..."
                  className="text-sm"
                />
              </div>

              {/* Price */}
              <div>
                <Label htmlFor="price" className="text-sm font-medium text-slate-700 mb-2 block">
                  Price (₹)
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-500">₹</span>
                  <Input
                    id="price"
                    type="number"
                    value={price}
                    onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    className="pl-8"
                  />
                </div>
                {classificationResult.confidence >= 0.8 && (
                  <div className="flex items-center space-x-2 mt-2">
                    <span className="text-xs text-slate-500">
                      AI Estimated Range: ₹{Math.round(price * 0.9).toLocaleString()} - ₹{Math.round(price * 1.1).toLocaleString()}
                    </span>
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                      <Sparkles className="w-3 h-3 mr-1" />
                      FlipBot Verified
                    </Badge>
                  </div>
                )}
              </div>

              {/* Smart Pricing Form */}
              <SmartPricingForm
                category={classificationResult.category}
                basePrice={price}
                condition="good"
                aiConfidence={classificationResult.confidence * 100}
                onPriceUpdate={(newPrice: number, confidence: number) => {
                  if (newPrice !== undefined && newPrice !== null && newPrice > 0) {
                    console.log('💰 Price updated from SmartPricing:', newPrice);
                    setPrice(newPrice);
                  } else {
                    console.warn('Received invalid price from SmartPricingForm:', newPrice);
                  }
                }}
                onDescriptionUpdate={(newDescription: string) => {
                  setDescription(newDescription);
                }}
                originalDescription={description}
                className="mt-4"
                detectedBrand={classificationResult.brand}
                detectedModel={classificationResult.model}
                detectedSpecs={''}  // Remove specifications property for now
              />

              {/* Action Buttons */}
              <div className="flex space-x-3">
                <Button 
                  onClick={handleSaveDraft}
                  disabled={saveDraftMutation.isPending}
                  className="flex-1"
                  variant="outline"
                >
                  {saveDraftMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4 mr-2" />
                  )}
                  Save Draft
                </Button>
                <Button 
                  onClick={handlePostListing}
                  disabled={saveDraftMutation.isPending}
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                >
                  {saveDraftMutation.isPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Rocket className="w-4 h-4 mr-2" />
                  )}
                  Post to Platforms
                </Button>
              </div>
            </div>
          )}


        </CardContent>
      </Card>
    </div>
  );
}
