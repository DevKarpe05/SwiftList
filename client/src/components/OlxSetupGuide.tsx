import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  Globe, 
  Shield, 
  CheckCircle, 
  AlertTriangle, 
  ExternalLink,
  Copy,
  Settings
} from 'lucide-react';

export function OlxSetupGuide() {
  const { toast } = useToast();
  const [cookieSetupStep, setCookieSetupStep] = useState<'ready' | 'launching' | 'waiting' | 'complete'>('ready');

  // Start OLX session setup
  const setupSession = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/olx/setup-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      setCookieSetupStep('waiting');
      toast({
        title: "Browser Launched",
        description: "Complete login in the opened browser window",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Setup Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const copyEnvVariable = async () => {
    const text = 'ENABLE_REAL_OLX_POSTING=true';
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
            description: "Environment variable copied to clipboard",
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
        description: "Environment variable copied to clipboard",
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
          description: "Environment variable copied to clipboard",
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Enable Real OLX Posting</h2>
          <p className="text-muted-foreground">
            Set up real marketplace posting with session management
          </p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="step1">Step 1: Cookies</TabsTrigger>
          <TabsTrigger value="step2">Step 2: Environment</TabsTrigger>
          <TabsTrigger value="verification">Verification</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-5 w-5" />
                Real OLX Posting Setup
              </CardTitle>
              <CardDescription>
                Enable automated posting to actual OLX India with proper session management
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium">What You'll Need:</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>• Active OLX India account</li>
                    <li>• Browser access for one-time login</li>
                    <li>• Environment variable configuration</li>
                    <li>• 5-10 minutes for setup</li>
                  </ul>
                </div>
                
                <div className="space-y-2">
                  <h4 className="font-medium">Safety Features:</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>• Session health monitoring</li>
                    <li>• CAPTCHA detection & handling</li>
                    <li>• Automatic fallback to simulation</li>
                    <li>• Rate limiting protection</li>
                  </ul>
                </div>
              </div>

              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription>
                  <strong>Important:</strong> Real posting will create actual listings on OLX India. 
                  Test with non-commercial items first to verify the system works correctly.
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="step1" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Step 1: Capture OLX Session Cookies</CardTitle>
              <CardDescription>
                Log into your OLX account to capture authentication cookies
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="text-sm space-y-2">
                  <p><strong>Process:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Click "Launch Browser Setup" below</li>
                    <li>Complete login in the opened browser</li>
                    <li>Wait for the dashboard to load completely</li>
                    <li>Close the browser window</li>
                    <li>Cookies will be automatically captured</li>
                  </ol>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => setupSession.mutate()}
                    disabled={setupSession.isPending || cookieSetupStep === 'waiting'}
                    className="flex items-center gap-2"
                  >
                    {setupSession.isPending ? (
                      <>Setting up...</>
                    ) : cookieSetupStep === 'waiting' ? (
                      <>Waiting for login...</>
                    ) : (
                      <>
                        <ExternalLink className="h-4 w-4" />
                        Launch Browser Setup
                      </>
                    )}
                  </Button>
                </div>

                {cookieSetupStep === 'waiting' && (
                  <Alert>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                      Browser window opened. Complete the OLX login process and close the browser 
                      when done. The system will automatically capture your session cookies.
                    </AlertDescription>
                  </Alert>
                )}

                {setupSession.isSuccess && (
                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      Session setup initiated. Check the console logs for the generated 
                      OLX_STORAGE_B64 value after completing login.
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="step2" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Step 2: Enable Real Posting</CardTitle>
              <CardDescription>
                Add environment variable to activate real OLX posting
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="text-sm space-y-2">
                  <p><strong>Add this environment variable:</strong></p>
                  <div className="bg-gray-100 p-3 rounded font-mono text-sm flex items-center justify-between">
                    <code>ENABLE_REAL_OLX_POSTING=true</code>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={copyEnvVariable}
                      className="ml-2"
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>

                <div className="text-sm space-y-2">
                  <p><strong>How to add:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Click on "Secrets" tab in the left sidebar</li>
                    <li>Click "New Secret"</li>
                    <li>Key: <code>ENABLE_REAL_OLX_POSTING</code></li>
                    <li>Value: <code>true</code></li>
                    <li>Save the secret</li>
                    <li>Restart your application</li>
                  </ol>
                </div>

                <Alert>
                  <Settings className="h-4 w-4" />
                  <AlertDescription>
                    After adding both the OLX session cookies and this environment variable, 
                    restart your application to activate real posting mode.
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="verification" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Verification & Testing</CardTitle>
              <CardDescription>
                Confirm real posting is working correctly
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="text-sm space-y-2">
                  <p><strong>Verification Steps:</strong></p>
                  <ol className="list-decimal list-inside space-y-1 ml-2">
                    <li>Check the "OLX Posting Mode" card shows "Real OLX Posting"</li>
                    <li>Use the Testing Dashboard to run session health checks</li>
                    <li>Test with a single non-commercial item first</li>
                    <li>Monitor console logs for real posting confirmations</li>
                    <li>Verify listings appear on your OLX account</li>
                  </ol>
                </div>

                <Alert variant="destructive">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Important:</strong> Real posting will create actual public listings. 
                    Start with test items to ensure everything works as expected.
                  </AlertDescription>
                </Alert>

                <div className="text-sm text-muted-foreground">
                  <p><strong>Troubleshooting:</strong> If posting fails, check:</p>
                  <ul className="list-disc list-inside space-y-1 ml-2">
                    <li>OLX session hasn't expired (re-run cookie setup if needed)</li>
                    <li>Environment variable is set correctly</li>
                    <li>Application was restarted after configuration</li>
                    <li>Check console logs for specific error messages</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}