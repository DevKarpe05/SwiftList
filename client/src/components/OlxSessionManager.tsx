import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle, XCircle, AlertCircle, Play, Settings, TestTube } from 'lucide-react';

interface SessionStatus {
  status: 'healthy' | 'expired' | 'no_cookies' | 'error';
  message: string;
  lastChecked?: string;
  error?: string;
}

interface TestResult {
  success: boolean;
  message: string;
  result?: {
    success: boolean;
    failureCode?: string;
    failureReason?: string;
    url?: string;
  };
}

export function OlxSessionManager() {
  const { toast } = useToast();
  const [isSettingUp, setIsSettingUp] = useState(false);

  // Query session status
  const { data: sessionStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery<SessionStatus>({
    queryKey: ['/api/olx/session-status'],
    retry: false,
  });

  // Setup session mutation
  const setupMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/olx/setup-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error(await response.text());
      return await response.json();
    },
    onSuccess: (data) => {
      setIsSettingUp(true);
      toast({
        title: "Browser Launched",
        description: "Complete the OLX login in the opened browser window.",
      });
    },
    onError: (error) => {
      toast({
        title: "Setup Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Test posting mutation
  const testMutation = useMutation<TestResult>({
    mutationFn: async (): Promise<TestResult> => {
      const response = await fetch('/api/olx/test-posting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error(await response.text());
      return await response.json() as TestResult;
    },
    onSuccess: (data: TestResult) => {
      toast({
        title: data.success ? "Test Successful" : "Test Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (error) => {
      toast({
        title: "Test Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusIcon = (status?: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
      case 'expired':
      case 'no_cookies':
        return <XCircle className="h-5 w-5 text-red-500" />;
      case 'error':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case 'healthy':
        return <Badge variant="default" className="bg-green-100 text-green-800">Active</Badge>;
      case 'expired':
        return <Badge variant="destructive">Expired</Badge>;
      case 'no_cookies':
        return <Badge variant="secondary">Not Set Up</Badge>;
      case 'error':
        return <Badge variant="outline" className="border-yellow-500 text-yellow-700">Error</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            OLX Session Management
          </CardTitle>
          <CardDescription>
            Manage your OLX authentication session for automated posting. Sprint 1+2 implementation with session health checking and CAPTCHA detection.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Session Status */}
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              {getStatusIcon(sessionStatus?.status)}
              <div>
                <h4 className="font-medium">Session Status</h4>
                <p className="text-sm text-gray-600">
                  {sessionStatus?.message || 'Checking session status...'}
                </p>
                {sessionStatus?.lastChecked && (
                  <p className="text-xs text-gray-500">
                    Last checked: {new Date(sessionStatus.lastChecked).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {getStatusBadge(sessionStatus?.status)}
              <Button
                size="sm"
                variant="outline"
                onClick={() => refetchStatus()}
                disabled={statusLoading}
              >
                {statusLoading ? 'Checking...' : 'Refresh'}
              </Button>
            </div>
          </div>

          {/* Error Details */}
          {sessionStatus?.error && (
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                {sessionStatus.error}
              </AlertDescription>
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              onClick={() => setupMutation.mutate()}
              disabled={setupMutation.isPending}
              variant={sessionStatus?.status === 'healthy' ? 'outline' : 'default'}
            >
              {setupMutation.isPending ? 'Setting up...' : 'Setup OLX Session'}
            </Button>

            <Button
              onClick={() => testMutation.mutate()}
              disabled={testMutation.isPending || sessionStatus?.status !== 'healthy'}
              variant="outline"
            >
              <TestTube className="h-4 w-4 mr-2" />
              {testMutation.isPending ? 'Testing...' : 'Test Posting'}
            </Button>
          </div>

          {/* Setup Instructions */}
          {isSettingUp && (
            <Alert>
              <Play className="h-4 w-4" />
              <AlertDescription>
                <div className="space-y-2">
                  <p className="font-medium">Complete these steps in the opened browser:</p>
                  <ol className="list-decimal list-inside space-y-1 text-sm">
                    <li>Log in to your OLX account</li>
                    <li>Wait for the dashboard to load completely</li>
                    <li>Close the browser window</li>
                    <li>Refresh the session status here</li>
                  </ol>
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Test Results */}
          {testMutation.data && (
            <Alert className={testMutation.data.success ? 'border-green-200' : 'border-red-200'}>
              <AlertDescription>
                <div className="space-y-2">
                  <p className="font-medium">Test Results:</p>
                  <p className="text-sm">{testMutation.data.message}</p>
                  {testMutation.data.result && (
                    <div className="text-xs space-y-1">
                      <p>Success: {testMutation.data.result.success ? 'Yes' : 'No'}</p>
                      {testMutation.data.result.failureCode && (
                        <p>Failure Code: {testMutation.data.result.failureCode}</p>
                      )}
                      {testMutation.data.result.failureReason && (
                        <p>Reason: {testMutation.data.result.failureReason}</p>
                      )}
                      {testMutation.data.result.url && (
                        <p>Posted URL: <a href={testMutation.data.result.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline">{testMutation.data.result.url}</a></p>
                      )}
                    </div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Feature Documentation */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium mb-2">Enhanced OLX Bot Features (Sprint 1+2):</h4>
            <ul className="text-sm space-y-1 text-gray-600">
              <li>✅ Session health checking with automatic login detection</li>
              <li>✅ Cookie persistence via Replit secrets (OLX_STORAGE_B64)</li>
              <li>✅ CAPTCHA detection with multiple selector patterns</li>
              <li>✅ Manual CAPTCHA solving with 3-minute timeout</li>
              <li>✅ Error classification (auth_expired, captcha, timeout, etc.)</li>
              <li>✅ Human-like interaction patterns to avoid detection</li>
              <li>✅ Enhanced failure tracking with attempt counters</li>
              <li>✅ Automatic fallback to simulation when needed</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}