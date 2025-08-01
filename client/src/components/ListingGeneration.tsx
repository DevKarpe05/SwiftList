import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Copy, Share, ExternalLink, Zap, Clock, TrendingUp } from "lucide-react";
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
}

export function ListingGeneration({ 
  listingData, 
  imageUrl, 
  onStartOver,
  onPostToMarketplace 
}: ListingGenerationProps) {
  const { toast } = useToast();

  const handleCopyText = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: `${type} copied to clipboard`,
    });
  };

  const handleSelectPrice = (price: number, strategy: string) => {
    toast({
      title: "Price Selected",
      description: `Using ${strategy} strategy: ₹${price.toLocaleString()}`,
    });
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

      {/* Pricing Strategies */}
      <Card>
        <CardHeader>
          <CardTitle>Three Pricing Strategies</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Quick Sale */}
            <div className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="h-5 w-5 text-orange-500" />
                <h4 className="font-semibold">Quick Sale</h4>
              </div>
              <div className="text-2xl font-bold text-orange-600 mb-2">
                ₹{listingData.pricing.quickPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                Sell within 1-2 days. Price for immediate cash flow.
              </p>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full"
                onClick={() => handleSelectPrice(listingData.pricing.quickPrice, "Quick Sale")}
              >
                Use This Price
              </Button>
            </div>

            {/* Recommended */}
            <div className="border-2 border-green-200 rounded-lg p-4 bg-green-50 hover:bg-green-100 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-5 w-5 text-green-500" />
                <h4 className="font-semibold">Recommended</h4>
                <Badge variant="secondary" className="ml-auto">BEST</Badge>
              </div>
              <div className="text-2xl font-bold text-green-600 mb-2">
                ₹{listingData.pricing.medianPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                Fair market price. Expect to sell within 1 week.
              </p>
              <Button 
                size="sm" 
                className="w-full"
                onClick={() => handleSelectPrice(listingData.pricing.medianPrice, "Recommended")}
              >
                Use This Price
              </Button>
            </div>

            {/* Maximum Cash */}
            <div className="border rounded-lg p-4 hover:bg-muted/50 transition-colors">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-5 w-5 text-blue-500" />
                <h4 className="font-semibold">Maximum Cash</h4>
              </div>
              <div className="text-2xl font-bold text-blue-600 mb-2">
                ₹{listingData.pricing.maxPrice.toLocaleString()}
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                Premium pricing. Be patient, may take 2-3 weeks.
              </p>
              <Button 
                variant="outline" 
                size="sm" 
                className="w-full"
                onClick={() => handleSelectPrice(listingData.pricing.maxPrice, "Maximum Cash")}
              >
                Use This Price
              </Button>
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
          <Button className="flex items-center gap-2" size="lg">
            <ExternalLink className="h-4 w-4" />
            Post to OLX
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