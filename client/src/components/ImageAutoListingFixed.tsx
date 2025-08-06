import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CloudUpload, Sparkles, Loader2, RotateCcw, Smartphone, Car, Laptop, Zap, Scissors, Save, Rocket } from "lucide-react";

import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ImageEnhancementService } from "@/lib/imageEnhancement";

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
  const [selectedPrice, setSelectedPrice] = useState<number>(0);
  const [selectedPriceType, setSelectedPriceType] = useState<string>('balanced');
  const [editableTitle, setEditableTitle] = useState<string>('');
  const [editableDescription, setEditableDescription] = useState<string>('');
  const [customPrice, setCustomPrice] = useState<string>('');
  const [isCustomPrice, setIsCustomPrice] = useState<boolean>(false);
  const [userDetails, setUserDetails] = useState({
    condition: 'good',
    storage: '',
    ram: '',
    year: '',
    mileage: '',
    additionalDetails: ''
  });
  const [isDragOver, setIsDragOver] = useState(false);
  const [autoEnhance, setAutoEnhance] = useState(true);
  const [enhanceUpscale, setEnhanceUpscale] = useState(true);
  const [enhanceBackground, setEnhanceBackground] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);

  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Initial image classification and listing generation
  const generateListingMutation = useMutation({
    mutationFn: async (files: File[]) => {
      // Step 1: Classify images
      const formData = new FormData();
      formData.append('image', files[0]);
      files.slice(1).forEach((file, index) => {
        formData.append(`additionalImage${index}`, file);
      });
      formData.append('condition', userDetails.condition);
      
      const classifyResponse = await apiRequest('POST', '/api/classify-image', formData);
      const classificationData = await classifyResponse.json();
      
      // Step 2: Generate initial listing
      return await generateListing(classificationData, userDetails);
    },
    onSuccess: (data) => {
      console.log('🎯 Complete listing generated:', data);
      setClassificationResult(data.classification);
      setListingData(data);
      setSelectedPrice(data.pricing.medianPrice); // Set initial price
      setEditableTitle(data.title || ''); // Initialize editable title
      setEditableDescription(data.description || ''); // Initialize editable description
      setCustomPrice(''); // Reset custom price
      setIsCustomPrice(false); // Reset custom price mode
      toast({
        title: "Listing Generated Successfully!",
        description: "Your listing is ready. Edit title, description, and choose your preferred price.",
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

  // Save draft mutation
  const saveDraftMutation = useMutation({
    mutationFn: async () => {
      if (!listingData) return;
      
      const draftPayload = {
        title: editableTitle || listingData.title,
        description: editableDescription || listingData.description,
        price: String(selectedPrice || listingData.pricing.medianPrice),
        imageUrl: listingData.imageUrl,
        category: listingData.category || 'general',
        condition: listingData.condition || 'good',
        status: 'draft',
        ...(listingData.brand && { brand: listingData.brand }),
        ...(listingData.model && { model: listingData.model }),
        pricingStrategy: selectedPriceType || 'balanced'
      };

      return await apiRequest('POST', '/api/listings', draftPayload);
    },
    onSuccess: () => {
      toast({
        title: "Draft Saved",
        description: "Your listing has been saved as a draft",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
    },
    onError: (error: any) => {
      toast({
        title: "Save Failed",
        description: error.message || "Failed to save draft",
        variant: "destructive",
      });
    }
  });

  // Post listing mutation 
  const postListingMutation = useMutation({
    mutationFn: async () => {
      if (!listingData) return;
      
      const priceValue = String(selectedPrice || listingData.pricing.medianPrice);
      const listingPayload = {
        title: editableTitle || listingData.title,
        description: editableDescription || listingData.description,
        price: priceValue,
        imageUrl: listingData.imageUrl,
        category: listingData.category || 'general',
        condition: listingData.condition || 'good',
        status: 'active',
        ...(listingData.brand && { brand: listingData.brand }),
        ...(listingData.model && { model: listingData.model }),
        pricingStrategy: selectedPriceType || 'balanced',
        medianPrice: String(listingData.pricing.medianPrice || priceValue),
        quickPrice: String(listingData.pricing.quickPrice || priceValue),
        maxPrice: String(listingData.pricing.maxPrice || priceValue)
      };

      return await apiRequest('POST', '/api/listings', listingPayload);
    },
    onSuccess: () => {
      toast({
        title: "Posted Successfully!",
        description: "Your listing has been posted to all platforms and is now visible in your dashboard",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/stats'] });
    },
    onError: (error: any) => {
      toast({
        title: "Posting Failed",
        description: error.message || "Failed to post listing",
        variant: "destructive",
      });
    }
  });

  // Real-time update mutation for when details change
  const updateListingMutation = useMutation({
    mutationFn: async (newDetails: typeof userDetails) => {
      if (!classificationResult) return null;
      return await generateListing(classificationResult, newDetails);
    },
    onSuccess: (data) => {
      if (data) {
        setListingData(data);
        setEditableTitle(data.title || ''); // Update editable title
        setEditableDescription(data.description || ''); // Update editable description
      }
    },
    onError: (error) => {
      console.error("Update failed:", error);
    },
  });

  // Helper function to generate listing
  const generateListing = async (classification: any, details: typeof userDetails) => {
    const copyData = {
      productName: classification.brand && classification.model 
        ? `${classification.brand} ${classification.model}`
        : classification.suggestions?.[0]?.title || 'Product',
      category: classification.category || 'general',
      condition: details.condition || 'good',
      image_url: classification.imageUrl
    };
    
    const copyResponse = await apiRequest('POST', '/api/generate-copy', copyData);
    const copyResult = await copyResponse.json();
    
    // Get pricing with user details
    const pricingData = {
      productName: copyData.productName,
      category: copyData.category,
      condition: copyData.condition,
      imageUrl: copyData.image_url,
      additionalInfo: [
        details.storage && `Storage: ${details.storage}`,
        details.ram && `RAM: ${details.ram}`,
        details.year && `Year: ${details.year}`,
        details.mileage && `Mileage: ${details.mileage}`,
        details.additionalDetails,
      ].filter(Boolean).join(", "),
      storage: details.storage,
      ram: details.ram,
      year: details.year,
      mileage: details.mileage
    };
    
    const pricingEndpoint = '/api/smart-pricing';
    const pricingPayload = pricingData;
    
    const pricingResponse = await apiRequest('POST', pricingEndpoint, pricingPayload);
    const pricingResult = await pricingResponse.json();
    
    return {
      classification,
      title: copyResult.titles?.[0] || copyData.productName,
      description: copyResult.description || 'Great product for sale',
      pricing: {
        quickPrice: pricingResult.quickPrice,
        medianPrice: pricingResult.medianPrice,
        maxPrice: pricingResult.maxPrice,
        confidence: pricingResult.confidence || 'amber',
        confidenceScore: pricingResult.confidenceScore || 0.7
      },
      imageUrl: classification.imageUrl,
      category: classification.category,
      brand: classification.brand,
      model: classification.model,
      condition: details.condition,
      userDetails: details
    };
  };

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

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;

    let filesToProcess = selectedFiles;

    // Auto-enhance images if enabled
    if (autoEnhance && (enhanceUpscale || enhanceBackground)) {
      setIsEnhancing(true);
      
      try {
        toast({
          title: "Enhancing Images",
          description: `${enhanceUpscale ? 'Upscaling' : ''}${enhanceUpscale && enhanceBackground ? ' and ' : ''}${enhanceBackground ? 'removing backgrounds' : ''} for better AI analysis...`,
        });

        const enhancedFiles = await Promise.all(
          selectedFiles.map(async (file) => {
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
        
        // Update preview URLs with enhanced images
        const enhancedUrls = enhancedFiles.map(file => URL.createObjectURL(file));
        setPreviewUrls(enhancedUrls);

        toast({
          title: "Enhancement Complete",
          description: "Images enhanced successfully. Generating listing...",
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

    generateListingMutation.mutate(filesToProcess);
  };

  // Handle detail changes with debounced auto-update
  const handleDetailChange = (field: string, value: string) => {
    const newDetails = { ...userDetails, [field]: value };
    setUserDetails(newDetails);
    
    // Auto-update listing after a short delay if we have classification data
    if (classificationResult && listingData) {
      setTimeout(() => {
        updateListingMutation.mutate(newDetails);
      }, 500);
    }
  };

  const clearFiles = () => {
    setSelectedFiles([]);
    setPreviewUrls([]);
    setClassificationResult(null);
    setListingData(null);
    setUserDetails({
      condition: 'good',
      storage: '',
      ram: '',
      year: '',
      mileage: '',
      additionalDetails: ''
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartOver = () => {
    clearFiles();
  };

  const handleSaveDraft = () => {
    saveDraftMutation.mutate();
  };

  const handlePostToMarketplace = () => {
    postListingMutation.mutate();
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
                    />
                  </div>
                  
                  <p className="text-xs text-slate-500">
                    Enhanced images improve AI analysis accuracy for better listings
                  </p>
                </div>
              )}
            </div>

            <Button
              onClick={handleUpload}
              disabled={generateListingMutation.isPending || isEnhancing}
              className="w-full mt-4"
              size="lg"
            >
              {isEnhancing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Enhancing Images...
                </>
              ) : generateListingMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating Smart Listing...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Smart Listing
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

  // Single-page interface with live details and listing
  if (listingData && classificationResult) {
    const category = classificationResult.category?.toLowerCase() || "";
    const isPhone = category.includes("phone") || category.includes("mobile");
    const isCar = category.includes("car") || category.includes("vehicle");
    const isLaptop = category.includes("laptop") || category.includes("computer");

    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Smart Listing Generator</h1>
            <p className="text-slate-600">Live pricing and copy updates as you modify details</p>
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
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Panel: Product Details & Controls */}
          <div className="space-y-4">
            <Card>
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  {isPhone && <Smartphone className="h-5 w-5" />}
                  {isCar && <Car className="h-5 w-5" />}
                  {isLaptop && <Laptop className="h-5 w-5" />}
                  Product Details
                  {updateListingMutation.isPending && (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                  )}
                </h3>
                
                {/* AI Recognition Results */}
                <div className="mb-6">
                  <h4 className="font-medium text-sm text-slate-600 mb-2">AI Detected:</h4>
                  <div className="flex flex-wrap gap-2">
                    {classificationResult.brand && (
                      <Badge variant="secondary">{classificationResult.brand}</Badge>
                    )}
                    {classificationResult.model && (
                      <Badge variant="secondary">{classificationResult.model}</Badge>
                    )}
                    <Badge variant="outline">{classificationResult.category}</Badge>
                  </div>
                </div>

                {/* Live Detail Inputs */}
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="condition">Condition</Label>
                    <Select 
                      value={userDetails.condition} 
                      onValueChange={(value) => handleDetailChange('condition', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="excellent">Excellent</SelectItem>
                        <SelectItem value="good">Good</SelectItem>
                        <SelectItem value="fair">Fair</SelectItem>
                        <SelectItem value="poor">Poor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Category-specific fields */}
                  {(isPhone || isLaptop) && (
                    <div>
                      <Label htmlFor="storage">Storage</Label>
                      <Input 
                        id="storage"
                        placeholder="e.g. 64GB, 256GB, 1TB"
                        value={userDetails.storage}
                        onChange={(e) => handleDetailChange('storage', e.target.value)}
                      />
                    </div>
                  )}

                  {isLaptop && (
                    <div>
                      <Label htmlFor="ram">RAM</Label>
                      <Input 
                        id="ram"
                        placeholder="e.g. 8GB, 16GB, 32GB"
                        value={userDetails.ram}
                        onChange={(e) => handleDetailChange('ram', e.target.value)}
                      />
                    </div>
                  )}

                  {isCar && (
                    <>
                      <div>
                        <Label htmlFor="year">Year</Label>
                        <Input 
                          id="year"
                          placeholder="e.g. 2018, 2020"
                          value={userDetails.year}
                          onChange={(e) => handleDetailChange('year', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="mileage">Mileage (km)</Label>
                        <Input 
                          id="mileage"
                          placeholder="e.g. 45000, 80000"
                          value={userDetails.mileage}
                          onChange={(e) => handleDetailChange('mileage', e.target.value)}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <Label htmlFor="additional">Additional Details</Label>
                    <Textarea 
                      id="additional"
                      placeholder="Any other important details..."
                      value={userDetails.additionalDetails}
                      onChange={(e) => handleDetailChange('additionalDetails', e.target.value)}
                      rows={3}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Panel: Live Listing Preview */}
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="text-center">
                    <h3 className="text-xl font-bold text-slate-900 mb-2">Generated Listing</h3>
                    <Badge variant="outline" className="bg-green-50 text-green-700">
                      <Sparkles className="w-3 h-3 mr-1" />
                      AI Optimized
                    </Badge>
                  </div>

                  {/* Product Image */}
                  <div className="relative">
                    <img
                      src={listingData.imageUrl}
                      alt="Product"
                      className="w-full h-48 object-cover rounded-lg border"
                    />
                  </div>

                  {/* Editable Title and Description */}
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="edit-title" className="text-sm font-medium text-slate-700">Title</Label>
                      <Input 
                        id="edit-title"
                        value={editableTitle}
                        onChange={(e) => setEditableTitle(e.target.value)}
                        className="mt-1 font-semibold"
                        placeholder="Enter listing title..."
                      />
                      <p className="text-xs text-slate-500 mt-1">Category: {listingData.category}</p>
                    </div>
                    
                    <div>
                      <Label htmlFor="edit-description" className="text-sm font-medium text-slate-700">Description</Label>
                      <Textarea 
                        id="edit-description"
                        value={editableDescription}
                        onChange={(e) => setEditableDescription(e.target.value)}
                        className="mt-1"
                        placeholder="Enter product description..."
                        rows={4}
                      />
                    </div>
                  </div>

                    {/* AI Price Recommendations */}
                    <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4">
                      <h4 className="font-semibold text-slate-900 mb-3 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-purple-600" />
                        AI Price Recommendations
                      </h4>
                      
                      <div className="grid grid-cols-3 gap-3 mb-4">
                        {/* Quick Sale */}
                        <button
                          onClick={() => {
                            setSelectedPrice(listingData.pricing.quickPrice);
                            setSelectedPriceType('quick');
                            setIsCustomPrice(false);
                          }}
                          className={`p-4 rounded-lg text-center transition-all ${
                            selectedPriceType === 'quick' && !isCustomPrice
                              ? 'bg-red-100 border-2 border-red-300 shadow-md' 
                              : 'bg-white border border-slate-200 hover:bg-red-50'
                          }`}
                        >
                          <div className="text-lg font-bold text-slate-900">₹{listingData.pricing.quickPrice?.toLocaleString()}</div>
                          <div className="text-sm text-slate-600 font-medium">Fast Cash</div>
                          <div className="text-xs text-red-600">Sell within 1-2 days</div>
                        </button>

                        {/* Market Price */}
                        <button
                          onClick={() => {
                            setSelectedPrice(listingData.pricing.medianPrice);
                            setSelectedPriceType('balanced');
                            setIsCustomPrice(false);
                          }}
                          className={`p-4 rounded-lg text-center transition-all ${
                            selectedPriceType === 'balanced' && !isCustomPrice
                              ? 'bg-blue-100 border-2 border-blue-300 shadow-md' 
                              : 'bg-white border border-slate-200 hover:bg-blue-50'
                          }`}
                        >
                          <div className="text-lg font-bold text-slate-900">₹{listingData.pricing.medianPrice?.toLocaleString()}</div>
                          <div className="text-sm text-slate-600 font-medium">Market Price</div>
                          <div className="text-xs text-blue-600">Sell within 3-5 days</div>
                        </button>

                        {/* Best Value */}
                        <button
                          onClick={() => {
                            setSelectedPrice(listingData.pricing.maxPrice);
                            setSelectedPriceType('max');
                            setIsCustomPrice(false);
                          }}
                          className={`p-4 rounded-lg text-center transition-all ${
                            selectedPriceType === 'max' && !isCustomPrice
                              ? 'bg-green-100 border-2 border-green-300 shadow-md' 
                              : 'bg-white border border-slate-200 hover:bg-green-50'
                          }`}
                        >
                          <div className="text-lg font-bold text-slate-900">₹{listingData.pricing.maxPrice?.toLocaleString()}</div>
                          <div className="text-sm text-slate-600 font-medium">Best Value</div>
                          <div className="text-xs text-green-600">Sell within 1-2 weeks</div>
                        </button>
                      </div>

                      <div className="text-center">
                        <div className="flex items-center justify-center gap-3">
                          <div className="text-2xl font-bold text-slate-900">
                            Selected: ₹{selectedPrice.toLocaleString()}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setIsCustomPrice(true);
                              setCustomPrice(selectedPrice.toString());
                              setSelectedPriceType('custom');
                            }}
                            className="text-xs"
                          >
                            Edit Price
                          </Button>
                        </div>
                        <p className="text-sm text-slate-600 mt-2">
                          {selectedPriceType === 'quick' && 'Fast Cash - Get money quickly, typically sells within 1-2 days'}
                          {selectedPriceType === 'balanced' && 'Market Price - Fair value pricing, typically sells within 3-5 days'}
                          {selectedPriceType === 'max' && 'Best Value - Maximum return on investment, may take 1-2 weeks to sell'}
                          {selectedPriceType === 'custom' && 'Custom Price - Your personalized pricing strategy'}
                        </p>
                        {isCustomPrice && (
                          <div className="mt-3 p-3 bg-slate-50 rounded-lg">
                            <Label htmlFor="custom-price-edit" className="text-sm font-medium text-slate-700 mb-2 block">
                              Edit Your Price
                            </Label>
                            <div className="flex items-center gap-2">
                              <span className="text-lg font-bold text-slate-700">₹</span>
                              <Input
                                id="custom-price-edit"
                                type="number"
                                value={customPrice}
                                onChange={(e) => {
                                  setCustomPrice(e.target.value);
                                  const price = parseInt(e.target.value) || 0;
                                  setSelectedPrice(price);
                                }}
                                placeholder="Enter amount..."
                                className="flex-1"
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setIsCustomPrice(false);
                                  setSelectedPriceType('balanced');
                                  setSelectedPrice(listingData.pricing.medianPrice);
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Set your own price based on condition, urgency, or market knowledge
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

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
                      onClick={handlePostToMarketplace}
                      disabled={postListingMutation.isPending}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                    >
                      {postListingMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : (
                        <Rocket className="w-4 h-4 mr-2" />
                      )}
                      Post to Platforms
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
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