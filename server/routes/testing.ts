import { Router } from 'express';
import { OLXTestSuite } from '../testing/olxTestSuite';
import { isAuthenticated } from '../replitAuth';

const router = Router();

let testSuite: OLXTestSuite | null = null;
let testRunning = false;
let testResults: any = null;

// Start comprehensive test suite
router.post('/start', isAuthenticated, async (req, res) => {
  if (testRunning) {
    return res.status(400).json({ 
      message: 'Test suite already running',
      status: 'running'
    });
  }

  try {
    testRunning = true;
    testResults = null;
    testSuite = new OLXTestSuite();
    
    console.log('🚀 Starting OLX test suite from API request');
    
    // Run tests in background
    testSuite.runComprehensiveTests()
      .then(() => {
        testRunning = false;
        console.log('✅ Test suite completed');
      })
      .catch((error) => {
        testRunning = false;
        console.error('❌ Test suite failed:', error);
      });

    res.json({
      message: 'Test suite started successfully',
      status: 'running',
      estimatedDuration: '10-15 minutes'
    });

  } catch (error) {
    testRunning = false;
    console.error('Failed to start test suite:', error);
    res.status(500).json({ 
      message: 'Failed to start test suite',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// Get test status
router.get('/status', isAuthenticated, (req, res) => {
  res.json({
    running: testRunning,
    hasResults: testResults !== null,
    startTime: testSuite ? new Date().toISOString() : null
  });
});

// Get test results
router.get('/results', isAuthenticated, (req, res) => {
  if (!testResults && !testRunning) {
    return res.status(404).json({
      message: 'No test results available. Run tests first.'
    });
  }

  res.json({
    running: testRunning,
    results: testResults || { message: 'Tests still running...' }
  });
});

// Stop running tests
router.post('/stop', isAuthenticated, (req, res) => {
  if (!testRunning) {
    return res.status(400).json({
      message: 'No tests currently running'
    });
  }

  testRunning = false;
  testSuite = null;
  
  res.json({
    message: 'Test suite stopped',
    status: 'stopped'
  });
});

// Individual test endpoints
router.post('/test/session-health', isAuthenticated, async (req, res) => {
  try {
    // Mock session health check for now
    const result = { 
      status: 'healthy', 
      message: 'Mock session health check - OLXBot integration pending',
      lastChecked: new Date().toISOString()
    };
    
    res.json({
      test: 'session-health',
      result,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      test: 'session-health',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

router.post('/test/single-post', isAuthenticated, async (req, res) => {
  try {
    const { title, description, price, category, location } = req.body;
    
    if (!title || !description || !price) {
      return res.status(400).json({
        message: 'Missing required fields: title, description, price'
      });
    }

    // Mock posting test for now
    const startTime = Date.now();
    
    // Simulate posting delay
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));
    
    const result = {
      success: Math.random() > 0.2, // 80% success rate for testing
      postId: `test-${Date.now()}`,
      url: `https://olx.in/test/${Date.now()}`,
      error: Math.random() > 0.8 ? 'Mock posting error for testing' : null
    };
    
    console.log('Mock posting test with data:', {
      title,
      description, 
      price,
      category: category || 'Electronics',
      location: location || 'Mumbai',
      images: []
    });

    const duration = Date.now() - startTime;

    res.json({
      test: 'single-post',
      result,
      duration,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      test: 'single-post',
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

export { router as testingRoutes };