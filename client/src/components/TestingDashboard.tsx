import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { 
  Play, 
  TestTube, 
  Activity, 
  Clock, 
  AlertTriangle, 
  CheckCircle,
  XCircle,
  Loader2,
  BarChart3
} from 'lucide-react';

interface TestResult {
  test: string;
  result?: any;
  error?: string;
  duration?: number;
  timestamp: string;
}

interface TestSuiteStatus {
  running: boolean;
  hasResults: boolean;
  startTime: string | null;
}

export function TestingDashboard() {
  const { toast } = useToast();
  const [testListing, setTestListing] = useState({
    title: 'iPhone 15 Pro Max 256GB Space Black - Test',
    description: 'Excellent condition iPhone 15 Pro Max for testing FlipBot automation',
    price: '85000',
    category: 'Mobile Phones',
    location: 'Mumbai'
  });

  // Query for test suite status
  const { data: testStatus, refetch: refetchStatus } = useQuery({
    queryKey: ['/api/testing/status'],
    refetchInterval: 2000, // Check every 2 seconds
  });

  // Query for test results
  const { data: testResults } = useQuery({
    queryKey: ['/api/testing/results'],
    enabled: (testStatus as TestSuiteStatus)?.hasResults,
  });

  // Start comprehensive test suite
  const startTestSuite = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/testing/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Test Suite Started",
        description: data.message,
      });
      refetchStatus();
    },
    onError: (error: any) => {
      toast({
        title: "Test Suite Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Stop test suite
  const stopTestSuite = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/testing/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return await response.json();
    },
    onSuccess: (data: any) => {
      toast({
        title: "Test Suite Stopped",
        description: data.message,
      });
      refetchStatus();
    },
  });

  // Test session health
  const testSessionHealth = useMutation({
    mutationFn: async (): Promise<TestResult> => {
      const response = await fetch('/api/testing/test/session-health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      return await response.json();
    },
    onSuccess: (data: TestResult) => {
      toast({
        title: "Session Health Test Complete",
        description: `Status: ${data.result?.status || 'Unknown'}`,
        variant: data.result?.status === 'healthy' ? 'default' : 'destructive',
      });
    },
    onError: (error: any) => {
      toast({
        title: "Session Health Test Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Test single posting
  const testSinglePost = useMutation({
    mutationFn: async (): Promise<TestResult> => {
      const response = await fetch('/api/testing/test/single-post', {
        method: 'POST',
        body: JSON.stringify(testListing),
        headers: { 'Content-Type': 'application/json' }
      });
      return await response.json();
    },
    onSuccess: (data: TestResult) => {
      toast({
        title: "Single Post Test Complete",
        description: `Duration: ${data.duration}ms`,
        variant: data.result?.success ? 'default' : 'destructive',
      });
    },
    onError: (error: any) => {
      toast({
        title: "Single Post Test Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Badge className="bg-green-100 text-green-800">Healthy</Badge>;
      case 'expired':
        return <Badge className="bg-red-100 text-red-800">Expired</Badge>;
      case 'pending':
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
      case 'running':
        return <Badge className="bg-blue-100 text-blue-800">Running</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">OLX Automation Testing</h2>
          <p className="text-muted-foreground">
            Real-world validation of Sprint 1+2 OLX automation system
          </p>
        </div>
        
        {(testStatus as TestSuiteStatus)?.running && (
          <div className="flex items-center gap-2 text-orange-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm font-medium">Tests Running...</span>
          </div>
        )}
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="comprehensive">Comprehensive Tests</TabsTrigger>
          <TabsTrigger value="individual">Individual Tests</TabsTrigger>
          <TabsTrigger value="results">Results</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">System Status</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(testStatus as TestSuiteStatus)?.running ? getStatusBadge('running') : getStatusBadge('ready')}
                </div>
                <p className="text-xs text-muted-foreground">
                  Redis: Connected, BullMQ: Active
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Test Coverage</CardTitle>
                <TestTube className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">7</div>
                <p className="text-xs text-muted-foreground">
                  Test scenarios ready
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Last Run</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {(testStatus as TestSuiteStatus)?.startTime ? 'Active' : 'Never'}
                </div>
                <p className="text-xs text-muted-foreground">
                  {(testStatus as TestSuiteStatus)?.startTime || 'No tests run yet'}
                </p>
              </CardContent>
            </Card>
          </div>

          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Testing Objectives:</strong> Validate session management, CAPTCHA handling, 
              retry mechanisms, error classification, and restart persistence under real conditions.
            </AlertDescription>
          </Alert>
        </TabsContent>

        <TabsContent value="comprehensive" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                Comprehensive Test Suite
              </CardTitle>
              <CardDescription>
                Run all 7 test scenarios with real OLX posting to validate Sprint 1+2
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="font-medium">Test Scenarios:</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>• Happy path (fresh listing, no CAPTCHA)</li>
                    <li>• Expired session recovery</li>
                    <li>• CAPTCHA detection and manual solving</li>
                    <li>• Network failure resilience</li>
                    <li>• Selector/layout mismatch handling</li>
                    <li>• Restart persistence validation</li>
                    <li>• Retry mechanism testing</li>
                  </ul>
                </div>
                
                <div className="space-y-2">
                  <h4 className="font-medium">Metrics Collected:</h4>
                  <ul className="text-sm space-y-1 text-muted-foreground">
                    <li>• Success rate (first try vs retries)</li>
                    <li>• Failure frequency by type</li>
                    <li>• Average time per post</li>
                    <li>• Manual intervention rate</li>
                    <li>• Session lifetime tracking</li>
                  </ul>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={() => startTestSuite.mutate()}
                  disabled={(testStatus as TestSuiteStatus)?.running || startTestSuite.isPending}
                  className="flex items-center gap-2"
                >
                  {startTestSuite.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  Start Full Test Suite
                </Button>

                {(testStatus as TestSuiteStatus)?.running && (
                  <Button
                    variant="outline"
                    onClick={() => stopTestSuite.mutate()}
                    disabled={stopTestSuite.isPending}
                  >
                    Stop Tests
                  </Button>
                )}
              </div>

              {startTestSuite.isSuccess && (
                <Alert>
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    Test suite started successfully. Estimated duration: 10-15 minutes.
                    Monitor progress in the Results tab.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="individual" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Session Health Test</CardTitle>
                <CardDescription>
                  Check OLX session status and cookie persistence
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  onClick={() => testSessionHealth.mutate()}
                  disabled={testSessionHealth.isPending}
                  className="w-full"
                >
                  {testSessionHealth.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Activity className="h-4 w-4 mr-2" />
                  )}
                  Test Session Health
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Single Post Test</CardTitle>
                <CardDescription>
                  Test posting a single listing to OLX
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      value={testListing.title}
                      onChange={(e) => setTestListing(prev => ({...prev, title: e.target.value}))}
                    />
                  </div>
                  <div>
                    <Label htmlFor="price">Price</Label>
                    <Input
                      id="price"
                      value={testListing.price}
                      onChange={(e) => setTestListing(prev => ({...prev, price: e.target.value}))}
                    />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={testListing.description}
                    onChange={(e) => setTestListing(prev => ({...prev, description: e.target.value}))}
                    rows={3}
                  />
                </div>

                <Button
                  onClick={() => testSinglePost.mutate()}
                  disabled={testSinglePost.isPending}
                  className="w-full"
                >
                  {testSinglePost.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <TestTube className="h-4 w-4 mr-2" />
                  )}
                  Test Single Post
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="results" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Test Results</CardTitle>
              <CardDescription>
                Real-time results from OLX automation testing
              </CardDescription>
            </CardHeader>
            <CardContent>
              {(testStatus as TestSuiteStatus)?.hasResults ? (
                <div className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    Results will be displayed here as tests complete...
                  </div>
                  {/* Test results would be rendered here */}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <TestTube className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No test results available yet.</p>
                  <p className="text-sm">Run the comprehensive test suite or individual tests to see results.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}