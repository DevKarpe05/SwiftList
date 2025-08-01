import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { apiRequest } from "@/lib/queryClient";
import { CloudUpload, Sparkles, Loader2, RotateCcw, Copy, ExternalLink, Check, TrendingUp } from "lucide-react";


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
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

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
      console.log('🎯 Progressive Flow: Classification result:', data);
      setClassificationResult(data);
      toast({
        title: "Images analyzed successfully!",
        description: `AI detected ${data.category}`,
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
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleStartOver = () => {
    clearFiles();
  };

  const copyToClipboard = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast({
        title: "Copied!",
        description: `${field} copied to clipboard`,
      });
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Please copy manually",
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
                  Start AI Analysis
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

  // Single-screen interface - show results immediately
  if (classificationResult) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">AI Analysis Complete</h1>
            <p className="text-slate-600">Your optimized listing is ready</p>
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
        
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Left Column - Image and Recognition */}
          <div className="space-y-6">
            {/* Product Image */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-purple-600" />
                  Product Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <img
                    src={classificationResult.imageUrl}
                    alt="Product"
                    className="w-full h-64 object-cover rounded-lg border"
                  />
                  
                  {/* AI Detection Results */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-lg">
                      <p className="text-sm text-slate-600">Category</p>
                      <p className="font-medium">{classificationResult.category}</p>
                    </div>
                    {classificationResult.brand && (
                      <div className="p-3 bg-slate-50 rounded-lg">
                        <p className="text-sm text-slate-600">Brand</p>
                        <p className="font-medium">{classificationResult.brand}</p>
                      </div>
                    )}
                    {classificationResult.model && (
                      <div className="p-3 bg-slate-50 rounded-lg col-span-2">
                        <p className="text-sm text-slate-600">Model</p>
                        <p className="font-medium">{classificationResult.model}</p>
                      </div>
                    )}
                  </div>
                  
                  <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                    High Confidence Detection
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Quick Pricing */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-green-600" />
                  AI Pricing Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="p-4 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg">
                    <div className="text-center">
                      <p className="text-sm text-slate-600 mb-2">Estimated Value</p>
                      <p className="text-3xl font-bold text-slate-900">₹{classificationResult.price?.toLocaleString()}</p>
                      <Badge variant="outline" className="mt-2 bg-green-50 text-green-700 border-green-200">
                        High Confidence
                      </Badge>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2 text-sm">
                    <div className="text-center p-2 bg-red-50 rounded">
                      <p className="text-red-700 font-medium">Quick Sale</p>
                      <p className="text-red-800">₹{Math.round((classificationResult.price || 0) * 0.85).toLocaleString()}</p>
                    </div>
                    <div className="text-center p-2 bg-green-50 rounded">
                      <p className="text-green-700 font-medium">Balanced</p>
                      <p className="text-green-800">₹{(classificationResult.price || 0).toLocaleString()}</p>
                    </div>
                    <div className="text-center p-2 bg-blue-50 rounded">
                      <p className="text-blue-700 font-medium">Max Value</p>
                      <p className="text-blue-800">₹{Math.round((classificationResult.price || 0) * 1.15).toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Generated Content */}
          <div className="space-y-6">
            {/* Title Suggestions */}
            <Card>
              <CardHeader>
                <CardTitle>Title Suggestions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {classificationResult.suggestions.map((suggestion, index) => (
                  <div 
                    key={index}
                    className="p-3 border rounded-lg hover:bg-slate-50 cursor-pointer group"
                    onClick={() => copyToClipboard(suggestion.title, 'Title')}
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-slate-900 flex-1">
                        {suggestion.title}
                      </h4>
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Badge variant="outline" className="text-xs">
                          {Math.round(suggestion.confidence * 100)}% match
                        </Badge>
                        {copiedField === 'Title' ? 
                          <Check className="h-4 w-4 text-green-600" /> : 
                          <Copy className="h-4 w-4 text-slate-400" />
                        }
                      </div>
                    </div>
                    <p className="text-sm text-slate-600 mt-1">{suggestion.modelGuess}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Description */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  AI-Generated Description
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(classificationResult.description, 'Description')}
                    className="flex items-center gap-1"
                  >
                    {copiedField === 'Description' ? 
                      <Check className="h-4 w-4 text-green-600" /> : 
                      <Copy className="h-4 w-4" />
                    }
                    Copy
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="prose prose-sm max-w-none">
                  <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                    {classificationResult.description}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <div className="flex gap-3">
              <Button className="flex-1" size="lg">
                <ExternalLink className="h-4 w-4 mr-2" />
                Post to OLX
              </Button>
              <Button variant="outline" className="flex-1" size="lg">
                Save Draft
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center mb-6">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">AI-Powered Listing Generator</h1>
        <p className="text-slate-600">Upload your product photos and let AI create perfect marketplace listings</p>
      </div>

      <UploadInterface />
    </div>
  );
}