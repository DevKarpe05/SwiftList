import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ExternalLink, TrendingUp, Users, DollarSign, Zap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface Platform {
  name: string;
  category: string;
  marketShare: number;
  popularity: string;
  specialties: string[];
  audience: string;
  commission: string;
  ease: string;
  url?: string;
}

interface PlatformRecommendation {
  productCategory: string;
  platforms: Platform[];
  reasoning: string;
  confidence: number;
}

interface PlatformRecommendationsProps {
  imageUrl: string;
  productHint?: string;
  category?: string;
  isVisible: boolean;
}

export default function PlatformRecommendations({ 
  imageUrl, 
  productHint, 
  category, 
  isVisible 
}: PlatformRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<PlatformRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isVisible && imageUrl) {
      generateRecommendations();
    }
  }, [isVisible, imageUrl, productHint, category]);

  const generateRecommendations = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log('🏪 Requesting platform recommendations...');
      
      const response = await fetch('/api/platform-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: imageUrl,
          product_hint: productHint,
          category: category
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get platform recommendations');
      }

      const data = await response.json();
      setRecommendations(data);
      console.log('✅ Platform recommendations received:', data.platforms.length, 'platforms');
    } catch (err) {
      console.error('Platform recommendation error:', err);
      setError(err instanceof Error ? err.message : 'Failed to get recommendations');
    } finally {
      setLoading(false);
    }
  };

  const getPopularityColor = (popularity: string) => {
    switch (popularity) {
      case 'Very High': return 'bg-green-100 text-green-800';
      case 'High': return 'bg-blue-100 text-blue-800';
      case 'Medium': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getEaseColor = (ease: string) => {
    switch (ease) {
      case 'Very Easy': return 'bg-emerald-100 text-emerald-800';
      case 'Easy': return 'bg-green-100 text-green-800';
      case 'Medium': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-red-100 text-red-800';
    }
  };

  if (!isVisible) return null;

  if (loading) {
    return (
      <Card className="w-full mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-600" />
            Analyzing Best Platforms...
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="w-4 h-4 bg-gradient-to-r from-purple-600 to-pink-500 rounded-full animate-pulse"></div>
              <span className="text-sm text-slate-600">Scanning Indian marketplace landscape...</span>
            </div>
            <Progress value={70} className="w-full" />
            <p className="text-xs text-slate-500">Finding platforms with highest sales volume for your product category</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full mt-6 border-red-200">
        <CardContent className="pt-6">
          <div className="text-center text-red-600">
            <p className="font-medium">Failed to load platform recommendations</p>
            <p className="text-sm mt-1">{error}</p>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={generateRecommendations}
              className="mt-3"
            >
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!recommendations) return null;

  return (
    <Card className="w-full mt-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-purple-600" />
          Top Platforms for {recommendations.productCategory}
        </CardTitle>
        <p className="text-sm text-slate-600 mt-2">
          {recommendations.reasoning}
        </p>
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
            {Math.round(recommendations.confidence * 100)}% Confidence
          </Badge>
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
            Based on Sales Volume
          </Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4">
          {recommendations.platforms.map((platform, index) => (
            <Card key={platform.name} className="border-slate-200 hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-purple-500 to-pink-500 text-white rounded-lg font-bold text-sm">
                      #{index + 1}
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        {platform.name}
                        {platform.url && (
                          <ExternalLink className="w-4 h-4 text-slate-400" />
                        )}
                      </h3>
                      <p className="text-sm text-slate-600">{platform.audience}</p>
                    </div>
                  </div>
                  <Badge className={getPopularityColor(platform.popularity)}>
                    {platform.popularity}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <TrendingUp className="w-4 h-4 text-slate-500" />
                    </div>
                    <p className="text-xs text-slate-600">Market Share</p>
                    <p className="font-semibold text-purple-600">{platform.marketShare}%</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <DollarSign className="w-4 h-4 text-slate-500" />
                    </div>
                    <p className="text-xs text-slate-600">Commission</p>
                    <p className="font-semibold text-green-600">{platform.commission}</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <Zap className="w-4 h-4 text-slate-500" />
                    </div>
                    <p className="text-xs text-slate-600">Setup</p>
                    <Badge className={getEaseColor(platform.ease)}>
                      {platform.ease}
                    </Badge>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center mb-1">
                      <Users className="w-4 h-4 text-slate-500" />
                    </div>
                    <p className="text-xs text-slate-600">Specialties</p>
                    <p className="font-semibold text-slate-700 text-xs">{platform.specialties.length}</p>
                  </div>
                </div>

                <div className="mb-3">
                  <p className="text-xs text-slate-600 mb-2">Specializes in:</p>
                  <div className="flex flex-wrap gap-1">
                    {platform.specialties.slice(0, 3).map((specialty, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        {specialty}
                      </Badge>
                    ))}
                    {platform.specialties.length > 3 && (
                      <Badge variant="secondary" className="text-xs">
                        +{platform.specialties.length - 3} more
                      </Badge>
                    )}
                  </div>
                </div>

                {platform.url && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => window.open(`https://${platform.url}`, '_blank')}
                  >
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Visit {platform.name}
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-6 p-4 bg-slate-50 rounded-lg">
          <h4 className="font-medium text-slate-900 mb-2">💡 Pro Tip</h4>
          <p className="text-sm text-slate-600">
            Consider listing on multiple platforms to maximize exposure. Start with the top 2-3 platforms 
            that best match your target audience and product category.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}