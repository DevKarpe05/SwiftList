import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Shield, Globe, TestTube } from 'lucide-react';

export function OlxPostingToggle() {
  // Check current posting mode
  const { data: sessionStatus } = useQuery({
    queryKey: ['/api/olx/session-status'],
    refetchInterval: 10000, // Check every 10 seconds
  });

  const hasOlxSession = (sessionStatus as any)?.status === 'healthy';
  const isRealPostingMode = false; // Determined by environment variable on server

  return (
    <Card className="border-l-4 border-l-blue-500">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2">
          {isRealPostingMode && hasOlxSession ? (
            <Globe className="h-5 w-5 text-red-500" />
          ) : (
            <TestTube className="h-5 w-5 text-yellow-500" />
          )}
          OLX Posting Mode
        </CardTitle>
        <CardDescription>
          Current posting configuration and safety status
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Current Mode:</span>
          {isRealPostingMode && hasOlxSession ? (
            <Badge variant="destructive" className="flex items-center gap-1">
              <Globe className="h-3 w-3" />
              Real OLX Posting
            </Badge>
          ) : (
            <Badge variant="secondary" className="flex items-center gap-1">
              <TestTube className="h-3 w-3" />
              Simulation Mode
            </Badge>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">OLX Session:</span>
          {hasOlxSession ? (
            <Badge variant="default" className="bg-green-100 text-green-800">
              Connected
            </Badge>
          ) : (
            <Badge variant="secondary">
              Not Set Up
            </Badge>
          )}
        </div>

        {isRealPostingMode && hasOlxSession ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Real posting enabled!</strong> Listings will be posted to actual OLX India website.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert>
            <Shield className="h-4 w-4" />
            <AlertDescription>
              <strong>Safe mode active.</strong> Listings will be simulated - no real posts to OLX.
              {!hasOlxSession && " Set up OLX session to enable real posting."}
            </AlertDescription>
          </Alert>
        )}

        <div className="text-xs text-muted-foreground space-y-1">
          <p><strong>Safety Note:</strong> Real posting requires:</p>
          <ul className="list-disc list-inside space-y-1 ml-2">
            <li>Valid OLX session cookies (set up in OLX Session tab)</li>
            <li>Environment variable ENABLE_REAL_OLX_POSTING=true</li>
            <li>Manual confirmation for first-time use</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}