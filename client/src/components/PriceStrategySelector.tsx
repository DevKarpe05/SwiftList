import { useState } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";

interface PriceSuggestion {
  medianPrice: number;
  quickPrice: number;
  maxPrice: number;
  confidence: 'green' | 'amber' | 'red';
}

interface PriceStrategySelectorProps {
  suggestion: PriceSuggestion;
  onSelect: (strategy: 'quick' | 'balanced' | 'max', price: number) => void;
}

export function PriceStrategySelector({ suggestion, onSelect }: PriceStrategySelectorProps) {
  const [strategy, setStrategy] = useState<'quick' | 'balanced' | 'max'>('balanced');

  const handleStrategyChange = (newStrategy: 'quick' | 'balanced' | 'max') => {
    setStrategy(newStrategy);
    
    let selectedPrice: number;
    switch (newStrategy) {
      case 'quick':
        selectedPrice = suggestion.quickPrice;
        break;
      case 'max':
        selectedPrice = suggestion.maxPrice;
        break;
      default:
        selectedPrice = suggestion.medianPrice;
    }
    
    onSelect(newStrategy, selectedPrice);
  };

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'green': return 'text-green-600 dark:text-green-400';
      case 'amber': return 'text-amber-600 dark:text-amber-400';
      case 'red': return 'text-red-600 dark:text-red-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  const getStrategyIcon = (strat: string) => {
    switch (strat) {
      case 'quick': return '⚡';
      case 'balanced': return '⚖️';
      case 'max': return '💰';
      default: return '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h3 className="text-lg font-semibold">Choose Your Pricing Strategy</h3>
        <span className={`text-sm font-medium ${getConfidenceColor(suggestion.confidence)}`}>
          {suggestion.confidence.toUpperCase()} Confidence
        </span>
      </div>
      
      <RadioGroup 
        value={strategy} 
        onValueChange={handleStrategyChange}
        className="space-y-3"
      >
        <Card className={`cursor-pointer transition-colors ${strategy === 'quick' ? 'ring-2 ring-blue-500' : ''}`}>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="quick" id="quick" />
              <Label htmlFor="quick" className="flex-1 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">⚡</span>
                    <span className="font-medium">Quick Sale</span>
                  </div>
                  <span className="text-lg font-bold">₹{suggestion.quickPrice.toLocaleString()}</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Fast sale in 1-2 days. Price set below market for quick turnover.
                </p>
              </Label>
            </div>
          </CardContent>
        </Card>

        <Card className={`cursor-pointer transition-colors ${strategy === 'balanced' ? 'ring-2 ring-blue-500' : ''}`}>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="balanced" id="balanced" />
              <Label htmlFor="balanced" className="flex-1 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">⚖️</span>
                    <span className="font-medium">Balanced</span>
                    <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 px-2 py-1 rounded">
                      Recommended
                    </span>
                  </div>
                  <span className="text-lg font-bold">₹{suggestion.medianPrice.toLocaleString()}</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Fair market price. Expected to sell within ~7 days.
                </p>
              </Label>
            </div>
          </CardContent>
        </Card>

        <Card className={`cursor-pointer transition-colors ${strategy === 'max' ? 'ring-2 ring-blue-500' : ''}`}>
          <CardContent className="p-4">
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="max" id="max" />
              <Label htmlFor="max" className="flex-1 cursor-pointer">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">💰</span>
                    <span className="font-medium">Max Cash</span>
                  </div>
                  <span className="text-lg font-bold">₹{suggestion.maxPrice.toLocaleString()}</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                  Premium pricing. May take 2-3 weeks but maximizes profit.
                </p>
              </Label>
            </div>
          </CardContent>
        </Card>
      </RadioGroup>
    </div>
  );
}