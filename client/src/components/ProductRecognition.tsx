import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, Edit3, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RecognitionData {
  brand?: string;
  model?: string;
  category?: string;
  condition?: string;
  detectedSpecs?: string;
}

interface ProductRecognitionProps {
  imageUrl: string;
  recognitionData: RecognitionData;
  onProceed: (validatedData: RecognitionData) => void;
  isLoading?: boolean;
}

export function ProductRecognition({ 
  imageUrl, 
  recognitionData, 
  onProceed, 
  isLoading = false 
}: ProductRecognitionProps) {
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState(recognitionData);

  const handleInputChange = (field: keyof RecognitionData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    setEditMode(false);
    onProceed(formData);
  };

  const handleProceed = () => {
    if (editMode) {
      handleSave();
    } else {
      onProceed(formData);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Product Recognition</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setEditMode(!editMode)}
          className="flex items-center gap-2"
        >
          <Edit3 className="h-4 w-4" />
          {editMode ? "Cancel" : "Edit"}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Image Preview */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Your Product</CardTitle>
          </CardHeader>
          <CardContent>
            <img
              src={imageUrl}
              alt="Product"
              className="w-full h-64 object-cover rounded-lg border"
            />
          </CardContent>
        </Card>

        {/* Recognition Results */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              AI Detection Results
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {editMode ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="brand">Brand</Label>
                  <Input
                    id="brand"
                    value={formData.brand || ""}
                    onChange={(e) => handleInputChange("brand", e.target.value)}
                    placeholder="Enter brand name"
                  />
                </div>
                <div>
                  <Label htmlFor="model">Model</Label>
                  <Input
                    id="model"
                    value={formData.model || ""}
                    onChange={(e) => handleInputChange("model", e.target.value)}
                    placeholder="Enter model name"
                  />
                </div>
                <div>
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    value={formData.category || ""}
                    onChange={(e) => handleInputChange("category", e.target.value)}
                    placeholder="Enter category"
                  />
                </div>
                <div>
                  <Label htmlFor="condition">Condition</Label>
                  <Input
                    id="condition"
                    value={formData.condition || ""}
                    onChange={(e) => handleInputChange("condition", e.target.value)}
                    placeholder="Enter condition"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="font-medium">Brand:</span>
                  <Badge variant="secondary">
                    {formData.brand || "Not detected"}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium">Model:</span>
                  <Badge variant="secondary">
                    {formData.model || "Not detected"}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium">Category:</span>
                  <Badge variant="secondary">
                    {formData.category || "Not detected"}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="font-medium">Condition:</span>
                  <Badge variant="secondary">
                    {formData.condition || "Not detected"}
                  </Badge>
                </div>
                {formData.detectedSpecs && (
                  <div className="pt-2">
                    <span className="font-medium">Detected Specs:</span>
                    <p className="text-sm text-muted-foreground mt-1">
                      {formData.detectedSpecs}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* AI Confidence */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium">AI Confidence</h3>
              <p className="text-sm text-muted-foreground">
                Recognition accuracy based on image analysis
              </p>
            </div>
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
              High Confidence
            </Badge>
          </div>
        </CardContent>
      </Card>

      {/* Action Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleProceed}
          disabled={isLoading}
          className="flex items-center gap-2"
          size="lg"
        >
          {isLoading ? (
            "Processing..."
          ) : (
            <>
              Continue to Details
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>
    </div>
  );
}