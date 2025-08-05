import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Copy, Share, ExternalLink, Zap, Clock, TrendingUp, Edit3 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PricingTier {
  quickPrice: number;
  medianPrice: number;
  maxPrice: number;
  confidence: 'green' | 'amber' | 'red';
  confidenceScore: number;
}

interface ListingData {
  title: string;
  description: string;
  pricing: PricingTier;
  category: string;
  brand?: string;
  model?: string;
  condition: string;
}

interface ListingGenerationProps {
  listingData: ListingData;
  imageUrl: string;
  onStartOver: () => void;
  onPostToMarketplace?: () => void;
  onPriceChange?: (price: number) => void;
  onPriceTypeChange?: (strategy: string) => void;
}

export function ListingGeneration({ 
  listingData, 
  imageUrl, 
  onStartOver,
  onPostToMarketplace,
  onPriceChange,
  onPriceTypeChange 
}: ListingGenerationProps) {
  const { toast } = useToast();
  const [selectedPrice, setSelectedPrice] = useState<number>(listingData.pricing.medianPrice);
  const [selectedStrategy, setSelectedStrategy] = useState<string>("Recommended");
  const [isEditingPrice, setIsEditingPrice] = useState(false);
  const [editPrice, setEditPrice] = useState(listingData.pricing.medianPrice.toString());

  const handleCopyText = async (text: string, type: string) => {
    try {
      // Check if clipboard API is available
      if (!navigator.clipboard) {
        // Fallback for older browsers or insecure contexts
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-999999px';
        textArea.style.top = '-999999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
          document.execCommand('copy');
          toast({
            title: "Copied!",
            description: `${type} copied to clipboard`,
          });
        } catch (err) {
          console.error('Fallback copy failed:', err);
          toast({
            title: "Copy Failed",
            description: "Unable to copy to clipboard. Please copy manually.",
            variant: "destructive",
          });
        } finally {
          document.body.removeChild(textArea);
        }
        return;
      }

      // Use modern clipboard API
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied!",
        description: `${type} copied to clipboard`,
      });
    } catch (err) {
      console.error('Clipboard copy failed:', err);
      
      // Fallback method for when clipboard.writeText fails
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-999999px';
      textArea.style.top = '-999999px';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      
      try {
        document.execCommand('copy');
        toast({
          title: "Copied!",
          description: `${type} copied to clipboard`,
        });
      } catch (fallbackErr) {
        console.error('All copy methods failed:', fallbackErr);
        toast({
          title: "Copy Failed",
          description: "Unable to copy to clipboard. Please copy manually.",
          variant: "destructive",
        });
      } finally {
        document.body.removeChild(textArea);
      }
    }
  };

  const handleSelectPrice = (price: number, strategy: string) => {
    setSelectedPrice(price);
    setSelectedStrategy(strategy);
    setEditPrice(price.toString());
    setIsEditingPrice(false);
    onPriceChange?.(price);
    
    // Map display strategy to database enum
    const strategyMap: { [key: string]: string } = {
      'Quick Sale': 'quick',
      'Recommended': 'balanced', 
      'Max Cash': 'max',
      'Custom': 'balanced'
    };
    onPriceTypeChange?.(strategyMap[strategy] || 'balanced');
  };

  const handleEditPrice = () => {
    setIsEditingPrice(true);
    setEditPrice(selectedPrice.toString());
  };

  const handleSaveEditedPrice = () => {
    const price = parseInt(editPrice.replace(/[^\d]/g, ''));
    if (price && price > 0) {
      setSelectedPrice(price);
      setSelectedStrategy("Custom");
      setIsEditingPrice(false);
      onPriceChange?.(price);
      onPriceTypeChange?.('balanced'); // Custom prices default to balanced strategy
      toast({
        title: "Price Updated",
        description: `Custom price set: ₹${price.toLocaleString()}`,
      });
    }
  };

  const handleCancelEdit = () => {
    setIsEditingPrice(false);
    setEditPrice(selectedPrice.toString());
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'green': return 'bg-green-100 text-green-800 border-green-200';
      case 'amber': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'red': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-green-600 mb-2">
          Perfect Listing Generated! 🎉
        </h2>
        <p className="text-muted-foreground">
          Your AI-optimized listing is ready to attract buyers
        </p>
      </div>

      {/* Product Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Product Summary</span>
            <Badge className={getConfidenceColor(listingData.pricing.confidence)}>
              {listingData.pricing.confidence.toUpperCase()} Confidence
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <img
                src={imageUrl}
                alt="Product"
                className="w-full h-48 object-cover rounded-lg border"
              />
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{listingData.brand}</Badge>
                <Badge variant="outline">{listingData.model}</Badge>
                <Badge variant="outline">{listingData.condition}</Badge>
              </div>
              <div>
                <h3 className="font-semibold text-lg">{listingData.title}</h3>
                <p className="text-sm text-muted-foreground">Category: {listingData.category}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selected Price Display */}
      <Card>
        <CardHeader>
          <CardTitle>Your Selected Price</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 bg-green-50 border border-green-200 rounded-lg">
            <div>
              <div className="text-3xl font-bold text-green-600">
                {isEditingPrice ? (
                  <div className="flex items-center gap-2">
                    <span className="text-green-600">₹</span>
                    <Input
                      type="text"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      className="text-3xl font-bold border-none bg-transparent p-0 h-auto w-32"
                      onKeyPress={(e) => {
                        if (e.key === 'Enter') {
                          handleSaveEditedPrice();
                        } else if (e.key === 'Escape') {
                          handleCancelEdit();
                        }
                      }}
                      autoFocus
                    />
                  </div>
                ) : (
                  `₹${selectedPrice.toLocaleString()}`
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {selectedStrategy} Strategy
              </p>
            </div>
            <div className="flex gap-2">
              {isEditingPrice ? (
                <>
                  <Button size="sm" onClick={handleSaveEditedPrice}>
                    Save
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleCancelEdit}>
                    Cancel
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" onClick={handleEditPrice}>
                  <Edit3 className="h-4 w-4 mr-1" />
                  Edit Price
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pricing Strategy Options */}
      <Card>
        <CardHeader>
          <CardTitle>Choose Your Strategy</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Quick Sale */}
            <div 
              className={`border rounded-lg p-4 transition-all cursor-pointer ${
                selectedStrategy === "Quick Sale"
                  ? "border-green-500 bg-green-50 ring-2 ring-green-200" 
                  : "border-gray-200 hover:bg-muted/50"
              }`}
              onClick={() => handleSelectPrice(listingData.pricing.quickPrice, "Quick Sale")}
            >
              <div className="flex items-center gap-2 mb-2">
                <Zap className="h-5 w-5 text-orange-500" />
                <h4 className="font-semibold">Quick Sale</h4>
              </div>
              <div className="text-2xl font-bold text-orange-600 mb-2">
                ₹{listingData.pricing.quickPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">
                Sell within 1-2 days. Price for immediate cash flow.
              </p>
            </div>

            {/* Recommended */}
            <div 
              className={`border-2 rounded-lg p-4 transition-all cursor-pointer ${
                selectedStrategy === "Recommended"
                  ? "border-green-500 bg-green-50 ring-2 ring-green-200" 
                  : "border-gray-200 hover:bg-muted/50"
              }`}
              onClick={() => handleSelectPrice(listingData.pricing.medianPrice, "Recommended")}
            >
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-green-500" />
                <h4 className="font-semibold">Recommended</h4>
                <Badge variant="secondary" className="ml-auto">BEST</Badge>
              </div>
              <div className="text-2xl font-bold text-green-600 mb-2">
                ₹{listingData.pricing.medianPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">
                Fair market price. Expect to sell within 1 week.
              </p>
            </div>

            {/* Maximum Cash */}
            <div 
              className={`border rounded-lg p-4 transition-all cursor-pointer ${
                selectedStrategy === "Maximum Cash"
                  ? "border-green-500 bg-green-50 ring-2 ring-green-200" 
                  : "border-gray-200 hover:bg-muted/50"
              }`}
              onClick={() => handleSelectPrice(listingData.pricing.maxPrice, "Maximum Cash")}
            >
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-5 w-5 text-blue-500" />
                <h4 className="font-semibold">Maximum Cash</h4>
              </div>
              <div className="text-2xl font-bold text-blue-600 mb-2">
                ₹{listingData.pricing.maxPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground">
                Premium pricing. Be patient, may take 2-3 weeks.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Perfect Copy */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Title */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Optimized Title</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopyText(listingData.title, "Title")}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium leading-relaxed">{listingData.title}</p>
          </CardContent>
        </Card>

        {/* Description */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Sales Description</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleCopyText(listingData.description, "Description")}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm leading-relaxed whitespace-pre-line">
              {listingData.description}
            </p>
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        {onPostToMarketplace && (
          <Button 
            className="flex items-center gap-2" 
            size="lg"
            onClick={onPostToMarketplace}
          >
            <ExternalLink className="h-4 w-4" />
            Post to Platforms
          </Button>
        )}
        <Button 
          variant="outline" 
          className="flex items-center gap-2"
          onClick={() => handleCopyText(`${listingData.title}\n\n${listingData.description}`, "Complete listing")}
          size="lg"
        >
          <Share className="h-4 w-4" />
          Copy All Content
        </Button>
        <Button variant="ghost" onClick={onStartOver} size="lg">
          Create Another Listing
        </Button>
      </div>
    </div>
  );
}