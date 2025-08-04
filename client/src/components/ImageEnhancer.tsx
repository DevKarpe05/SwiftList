import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Upload, Download, Zap, Scissors, Sparkles, Image as ImageIcon } from 'lucide-react';

interface EnhancementResult {
  success: boolean;
  message: string;
  originalImage: string;
  enhancedImage: string;
  enhancedFilename: string;
  dimensions?: { width: number; height: number };
  enhancements?: string[];
  transparencyHandling?: string;
}

export function ImageEnhancer() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<EnhancementResult | null>(null);
  const [progress, setProgress] = useState(0);
  const [activeTab, setActiveTab] = useState('upscale');

  // Upscaling options
  const [targetWidth, setTargetWidth] = useState<number>(800);
  const [targetHeight, setTargetHeight] = useState<number>(600);

  // Background removal options
  const [transparencyHandling, setTransparencyHandling] = useState('return_input_if_non_opaque');

  // Combined options
  const [removeBackground, setRemoveBackground] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 30 * 1024 * 1024) { // 30MB limit
        toast({
          title: "File too large",
          description: "Please select an image smaller than 30MB",
          variant: "destructive"
        });
        return;
      }

      if (!file.type.match(/image\/(jpeg|jpg|png|webp)/)) {
        toast({
          title: "Invalid file type",
          description: "Please select a JPEG, PNG, or WebP image",
          variant: "destructive"
        });
        return;
      }

      setSelectedFile(file);
      setResult(null);

      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewUrl(e.target?.result as string);
      };
      reader.readAsDataURL(file);

      // Auto-set optimal dimensions based on image
      const img = new Image();
      img.onload = () => {
        const optimalWidth = Math.min(img.width * 2, 4096);
        const optimalHeight = Math.min(img.height * 2, 4096);
        setTargetWidth(optimalWidth);
        setTargetHeight(optimalHeight);
      };
      img.src = URL.createObjectURL(file);
    }
  };

  const simulateProgress = () => {
    setProgress(0);
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + Math.random() * 15;
      });
    }, 500);
    return interval;
  };

  const handleEnhancement = async (endpoint: string, formData: FormData) => {
    try {
      setIsProcessing(true);
      const progressInterval = simulateProgress();

      const response = await fetch(`/api/enhance/${endpoint}`, {
        method: 'POST',
        body: formData,
      });

      clearInterval(progressInterval);
      setProgress(100);

      const data = await response.json();

      if (data.success) {
        setResult(data);
        toast({
          title: "Enhancement complete",
          description: data.message,
        });
      } else {
        throw new Error(data.message);
      }
    } catch (error) {
      console.error('Enhancement error:', error);
      toast({
        title: "Enhancement failed",
        description: error instanceof Error ? error.message : "Failed to enhance image",
        variant: "destructive"
      });
    } finally {
      setIsProcessing(false);
      setTimeout(() => setProgress(0), 1000);
    }
  };

  const handleUpscale = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('image', selectedFile);
    formData.append('targetWidth', targetWidth.toString());
    formData.append('targetHeight', targetHeight.toString());

    await handleEnhancement('upscale', formData);
  };

  const handleRemoveBackground = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('image', selectedFile);
    formData.append('transparencyHandling', transparencyHandling);

    await handleEnhancement('remove-background', formData);
  };

  const handleCombo = async () => {
    if (!selectedFile) return;

    const formData = new FormData();
    formData.append('image', selectedFile);
    formData.append('targetWidth', targetWidth.toString());
    formData.append('targetHeight', targetHeight.toString());
    formData.append('removeBackground', removeBackground.toString());

    await handleEnhancement('combo', formData);
  };

  const downloadImage = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setResult(null);
    setProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Image Enhancer</h1>
        <p className="text-gray-600">Upscale and remove backgrounds from your product images using AI</p>
      </div>

      {/* File Upload */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="w-5 h-5" />
            Upload Image
          </CardTitle>
          <CardDescription>
            Select an image to enhance (JPEG, PNG, WebP - max 30MB)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              onChange={handleFileSelect}
              className="cursor-pointer"
            />
            
            {previewUrl && (
              <div className="flex justify-center">
                <img 
                  src={previewUrl} 
                  alt="Preview" 
                  className="max-w-xs max-h-48 object-contain border rounded-lg"
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Enhancement Options */}
      {selectedFile && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              Enhancement Options
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="upscale" className="flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Upscale
                </TabsTrigger>
                <TabsTrigger value="background" className="flex items-center gap-2">
                  <Scissors className="w-4 h-4" />
                  Remove Background
                </TabsTrigger>
                <TabsTrigger value="combo" className="flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  Combined
                </TabsTrigger>
              </TabsList>

              <TabsContent value="upscale" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="width">Target Width (px)</Label>
                    <Input
                      id="width"
                      type="number"
                      value={targetWidth}
                      onChange={(e) => setTargetWidth(parseInt(e.target.value) || 800)}
                      min={1}
                      max={4096}
                    />
                  </div>
                  <div>
                    <Label htmlFor="height">Target Height (px)</Label>
                    <Input
                      id="height"
                      type="number"
                      value={targetHeight}
                      onChange={(e) => setTargetHeight(parseInt(e.target.value) || 600)}
                      min={1}
                      max={4096}
                    />
                  </div>
                </div>
                <Alert>
                  <AlertDescription>
                    Upscaling will enhance image quality and increase resolution. Maximum dimensions: 4096x4096 pixels.
                  </AlertDescription>
                </Alert>
                <Button 
                  onClick={handleUpscale} 
                  disabled={isProcessing}
                  className="w-full"
                >
                  {isProcessing ? 'Upscaling...' : 'Upscale Image'}
                </Button>
              </TabsContent>

              <TabsContent value="background" className="space-y-4 mt-4">
                <div>
                  <Label>Transparency Handling</Label>
                  <select 
                    value={transparencyHandling}
                    onChange={(e) => setTransparencyHandling(e.target.value)}
                    className="w-full mt-1 p-2 border rounded-md"
                  >
                    <option value="return_input_if_non_opaque">
                      Return original if already transparent
                    </option>
                    <option value="discard_alpha_layer">
                      Remove existing transparency first
                    </option>
                  </select>
                </div>
                <Alert>
                  <AlertDescription>
                    Background removal will create a transparent PNG with the subject isolated.
                  </AlertDescription>
                </Alert>
                <Button 
                  onClick={handleRemoveBackground} 
                  disabled={isProcessing}
                  className="w-full"
                >
                  {isProcessing ? 'Removing Background...' : 'Remove Background'}
                </Button>
              </TabsContent>

              <TabsContent value="combo" className="space-y-4 mt-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="remove-bg"
                    checked={removeBackground}
                    onCheckedChange={setRemoveBackground}
                  />
                  <Label htmlFor="remove-bg">Remove background first</Label>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="combo-width">Target Width (px)</Label>
                    <Input
                      id="combo-width"
                      type="number"
                      value={targetWidth}
                      onChange={(e) => setTargetWidth(parseInt(e.target.value) || 800)}
                      min={1}
                      max={4096}
                    />
                  </div>
                  <div>
                    <Label htmlFor="combo-height">Target Height (px)</Label>
                    <Input
                      id="combo-height"
                      type="number"
                      value={targetHeight}
                      onChange={(e) => setTargetHeight(parseInt(e.target.value) || 600)}
                      min={1}
                      max={4096}
                    />
                  </div>
                </div>
                
                <Alert>
                  <AlertDescription>
                    Combined processing will {removeBackground ? 'remove the background and then ' : ''}upscale your image for maximum quality.
                  </AlertDescription>
                </Alert>
                
                <Button 
                  onClick={handleCombo} 
                  disabled={isProcessing}
                  className="w-full"
                >
                  {isProcessing ? 'Enhancing...' : `Enhance Image${removeBackground ? ' (Remove BG + Upscale)' : ' (Upscale)'}`}
                </Button>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Progress */}
      {isProcessing && (
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Processing...</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Results */}
      {result && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-600">
              <Sparkles className="w-5 h-5" />
              Enhancement Complete
            </CardTitle>
            <CardDescription>{result.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium mb-2">Original Image</h4>
                <img 
                  src={previewUrl} 
                  alt="Original" 
                  className="w-full max-h-64 object-contain border rounded-lg"
                />
              </div>
              <div>
                <h4 className="font-medium mb-2">Enhanced Image</h4>
                <img 
                  src={result.enhancedImage} 
                  alt="Enhanced" 
                  className="w-full max-h-64 object-contain border rounded-lg"
                />
              </div>
            </div>
            
            {result.dimensions && (
              <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600">
                  New dimensions: {result.dimensions.width} × {result.dimensions.height} pixels
                </p>
              </div>
            )}
            
            {result.enhancements && (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <p className="text-sm text-blue-800">
                  Applied enhancements: {result.enhancements.join(', ')}
                </p>
              </div>
            )}
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button 
              onClick={() => downloadImage(result.enhancedImage, result.enhancedFilename)}
              className="flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Download Enhanced Image
            </Button>
            <Button 
              variant="outline" 
              onClick={resetForm}
            >
              Enhance Another Image
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}