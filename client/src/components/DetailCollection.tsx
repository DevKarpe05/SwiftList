import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Smartphone, Car, Laptop, Info } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface RecognitionData {
  brand?: string;
  model?: string;
  category?: string;
  condition?: string;
  detectedSpecs?: string;
}

interface DetailCollectionProps {
  recognitionData: RecognitionData;
  onGenerate: (completeData: any) => void;
  isLoading?: boolean;
}

export function DetailCollection({ 
  recognitionData, 
  onGenerate, 
  isLoading = false 
}: DetailCollectionProps) {
  const [userInputs, setUserInputs] = useState({
    condition: recognitionData.condition || "",
    storage: "",
    ram: "",
    year: "",
    mileage: "",
    additionalDetails: "",
  });

  const category = recognitionData.category?.toLowerCase() || "";
  const isPhone = category.includes("phone") || category.includes("mobile");
  const isCar = category.includes("car") || category.includes("vehicle");
  const isLaptop = category.includes("laptop") || category.includes("computer");

  const handleInputChange = (field: string, value: string) => {
    setUserInputs(prev => ({ ...prev, [field]: value }));
  };

  const handleGenerate = () => {
    const completeData = {
      ...recognitionData,
      ...userInputs,
      additionalInfo: [
        userInputs.storage && `Storage: ${userInputs.storage}`,
        userInputs.ram && `RAM: ${userInputs.ram}`,
        userInputs.year && `Year: ${userInputs.year}`,
        userInputs.mileage && `Mileage: ${userInputs.mileage}`,
        userInputs.additionalDetails,
      ].filter(Boolean).join(", "),
    };
    
    onGenerate(completeData);
  };

  const getCategoryIcon = () => {
    if (isPhone) return <Smartphone className="h-5 w-5" />;
    if (isCar) return <Car className="h-5 w-5" />;
    if (isLaptop) return <Laptop className="h-5 w-5" />;
    return <Info className="h-5 w-5" />;
  };

  const getRequiredFields = () => {
    if (isPhone) return ["condition", "storage"];
    if (isCar) return ["condition", "year", "mileage"];
    if (isLaptop) return ["condition", "ram", "storage"];
    return ["condition"];
  };

  const requiredFields = getRequiredFields();
  const isFormComplete = requiredFields.every(field => userInputs[field as keyof typeof userInputs]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        {getCategoryIcon()}
        <div>
          <h2 className="text-2xl font-bold">Add Missing Details</h2>
          <p className="text-muted-foreground">
            Help us create the perfect listing by providing a few more details
          </p>
        </div>
      </div>

      {/* Recognition Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Detected Product</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{recognitionData.brand || "Unknown Brand"}</Badge>
            <Badge variant="outline">{recognitionData.model || "Unknown Model"}</Badge>
            <Badge variant="outline">{recognitionData.category || "General"}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Smart Detail Collection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Product Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Condition - Always Required */}
          <div className="space-y-2">
            <Label htmlFor="condition">
              Condition <span className="text-red-500">*</span>
            </Label>
            <Select 
              value={userInputs.condition} 
              onValueChange={(value) => handleInputChange("condition", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select condition" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="like-new">Like New</SelectItem>
                <SelectItem value="excellent">Excellent</SelectItem>
                <SelectItem value="very good">Very Good</SelectItem>
                <SelectItem value="good">Good</SelectItem>
                <SelectItem value="fair">Fair</SelectItem>
                <SelectItem value="needs-repair">Needs Repair</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Phone-specific fields */}
          {isPhone && (
            <>
              <div className="space-y-2">
                <Label htmlFor="storage">
                  Storage <span className="text-red-500">*</span>
                </Label>
                <Select 
                  value={userInputs.storage} 
                  onValueChange={(value) => handleInputChange("storage", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select storage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="64GB">64GB</SelectItem>
                    <SelectItem value="128GB">128GB</SelectItem>
                    <SelectItem value="256GB">256GB</SelectItem>
                    <SelectItem value="512GB">512GB</SelectItem>
                    <SelectItem value="1TB">1TB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ram">RAM</Label>
                <Select 
                  value={userInputs.ram} 
                  onValueChange={(value) => handleInputChange("ram", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select RAM (if known)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="4GB">4GB</SelectItem>
                    <SelectItem value="6GB">6GB</SelectItem>
                    <SelectItem value="8GB">8GB</SelectItem>
                    <SelectItem value="12GB">12GB</SelectItem>
                    <SelectItem value="16GB">16GB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Car-specific fields */}
          {isCar && (
            <>
              <div className="space-y-2">
                <Label htmlFor="year">
                  Year <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="year"
                  type="number"
                  placeholder="e.g., 2020"
                  value={userInputs.year}
                  onChange={(e) => handleInputChange("year", e.target.value)}
                  min="1990"
                  max="2025"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mileage">
                  Mileage (km driven) <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="mileage"
                  type="number"
                  placeholder="e.g., 45000"
                  value={userInputs.mileage}
                  onChange={(e) => handleInputChange("mileage", e.target.value)}
                />
              </div>
            </>
          )}

          {/* Laptop-specific fields */}
          {isLaptop && (
            <>
              <div className="space-y-2">
                <Label htmlFor="ram">
                  RAM <span className="text-red-500">*</span>
                </Label>
                <Select 
                  value={userInputs.ram} 
                  onValueChange={(value) => handleInputChange("ram", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select RAM" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="4GB">4GB</SelectItem>
                    <SelectItem value="8GB">8GB</SelectItem>
                    <SelectItem value="16GB">16GB</SelectItem>
                    <SelectItem value="32GB">32GB</SelectItem>
                    <SelectItem value="64GB">64GB</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="storage">
                  Storage <span className="text-red-500">*</span>
                </Label>
                <Select 
                  value={userInputs.storage} 
                  onValueChange={(value) => handleInputChange("storage", value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select storage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="256GB SSD">256GB SSD</SelectItem>
                    <SelectItem value="512GB SSD">512GB SSD</SelectItem>
                    <SelectItem value="1TB SSD">1TB SSD</SelectItem>
                    <SelectItem value="2TB SSD">2TB SSD</SelectItem>
                    <SelectItem value="1TB HDD">1TB HDD</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Additional Details */}
          <div className="space-y-2">
            <Label htmlFor="additionalDetails">Additional Details</Label>
            <Textarea
              id="additionalDetails"
              placeholder="Any other important details (accessories, damage, special features, etc.)"
              value={userInputs.additionalDetails}
              onChange={(e) => handleInputChange("additionalDetails", e.target.value)}
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      {/* Generate Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleGenerate}
          disabled={isLoading || !isFormComplete}
          className="flex items-center gap-2"
          size="lg"
        >
          {isLoading ? (
            "Generating Listing..."
          ) : (
            <>
              Generate Perfect Listing
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </div>

      {!isFormComplete && (
        <p className="text-sm text-muted-foreground text-center">
          Please fill in all required fields (*) to continue
        </p>
      )}
    </div>
  );
}