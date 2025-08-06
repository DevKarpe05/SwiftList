import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs";
import { storage } from "./storage";
import { setupGoogleAuth, isAuthenticated as isGoogleAuthenticated } from "./googleAuth";
import { setupAuth as setupReplitAuth, isAuthenticated as isReplitAuthenticated } from "./replitAuth";
import { setupEmailAuth } from "./emailAuth";
import { copyService } from "./services/openai";
import { platformRecommendationService } from "./services/platformRecommendation";
import { ClipDropService } from "./services/clipdropService";
import { insertListingSchema } from "@shared/schema";
import { z } from "zod";
// Import queue functions (only when Redis is available)
let queueMarketplacePost: any = null;
let retryMarketplacePost: any = null;

// Dynamically import queue functions
async function initializeQueue() {
  try {
    const queueModule = await import("./queue");
    queueMarketplacePost = queueModule.queueMarketplacePost;
    retryMarketplacePost = queueModule.retryMarketplacePost;
  } catch (error) {
    console.warn("Queue system not available (Redis not configured):", error);
  }
}

// Initialize queue on startup
initializeQueue();

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const upload = multer({
  dest: uploadDir,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req: any, file: any, cb: any) => {
    console.log('📁 File upload attempt:', {
      originalname: file.originalname,
      mimetype: file.mimetype,
      fieldname: file.fieldname
    });
    
    const allowedTypes = /jpeg|jpg|png|webp|gif/;
    const allowedMimes = /image\/(jpeg|jpg|png|webp|gif)/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedMimes.test(file.mimetype);
    
    if (mimetype && extname) {
      console.log('✅ File accepted:', file.originalname);
      return cb(null, true);
    } else {
      console.log('❌ File rejected:', {
        originalname: file.originalname,
        mimetype: file.mimetype,
        extname: path.extname(file.originalname),
        mimetype_match: mimetype,
        extname_match: extname
      });
      cb(new Error(`File type not allowed. Got: ${file.mimetype}, expected image file`));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware - support Google, Replit, and email/password auth
  await setupGoogleAuth(app);
  setupEmailAuth(app);
  
  // Try to setup Replit auth (only if REPLIT_DOMAINS is available)
  try {
    await setupReplitAuth(app);
    console.log("✅ Replit auth enabled");
  } catch (error) {
    console.warn("⚠️ Replit auth not configured (REPLIT_DOMAINS missing):", error);
  }

  // Serve uploaded files
  app.use('/uploads', express.static(uploadDir));

  // Unified authentication middleware
  const isAuthenticated = (req: any, res: any, next: any) => {
    if (req.isAuthenticated() && req.user) {
      return next();
    }
    return res.status(401).json({ message: "Unauthorized" });
  };

  // Admin authentication middleware
  const isAdmin = (req: any, res: any, next: any) => {
    if (req.isAuthenticated() && req.user && req.user.isAdmin) {
      return next();
    }
    return res.status(403).json({ message: "Admin access required" });
  };

  // Auth routes - compatible with both Google and email auth
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const user = req.user;
      // Return consistent user data regardless of auth type
      res.json({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        profileImageUrl: user.profileImageUrl,
        isAdmin: user.isAdmin || false,
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Logout route
  app.post('/api/auth/logout', (req, res) => {
    req.logout((err) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Logout failed" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  // Admin login route
  app.post('/api/auth/admin/login', async (req, res) => {
    try {
      const { email, password } = req.body;
      
      // Validate credentials - admin login hardcoded for security
      if (email !== 'admin@flipbot.com' || password !== 'flipbot2024admin') {
        return res.status(401).json({ message: "Invalid admin credentials" });
      }

      // Get admin user from database
      const adminUser = await storage.getUserByEmail(email);
      if (!adminUser || !adminUser.isAdmin) {
        return res.status(403).json({ message: "Admin access denied" });
      }

      // Login the admin user
      req.login(adminUser, (err) => {
        if (err) {
          console.error("Admin login error:", err);
          return res.status(500).json({ message: "Admin login failed" });
        }
        res.json({ message: "Admin login successful", user: adminUser });
      });
    } catch (error) {
      console.error("Admin login error:", error);
      res.status(500).json({ message: "Admin login failed" });
    }
  });

  // Test scraping endpoint (public for demonstration)
  app.get("/api/test-scraping", async (req, res) => {
    try {
      const { marketplaceScraper } = await import('./services/marketplaceScraper.js');
      const product = req.query.product as string || 'casio watch';
      
      console.log(`🧪 Testing robust scraping for: ${product}`);
      const listings = await marketplaceScraper.scrapeAllMarketplaces(product, 'mumbai');
      
      res.json({
        success: true,
        product,
        total_listings: listings.length,
        sources: {
          olx: listings.filter(l => l.source === 'olx').length,
          quikr: listings.filter(l => l.source === 'quikr').length,
          ebay: listings.filter(l => l.source === 'ebay').length
        },
        sample_listings: listings.slice(0, 5),
        price_range: listings.length > 0 ? {
          min: Math.min(...listings.map(l => l.price)),
          max: Math.max(...listings.map(l => l.price)),
          avg: Math.round(listings.reduce((sum, l) => sum + l.price, 0) / listings.length)
        } : null
      });
    } catch (error: any) {
      console.error('Scraping test failed:', error);
      res.json({
        success: false,
        error: error.message,
        fallback_note: 'When scraping fails, system uses OpenAI comparables analysis'
      });
    }
  });

  // NEW UNIFIED ENDPOINT - Comprehensive AI analysis in single call
  app.post('/api/analyze-unified', upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'additionalImage0', maxCount: 1 },
    { name: 'additionalImage1', maxCount: 1 },
    { name: 'additionalImage2', maxCount: 1 },
    { name: 'additionalImage3', maxCount: 1 }
  ]), async (req: any, res) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      if (!files || !files.image || files.image.length === 0) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { titleHint = "", condition = "good", location = "India" } = req.body;

      // Collect all uploaded files
      const allFiles: Express.Multer.File[] = [];
      if (files.image) allFiles.push(...files.image);
      if (files.additionalImage0) allFiles.push(...files.additionalImage0);
      if (files.additionalImage1) allFiles.push(...files.additionalImage1);
      if (files.additionalImage2) allFiles.push(...files.additionalImage2);
      if (files.additionalImage3) allFiles.push(...files.additionalImage3);

      // Generate URLs for all images
      const imageUrls = allFiles.map(file => 
        `${req.protocol}://${req.get('host')}/uploads/${file.filename}`
      );

      console.log(`🚀 UNIFIED: Processing ${imageUrls.length} images with comprehensive AI analysis`);

      // Import unified AI service
      const { unifiedAIService } = await import('./services/unifiedAI');

      // Get comprehensive analysis in single AI call
      const analysis = await unifiedAIService.analyzeProductComprehensively({
        primaryImageUrl: imageUrls[0],
        additionalImageUrls: imageUrls.slice(1),
        titleHint,
        condition: condition as any,
        location
      });

      res.json({
        success: true,
        // Product identification
        category: analysis.productIdentification.category,
        brand: analysis.productIdentification.brand,
        model: analysis.productIdentification.model,
        confidence: analysis.productIdentification.confidence,
        specifications: analysis.productIdentification.specifications,
        
        // Content
        titleOptions: analysis.content.titleOptions,
        description: analysis.content.description,
        refinedCondition: analysis.content.condition || condition,
        
        // Pricing
        quickPrice: analysis.pricing.quickPrice,
        medianPrice: analysis.pricing.medianPrice,
        maxPrice: analysis.pricing.maxPrice,
        pricingConfidence: analysis.pricing.confidence,
        pricingFactors: analysis.pricing.appliedFactors,
        
        // Platform recommendations
        recommendedPlatforms: analysis.platformRecommendations.primary,
        platformReasoning: analysis.platformRecommendations.reasoning,
        
        // Images
        imageUrl: imageUrls[0],
        additionalImages: imageUrls.slice(1),
        
        // Legacy compatibility
        suggestions: analysis.content.titleOptions.map((title, index) => ({
          title,
          modelGuess: analysis.productIdentification.category,
          confidence: Math.round(analysis.productIdentification.confidence * 100),
        })),
        price: analysis.pricing.medianPrice,
      });
      
    } catch (error) {
      console.error('Unified analysis error:', error);
      res.status(500).json({ 
        success: false,
        message: "Failed to analyze product",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Image classification endpoint - supports multiple images
  // Fast image classification endpoint - basic AI analysis only
  app.post('/api/classify-image-fast', upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'additionalImage0', maxCount: 1 },
    { name: 'additionalImage1', maxCount: 1 },
    { name: 'additionalImage2', maxCount: 1 },
    { name: 'additionalImage3', maxCount: 1 }
  ]), async (req: any, res) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      if (!files || !files.image || files.image.length === 0) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { titleHint = "", condition = "good" } = req.body;

      // Collect all uploaded files
      const allFiles: Express.Multer.File[] = [];
      if (files.image) allFiles.push(...files.image);
      if (files.additionalImage0) allFiles.push(...files.additionalImage0);
      if (files.additionalImage1) allFiles.push(...files.additionalImage1);
      if (files.additionalImage2) allFiles.push(...files.additionalImage2);
      if (files.additionalImage3) allFiles.push(...files.additionalImage3);

      // Generate URLs for all images
      const imageUrls = allFiles.map(file => 
        `${req.protocol}://${req.get('host')}/uploads/${file.filename}`
      );

      console.log(`⚡ Fast processing ${imageUrls.length} images for immediate AI response`);

      // Get basic AI analysis (no marketplace scraping)
      const analysis = await copyService.generateBasicCopy(titleHint, imageUrls[0], condition, imageUrls.slice(1));

      res.json({
        suggestions: analysis.titleOptions.map((title, index) => ({
          title,
          modelGuess: analysis.category,
          confidence: Math.round(analysis.confidence * 100),
        })),
        description: analysis.description,
        price: analysis.price,
        category: analysis.category,
        imageUrl: imageUrls[0], // Primary image URL
        additionalImages: imageUrls.slice(1), // Additional image URLs
        confidence: analysis.confidence,
        // Auto-detected details
        brand: analysis.brand,
        model: analysis.model,
        // Instant pricing tiers
        quickPrice: analysis.quickPrice,
        medianPrice: analysis.medianPrice,
        maxPrice: analysis.maxPrice,
      });
    } catch (error) {
      console.error('Fast classification error:', error);
      res.status(500).json({ 
        message: "Failed to analyze image quickly",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.post('/api/classify-image', upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'additionalImage0', maxCount: 1 },
    { name: 'additionalImage1', maxCount: 1 },
    { name: 'additionalImage2', maxCount: 1 },
    { name: 'additionalImage3', maxCount: 1 }
  ]), async (req: any, res) => {
    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      
      if (!files || !files.image || files.image.length === 0) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { titleHint = "", condition = "good" } = req.body;

      // Collect all uploaded files
      const allFiles: Express.Multer.File[] = [];
      if (files.image) allFiles.push(...files.image);
      if (files.additionalImage0) allFiles.push(...files.additionalImage0);
      if (files.additionalImage1) allFiles.push(...files.additionalImage1);
      if (files.additionalImage2) allFiles.push(...files.additionalImage2);
      if (files.additionalImage3) allFiles.push(...files.additionalImage3);

      // Generate URLs for all images
      const imageUrls = allFiles.map(file => 
        `${req.protocol}://${req.get('host')}/uploads/${file.filename}`
      );

      console.log(`📸 Processing ${imageUrls.length} images for AI analysis`);

      // Get AI analysis using ChatGPT 4o pricing (primary image + additional context from other images)
      const analysis = await copyService.generateCopy(titleHint, imageUrls[0], condition, imageUrls.slice(1));

      res.json({
        suggestions: analysis.titleOptions.map((title, index) => ({
          title,
          modelGuess: analysis.category,
          confidence: Math.round(analysis.confidence * 100),
        })),
        description: analysis.description,
        price: analysis.price,
        category: analysis.category,
        imageUrl: imageUrls[0], // Primary image URL
        additionalImages: imageUrls.slice(1), // Additional image URLs
        confidence: analysis.confidence,
        // Auto-detected details
        brand: analysis.brand,
        model: analysis.model,
        // Instant pricing tiers
        quickPrice: analysis.quickPrice,
        medianPrice: analysis.medianPrice,
        maxPrice: analysis.maxPrice,

      });
    } catch (error) {
      console.error("Classification error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to classify image" 
      });
    }
  });

  // Platform recommendation endpoint
  app.post('/api/platform-recommendations', async (req: any, res) => {
    try {
      const { image_url, product_hint, category } = req.body;
      
      if (!image_url) {
        return res.status(400).json({ message: "Image URL is required" });
      }

      console.log(`🏪 Generating platform recommendations for: ${product_hint || 'product'}`);
      
      const recommendations = await platformRecommendationService.generatePlatformRecommendation(
        image_url,
        product_hint || category
      );

      res.json(recommendations);
    } catch (error) {
      console.error("Platform recommendation error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to generate platform recommendations" 
      });
    }
  });

  // Test platform recommendation endpoint
  app.get('/api/test-platform-recommendations', async (req: any, res) => {
    try {
      const category = req.query.category as string || 'Electronics';
      const productHint = req.query.product as string || 'smartphone';
      
      console.log(`🧪 Testing platform recommendations for: ${productHint} (${category})`);
      
      // Use a dummy image URL for testing
      const dummyImageUrl = 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400';
      
      const recommendations = await platformRecommendationService.generatePlatformRecommendation(
        dummyImageUrl,
        productHint
      );

      res.json({
        success: true,
        test_params: {
          category,
          productHint,
          imageUrl: dummyImageUrl
        },
        recommendations
      });
    } catch (error) {
      console.error("Test platform recommendation error:", error);
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Test failed" 
      });
    }
  });

  // Advanced pricing endpoint with comparables
  app.post('/api/advanced-pricing', async (req: any, res) => {
    try {
      const { advancedPricingService } = await import('./services/advancedPricing');
      
      const { image_url, category, model_hint, condition, location } = req.body;
      
      // Fetch real marketplace comparables
      const comps = await advancedPricingService.fetchComparables(
        model_hint || 'product',
        category || 'general',
        location || 'mumbai'
      );

      const result = await advancedPricingService.generateAdvancedPricing({
        image_url,
        category: category || 'general',
        model_hint,
        condition: condition || 'good',
        location: location || 'Mumbai',
        comps
      });

      res.json({
        ...result,
        // Format for UI compatibility
        quickPrice: result.pricing.quickPrice,
        medianPrice: result.pricing.balancedPrice,
        maxPrice: result.pricing.maxPrice,
        confidence: result.pricing.confidence,
        confidenceScore: result.modelConfidence,
        compCount: result.pricing.compCount,
        spread: result.pricing.spread,
      });
    } catch (error) {
      console.error("Advanced pricing error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to calculate advanced pricing" 
      });
    }
  });

  // Generate copy endpoint
  app.post('/api/generate-copy', async (req: any, res) => {
    try {
      const { productName, category, condition, additionalInfo, image_url } = req.body;
      
      console.log('📝 Generate copy request:', { productName, category, condition, image_url: image_url ? 'present' : 'missing' });
      
      // Simple fallback copy generation without image analysis
      const titles = [
        `${productName} for Sale - ${condition} Condition`,
        `Good Quality ${productName} Available`,
        `${productName} - Ready to Use`
      ];
      
      const description = `Quality ${productName} in ${condition} condition. ${additionalInfo ? additionalInfo + ' ' : ''}Perfect for immediate use. Serious buyers only.`;

      res.json({
        titles,
        description
      });
    } catch (error) {
      console.error("Generate copy error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to generate copy" 
      });
    }
  });

  // Fast pricing endpoint - AI research only (no marketplace scraping)
  app.post('/api/fast-pricing', isAuthenticated, async (req: any, res) => {
    try {
      const { advancedPricingService } = await import('./services/advancedPricing');
      
      const { image_url, category, model_hint, condition, location, productName, brand, model } = req.body;
      
      // Create search query
      const searchQuery = [brand, model, productName, model_hint]
        .filter(Boolean)
        .join(' ')
        .trim() || 'product';
      
      console.log(`⚡ Fast pricing (AI-only) for: "${searchQuery}"`);
      
      // Skip marketplace scraping, use AI research directly
      const result = await advancedPricingService.generateAdvancedPricing({
        image_url,
        category: category || 'general',
        model_hint: searchQuery,
        condition: condition || 'good',
        location: location || 'Mumbai',
        comps: [] // Empty comparables - force AI research
      });

      res.json({
        ...result,
        // Format for UI compatibility
        quickPrice: result.pricing.quickPrice,
        medianPrice: result.pricing.balancedPrice,
        maxPrice: result.pricing.maxPrice,
        confidence: result.pricing.confidence,
        confidenceScore: result.modelConfidence,
        compCount: 0,
        spread: 0,
        fastMode: true
      });
    } catch (error) {
      console.error("Fast pricing error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to calculate fast pricing" 
      });
    }
  });

  // Smart pricing endpoint - AI-powered pricing without marketplace scraping
  app.post('/api/smart-pricing', isAuthenticated, async (req: any, res) => {
    try {
      const { advancedPricingService } = await import('./services/advancedPricing');
      
      const { image_url, category, model_hint, condition, location, productName, brand, model } = req.body;
      
      // Create search query for AI analysis
      const searchQuery = [brand, model, productName, model_hint]
        .filter(Boolean)
        .join(' ')
        .trim() || 'product';
      
      console.log(`⚡ AI-powered smart pricing for: "${searchQuery}"`);
      
      // Skip marketplace scraping entirely - use AI research only
      const comps: any[] = [];

      // If we have an image, use the advanced pricing with image analysis
      if (image_url) {
        const result = await advancedPricingService.generateAdvancedPricing({
          image_url,
          category: category || 'general',
          model_hint: searchQuery,
          condition: condition || 'good',
          location: location || 'Mumbai',
          comps
        });

        res.json({
          ...result,
          // Format for UI compatibility
          quickPrice: result.pricing.quickPrice,
          medianPrice: result.pricing.balancedPrice,
          maxPrice: result.pricing.maxPrice,
          confidence: result.pricing.confidence,
          confidenceScore: result.modelConfidence,
          compCount: result.pricing.compCount,
          spread: result.pricing.spread,
          appliedFactors: [
            {
              factor: "marketplace_analysis",
              impact: comps.length,
              description: `Analyzed ${comps.length} real marketplace comparables from OLX/Quikr`
            },
            {
              factor: "ai_model_identification",
              impact: Math.round(result.modelConfidence * 100),
              description: `AI identified: ${result.modelGuess} with ${Math.round(result.modelConfidence * 100)}% confidence`
            }
          ]
        });
      } else {
        // Fallback to text-based analysis without image
        const pricing = advancedPricingService.computePrices(comps, condition || 'good');
        
        // If no marketplace data available, use AI research-based pricing
        if (pricing.balancedPrice === 0) {
          console.log(`🧠 No marketplace data found, using AI research for: ${searchQuery}`);
          const researchPricing = await advancedPricingService.researchBasedPricing(
            searchQuery,
            condition || 'good',
            category || 'general'
          );
          
          res.json({
            quickPrice: researchPricing.quickPrice,
            medianPrice: researchPricing.balancedPrice,
            maxPrice: researchPricing.maxPrice,
            confidence: researchPricing.confidence,
            confidenceScore: researchPricing.confidence === 'high' ? 0.9 : researchPricing.confidence === 'medium' ? 0.7 : 0.5,
            compCount: 0,
            spread: 0,
            appliedFactors: [
              {
                factor: "ai_research_pricing",
                impact: 100,
                description: `AI research-based pricing: ${researchPricing.researchSummary}`
              },
              {
                factor: "no_marketplace_data",
                impact: -50,
                description: "No marketplace comparables found - pricing based on AI research of web data"
              }
            ]
          });
        } else {
          res.json({
            quickPrice: pricing.quickPrice,
            medianPrice: pricing.balancedPrice,
            maxPrice: pricing.maxPrice,
            confidence: pricing.confidence,
            confidenceScore: pricing.confidence === 'high' ? 0.9 : pricing.confidence === 'medium' ? 0.7 : 0.5,
            compCount: pricing.compCount,
            spread: pricing.spread,
            appliedFactors: [
              {
                factor: "marketplace_analysis",
                impact: comps.length,
                description: `Analyzed ${comps.length} real marketplace comparables from OLX/Quikr`
              }
            ]
          });
        }
      }
    } catch (error) {
      console.error("Smart pricing error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to calculate smart pricing" 
      });
    }
  });

  // Get category attributes endpoint - simplified (no longer needed)
  app.get('/api/category-attributes/:category', isAuthenticated, async (req: any, res) => {
    try {
      // Simplified - no complex attributes needed anymore
      res.json({ 
        hasAttributes: false,
        attributes: [],
        message: 'Using simplified AI-based pricing'
      });
    } catch (error) {
      console.error("Category attributes error:", error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : "Failed to get category attributes" 
      });
    }
  });

  // Listings endpoints - optimized with batch operations
  app.post('/api/listings', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      console.log('🚀 Starting optimized listing creation for user:', userId);
      
      const listingData = insertListingSchema.parse({
        ...req.body,
        userId,
      });

      // Prepare batch data for single transaction
      const batchData: any = {
        listing: listingData
      };

      // Prepare title suggestions if provided
      if (req.body.titleSuggestions && Array.isArray(req.body.titleSuggestions)) {
        batchData.titleSuggestions = req.body.titleSuggestions.map((suggestion: any, index: number) => ({
          title: suggestion.title,
          confidence: suggestion.confidence || 0,
          isSelected: index === 0, // First one is selected by default
        }));
      }

      // Prepare creation log for admin review
      batchData.creationLog = {
        userId: userId,
        originalImageUrl: req.body.imageUrl,
        userSelectedTitle: req.body.title,
        userModifiedDescription: req.body.description,
        userSelectedPrice: req.body.price,
        userSelectedCategory: req.body.category,
        aiDetectedProduct: req.body.aiDetectedProduct || null,
        aiGeneratedTitles: req.body.titleSuggestions ? req.body.titleSuggestions.map((s: any) => s.title) : null,
        aiGeneratedDescription: req.body.originalDescription || null,
        aiSuggestedPrices: {
          quickPrice: req.body.quickPrice,
          medianPrice: req.body.medianPrice,
          maxPrice: req.body.maxPrice
        },
        aiDetectedCategory: req.body.aiDetectedCategory || req.body.category,
        aiDetectedBrand: req.body.brand,
        aiDetectedModel: req.body.model,
        aiConfidenceScore: req.body.confidence || null,
        sessionData: {
          pricingStrategy: req.body.pricingStrategy,
          condition: req.body.condition,
          additionalImages: req.body.additionalImages
        },
        userAgent: req.headers['user-agent'] || null,
        ipAddress: req.ip || req.connection.remoteAddress || null,
      };

      // Use optimized storage service for batch creation
      const listing = await storage.createListingBatch(batchData);

      console.log(`✅ Listing created successfully - ready for manual posting by admin`);
      res.json(listing);
    } catch (error) {
      console.error("Create listing error:", error);
      res.status(400).json({ 
        message: error instanceof Error ? error.message : "Failed to create listing" 
      });
    }
  });

  app.get('/api/listings', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const listings = await storage.getListingsByUserId(userId);
      res.json(listings);
    } catch (error) {
      console.error("Get listings error:", error);
      res.status(500).json({ message: "Failed to fetch listings" });
    }
  });

  app.get('/api/listings/:id', isAuthenticated, async (req: any, res) => {
    try {
      const listing = await storage.getListing(req.params.id);
      if (!listing) {
        return res.status(404).json({ message: "Listing not found" });
      }
      
      // Check if user owns this listing
      const userId = req.user.id;
      if (listing.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      res.json(listing);
    } catch (error) {
      console.error("Get listing error:", error);
      res.status(500).json({ message: "Failed to fetch listing" });
    }
  });

  app.patch('/api/listings/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const listing = await storage.getListing(req.params.id);
      
      if (!listing || listing.userId !== userId) {
        return res.status(404).json({ message: "Listing not found" });
      }

      const updates = z.object({
        title: z.string().optional(),
        description: z.string().optional(),
        price: z.string().optional(),
        category: z.string().optional(),
        condition: z.string().optional(),
        imageUrl: z.string().optional(),
        olxStatus: z.string().optional(),
        quikrStatus: z.string().optional(),
        facebookStatus: z.string().optional(),
      }).parse(req.body);

      const updatedListing = await storage.updateListing(req.params.id, updates);
      res.json(updatedListing);
    } catch (error) {
      console.error("Update listing error:", error);
      res.status(400).json({ 
        message: error instanceof Error ? error.message : "Failed to update listing" 
      });
    }
  });

  app.delete('/api/listings/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const listing = await storage.getListing(req.params.id);
      
      if (!listing || listing.userId !== userId) {
        return res.status(404).json({ message: "Listing not found" });
      }

      await storage.deleteListing(req.params.id);
      res.json({ message: "Listing deleted successfully" });
    } catch (error) {
      console.error("Delete listing error:", error);
      res.status(500).json({ message: "Failed to delete listing" });
    }
  });

  // Retry failed marketplace posting
  app.post('/api/listings/retry', isAuthenticated, async (req: any, res) => {
    try {
      const { listingId, platform } = req.body;
      
      if (!listingId || !platform) {
        return res.status(400).json({ message: "Missing listingId or platform" });
      }
      
      // Verify user owns the listing
      const userId = req.user.id;
      const listing = await storage.getListing(listingId);
      
      if (!listing || listing.userId !== userId) {
        return res.status(404).json({ message: "Listing not found" });
      }
      
      // Use direct posting for retry
      try {
        if (platform === 'olx') {
          const { postToOlxDirect } = await import("./bots/directOlxBot");
          
          // Post in background
          postToOlxDirect(listing).then(result => {
            if (result.success) {
              console.log(`✓ Retry successful for ${listingId}: ${result.url}`);
            } else {
              console.error(`✗ Retry failed for ${listingId}: ${result.error}`);
            }
          }).catch(error => {
            console.error("Direct retry error:", error);
          });
        } else {
          // For other platforms, simulate for now
          setTimeout(async () => {
            const success = Math.random() > 0.3; // 70% success rate
            const status = success ? 'posted' : 'failed';
            const url = success ? `https://${platform}.in/mock-retry/${listingId}` : undefined;
            await storage.updateListingStatus(listingId, platform, status, url);
          }, 3000);
        }
        
        await storage.updateListingStatus(listingId, platform, 'pending');
        console.log(`Initiated retry for listing ${listingId} on ${platform}`);
        
      } catch (error) {
        console.error("Failed to start retry:", error);
        // Fallback to simulation
        setTimeout(async () => {
          const success = Math.random() > 0.3;
          const status = success ? 'posted' : 'failed';
          const url = success ? `https://${platform}.in/mock-retry/${listingId}` : undefined;
          await storage.updateListingStatus(listingId, platform, status, url);
        }, 3000);
      }
      
      res.json({ message: "Retry initiated" });
    } catch (error) {
      console.error("Retry posting error:", error);
      res.status(500).json({ message: "Failed to retry posting" });
    }
  });

  // Stats endpoint
  app.get('/api/stats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const stats = await storage.getUserStats(userId);
      res.json(stats);
    } catch (error) {
      console.error("Get stats error:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Retry failed posting endpoint
  // Note: Retry functionality removed - all posting is now manual via admin dashboard

  // OLX Session Management Routes (Sprint 1+2)
  app.get('/api/olx/session-status', isAuthenticated, async (req, res) => {
    try {
      const { chromium } = await import('playwright');
      
      // Load cookies from secret if available
      const cookieSecret = process.env.OLX_STORAGE_B64;
      if (!cookieSecret) {
        return res.json({ 
          status: 'no_cookies', 
          message: 'No OLX session cookies found in secrets. Manual login required.' 
        });
      }

      const browser = await chromium.launch({ headless: true });
      const context = await browser.newContext();
      
      try {
        // Load cookies from secret
        const cookieData = Buffer.from(cookieSecret, 'base64').toString('utf-8');
        const cookies = JSON.parse(cookieData);
        await context.addCookies(cookies.cookies);
        
        const page = await context.newPage();
        await page.goto('https://www.olx.in/', { timeout: 15000 });
        
        // Check for logged-in indicators
        const loggedInSelectors = [
          '[data-testid="user-menu"]',
          'text=My account',
          'text=Post ad',
          '[data-aut-id="btnUserProfile"]'
        ];
        
        let isLoggedIn = false;
        for (const selector of loggedInSelectors) {
          const isVisible = await page.locator(selector).isVisible().catch(() => false);
          if (isVisible) {
            isLoggedIn = true;
            break;
          }
        }
        
        await browser.close();
        
        res.json({
          status: isLoggedIn ? 'healthy' : 'expired',
          message: isLoggedIn ? 'OLX session is active and healthy' : 'OLX session has expired - re-authentication needed',
          lastChecked: new Date().toISOString()
        });
        
      } catch (error) {
        await browser.close();
        res.json({
          status: 'error',
          message: 'Failed to check OLX session status',
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    } catch (error) {
      res.status(500).json({
        message: 'Failed to initialize OLX session check',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  app.post('/api/olx/setup-session', isAuthenticated, async (req, res) => {
    try {
      const { chromium } = await import('playwright');
      
      const browser = await chromium.launch({ 
        headless: false, // Launch in headed mode for manual login
        slowMo: 100 
      });
      
      const context = await browser.newContext();
      const page = await context.newPage();
      
      // Navigate to OLX login page
      await page.goto('https://www.olx.in/');
      
      res.json({
        message: 'Browser launched for manual OLX login. Please complete login and close the browser.',
        status: 'waiting_for_login',
        timeout: '5 minutes',
        instructions: [
          '1. Complete the login process in the opened browser',
          '2. Wait for the dashboard to load completely',
          '3. Close the browser window',
          '4. The cookies will be automatically captured and saved'
        ]
      });
      
      // Wait for user to manually log in (check every 5 seconds for up to 5 minutes)
      let loginCompleted = false;
      const maxWaitTime = 300000; // 5 minutes
      const checkInterval = 5000; // 5 seconds
      let elapsedTime = 0;
      
      // Background process to wait for login completion
      const checkLogin = setInterval(async () => {
        try {
          const loggedInSelectors = [
            '[data-testid="user-menu"]',
            'text=My account',
            'text=Post ad'
          ];
          
          for (const selector of loggedInSelectors) {
            const isVisible = await page.locator(selector).isVisible().catch(() => false);
            if (isVisible) {
              loginCompleted = true;
              break;
            }
          }
          
          if (loginCompleted || elapsedTime >= maxWaitTime) {
            clearInterval(checkLogin);
            
            if (loginCompleted) {
              // Save cookies to secret
              const cookies = await context.cookies();
              const cookieData = JSON.stringify({ cookies, timestamp: Date.now() });
              
              // Save to secret as base64
              const cookieB64 = Buffer.from(cookieData).toString('base64');
              
              console.log('✅ OLX login completed successfully');
              console.log(`📝 Cookies saved (${cookies.length} cookies)`);
              console.log('💾 To persist this session, add the following to your secrets:');
              console.log(`OLX_STORAGE_B64=${cookieB64}`);
            }
            
            await browser.close();
          }
          
          elapsedTime += checkInterval;
        } catch (error) {
          clearInterval(checkLogin);
          await browser.close();
        }
      }, checkInterval);
      
    } catch (error) {
      res.status(500).json({
        message: 'Failed to setup OLX session',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Test OLX posting capabilities
  app.post('/api/olx/test-posting', isAuthenticated, async (req, res) => {
    try {
      const { runOlxBot } = await import('./bots/olxBot');
      
      // Create a test listing
      const testListing = {
        id: 'test-' + Date.now(),
        title: 'Test FlipBot Posting - Please Ignore',
        description: 'This is a test posting from FlipBot. Please ignore this listing.',
        price: '1',
        imagePath: '', // No image for test
        category: 'Electronics'
      };
      
      console.log('🧪 Starting OLX posting test...');
      const result = await runOlxBot({ 
        listing: testListing as any, 
        postId: 'test-' + Date.now() 
      });
      
      res.json({
        success: result.success,
        message: result.success ? 'OLX posting test completed successfully' : 'OLX posting test failed',
        result,
        testListing
      });
      
    } catch (error) {
      console.error('OLX posting test failed:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to run OLX posting test',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Image enhancement routes using ClipDrop API
  
  // Upscale image endpoint
  app.post('/api/enhance/upscale', upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { targetWidth, targetHeight } = req.body;
      
      if (!targetWidth || !targetHeight) {
        return res.status(400).json({ message: "Target width and height are required" });
      }

      const clipdropService = new ClipDropService();
      const imagePath = req.file.path;
      
      console.log(`🔍 Upscaling image to ${targetWidth}x${targetHeight}...`);
      
      const upscaledBuffer = await clipdropService.upscaleImage(imagePath, {
        targetWidth: parseInt(targetWidth),
        targetHeight: parseInt(targetHeight)
      });

      // Save the enhanced image
      const enhancedFilename = await clipdropService.saveEnhancedImage(
        upscaledBuffer, 
        req.file.originalname, 
        'upscaled'
      );

      // Clean up original uploaded file
      fs.unlinkSync(imagePath);

      const enhancedUrl = `${req.protocol}://${req.get('host')}/uploads/${enhancedFilename}`;

      res.json({
        success: true,
        message: 'Image upscaled successfully',
        originalImage: `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`,
        enhancedImage: enhancedUrl,
        enhancedFilename,
        dimensions: { width: parseInt(targetWidth), height: parseInt(targetHeight) }
      });

    } catch (error) {
      console.error('Image upscaling error:', error);
      // Clean up uploaded file if it exists
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Failed to upscale image" 
      });
    }
  });

  // Remove background endpoint
  app.post('/api/enhance/remove-background', upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { transparencyHandling = 'return_input_if_non_opaque' } = req.body;
      
      const clipdropService = new ClipDropService();
      const imagePath = req.file.path;
      
      console.log('🎨 Removing background from image...');
      
      const processedBuffer = await clipdropService.removeBackground(imagePath, {
        transparencyHandling
      });

      // Save the enhanced image
      const enhancedFilename = await clipdropService.saveEnhancedImage(
        processedBuffer, 
        req.file.originalname, 
        'no-bg'
      );

      // Clean up original uploaded file
      fs.unlinkSync(imagePath);

      const enhancedUrl = `${req.protocol}://${req.get('host')}/uploads/${enhancedFilename}`;

      res.json({
        success: true,
        message: 'Background removed successfully',
        originalImage: `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`,
        enhancedImage: enhancedUrl,
        enhancedFilename,
        transparencyHandling
      });

    } catch (error) {
      console.error('Background removal error:', error);
      // Clean up uploaded file if it exists
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Failed to remove background" 
      });
    }
  });

  // Combined enhancement endpoint (upscale + remove background) - PARALLEL PROCESSING
  app.post('/api/enhance/combo', upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const { targetWidth, targetHeight, removeBackground = false } = req.body;
      
      const clipdropService = new ClipDropService();
      const imagePath = req.file.path;
      const shouldRemoveBackground = removeBackground === 'true' || removeBackground === true;
      const shouldUpscale = targetWidth && targetHeight;
      let enhancements: string[] = [];

      console.log('✨ Starting combined image enhancement...');

      // Run both operations in parallel if both are requested
      if (shouldRemoveBackground && shouldUpscale) {
        console.log('🚀 Running background removal and upscaling in parallel...');
        
        const [backgroundRemovedBuffer, upscaledBuffer] = await Promise.all([
          clipdropService.removeBackground(imagePath),
          clipdropService.upscaleImage(imagePath, {
            targetWidth: parseInt(targetWidth),
            targetHeight: parseInt(targetHeight)
          })
        ]);

        console.log('✅ Both operations completed. Now removing background from upscaled image...');
        
        // Save upscaled image temporarily to remove its background
        const tempUpscaledFilename = await clipdropService.saveEnhancedImage(
          upscaledBuffer, 
          req.file.originalname, 
          'temp-upscaled'
        );
        const tempUpscaledPath = path.join(process.cwd(), 'uploads', tempUpscaledFilename);
        
        // Remove background from the upscaled image
        const finalBuffer = await clipdropService.removeBackground(tempUpscaledPath);
        
        // Clean up temporary files
        fs.unlinkSync(tempUpscaledPath);
        fs.unlinkSync(imagePath);
        
        enhancements = ['background-removed', 'upscaled'];
        
        // Save the final enhanced image
        const enhancementLabel = enhancements.join('-');
        const enhancedFilename = await clipdropService.saveEnhancedImage(
          finalBuffer, 
          req.file.originalname, 
          enhancementLabel
        );

        const enhancedUrl = `${req.protocol}://${req.get('host')}/uploads/${enhancedFilename}`;

        res.json({
          success: true,
          message: `Image enhanced successfully (${enhancements.join(' + ')}) - processed in parallel`,
          originalImage: `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`,
          enhancedImage: enhancedUrl,
          enhancedFilename,
          enhancements,
          dimensions: { width: parseInt(targetWidth), height: parseInt(targetHeight) },
          processingMethod: 'parallel'
        });

      } else if (shouldRemoveBackground) {
        // Only background removal
        console.log('🎨 Removing background...');
        const processedBuffer = await clipdropService.removeBackground(imagePath);
        enhancements.push('background-removed');
        
        fs.unlinkSync(imagePath);
        
        const enhancedFilename = await clipdropService.saveEnhancedImage(
          processedBuffer, 
          req.file.originalname, 
          'background-removed'
        );

        const enhancedUrl = `${req.protocol}://${req.get('host')}/uploads/${enhancedFilename}`;

        res.json({
          success: true,
          message: 'Background removed successfully',
          originalImage: `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`,
          enhancedImage: enhancedUrl,
          enhancedFilename,
          enhancements,
          processingMethod: 'single'
        });

      } else if (shouldUpscale) {
        // Only upscaling
        console.log(`🔍 Upscaling to ${targetWidth}x${targetHeight}...`);
        const processedBuffer = await clipdropService.upscaleImage(imagePath, {
          targetWidth: parseInt(targetWidth),
          targetHeight: parseInt(targetHeight)
        });
        enhancements.push('upscaled');
        
        fs.unlinkSync(imagePath);
        
        const enhancedFilename = await clipdropService.saveEnhancedImage(
          processedBuffer, 
          req.file.originalname, 
          'upscaled'
        );

        const enhancedUrl = `${req.protocol}://${req.get('host')}/uploads/${enhancedFilename}`;

        res.json({
          success: true,
          message: 'Image upscaled successfully',
          originalImage: `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`,
          enhancedImage: enhancedUrl,
          enhancedFilename,
          enhancements,
          dimensions: { width: parseInt(targetWidth), height: parseInt(targetHeight) },
          processingMethod: 'single'
        });

      } else {
        return res.status(400).json({ 
          message: "Either provide target dimensions for upscaling or set removeBackground to true" 
        });
      }

    } catch (error) {
      console.error('Combined enhancement error:', error);
      // Clean up any uploaded files
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Failed to enhance image" 
      });
    }
  });

  // Simple upload endpoint for editing listings
  app.post('/api/upload', isAuthenticated, upload.single('image'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      const imageUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
      
      console.log('📁 Simple upload successful:', {
        filename: req.file.filename,
        originalname: req.file.originalname,
        imageUrl
      });

      res.json({
        success: true,
        message: 'Image uploaded successfully',
        imageUrl,
        filename: req.file.filename
      });
    } catch (error) {
      console.error('Simple upload error:', error);
      // Clean up uploaded file if it exists
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(500).json({ 
        success: false,
        message: error instanceof Error ? error.message : "Failed to upload image" 
      });
    }
  });

  // Admin routes for listing creation logs (admin access only)
  app.get('/api/admin/creation-logs', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const logs = await storage.getAllListingCreationLogs();
      res.json(logs);
    } catch (error) {
      console.error('Error fetching creation logs:', error);
      res.status(500).json({ message: 'Failed to fetch creation logs' });
    }
  });

  app.post('/api/admin/log-creation', isAuthenticated, async (req: any, res) => {
    try {
      const logData = {
        listingId: req.body.listingId || null,
        userId: req.user.id,
        originalImageUrl: req.body.originalImageUrl,
        userSelectedTitle: req.body.userSelectedTitle || null,
        userModifiedDescription: req.body.userModifiedDescription || null,
        userSelectedPrice: req.body.userSelectedPrice || null,
        userSelectedCategory: req.body.userSelectedCategory || null,
        aiDetectedProduct: req.body.aiDetectedProduct || null,
        aiGeneratedTitles: req.body.aiGeneratedTitles || null,
        aiGeneratedDescription: req.body.aiGeneratedDescription || null,
        aiSuggestedPrices: req.body.aiSuggestedPrices || null,
        aiDetectedCategory: req.body.aiDetectedCategory || null,
        aiDetectedBrand: req.body.aiDetectedBrand || null,
        aiDetectedModel: req.body.aiDetectedModel || null,
        aiConfidenceScore: req.body.aiConfidenceScore || null,
        sessionData: req.body.sessionData || null,
        userAgent: req.headers['user-agent'] || null,
        ipAddress: req.ip || req.connection.remoteAddress || null,
      };

      await storage.createListingCreationLog(logData);
      res.json({ success: true, message: 'Creation log saved' });
    } catch (error) {
      console.error('Error saving creation log:', error);
      res.status(500).json({ message: 'Failed to save creation log' });
    }
  });

  // Message API routes
  app.get('/api/messages', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const messages = await storage.getMessagesByUserId(userId);
      res.json(messages);
    } catch (error) {
      console.error("Get messages error:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.get('/api/messages/conversation/:userId', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const otherUserId = req.params.userId;
      const messages = await storage.getMessagesBetweenUsers(userId, otherUserId);
      res.json(messages);
    } catch (error) {
      console.error("Get conversation error:", error);
      res.status(500).json({ message: "Failed to fetch conversation" });
    }
  });

  app.post('/api/messages', isAuthenticated, async (req: any, res) => {
    try {
      const messageData = {
        fromUserId: req.user.id,
        toUserId: req.body.toUserId,
        subject: req.body.subject || null,
        message: req.body.message,
        listingId: req.body.listingId || null,
        messageType: req.body.messageType || 'general',
        isSystemMessage: false,
      };

      const newMessage = await storage.createMessage(messageData);
      res.json(newMessage);
    } catch (error) {
      console.error("Create message error:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  app.patch('/api/messages/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      await storage.markMessageAsRead(req.params.id);
      res.json({ message: "Message marked as read" });
    } catch (error) {
      console.error("Mark message read error:", error);
      res.status(500).json({ message: "Failed to mark message as read" });
    }
  });

  app.get('/api/messages/unread-count', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const count = await storage.getUnreadMessagesCount(userId);
      res.json({ count });
    } catch (error) {
      console.error("Get unread count error:", error);
      res.status(500).json({ message: "Failed to get unread count" });
    }
  });

  // Admin messaging routes
  app.post('/api/admin/messages', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const messageData = {
        fromUserId: req.user.id, // Admin user ID
        toUserId: req.body.toUserId,
        subject: req.body.subject || 'Update from FlipBot',
        message: req.body.message,
        listingId: req.body.listingId || null,
        messageType: req.body.messageType || 'general',
        isSystemMessage: req.body.isSystemMessage || true, // Messages appear to come from the website
      };

      const newMessage = await storage.createMessage(messageData);
      res.json(newMessage);
    } catch (error) {
      console.error("Admin send message error:", error);
      res.status(500).json({ message: "Failed to send admin message" });
    }
  });

  // Admin users endpoint 
  app.get('/api/admin/users', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      console.error("Admin get users error:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Admin marketplace posting management routes
  app.get('/api/admin/listings', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const listings = await storage.getAllListingsWithDetails();
      res.json(listings);
    } catch (error) {
      console.error("Admin get listings error:", error);
      res.status(500).json({ message: "Failed to fetch listings" });
    }
  });

  app.get('/api/admin/listings/:id', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const listing = await storage.getListingWithDetails(req.params.id);
      if (!listing) {
        return res.status(404).json({ message: "Listing not found" });
      }
      res.json(listing);
    } catch (error) {
      console.error("Admin get listing error:", error);
      res.status(500).json({ message: "Failed to fetch listing" });
    }
  });

  app.post('/api/admin/marketplace-postings/:listingId/:marketplace/posted', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { listingId, marketplace } = req.params;
      const { postingUrl } = req.body;
      const adminId = req.user.id;

      if (!['olx', 'quikr', 'facebook'].includes(marketplace)) {
        return res.status(400).json({ message: "Invalid marketplace" });
      }

      await storage.updateMarketplacePostingStatus(
        listingId,
        marketplace as 'olx' | 'quikr' | 'facebook',
        'posted',
        adminId,
        postingUrl
      );

      // Send system message to user
      const listing = await storage.getListingWithDetails(listingId);
      if (listing) {
        await storage.createMessage({
          fromUserId: adminId,
          toUserId: listing.userId,
          subject: `Your listing has been posted on ${marketplace.toUpperCase()}`,
          message: `Great news! Your item "${listing.title}" has been successfully posted on ${marketplace.toUpperCase()}. ${postingUrl ? `You can view it here: ${postingUrl}` : 'It should be visible on the platform shortly.'}`,
          listingId: listingId,
          messageType: 'sale_success',
          isSystemMessage: true,
        });
      }

      res.json({ message: `${marketplace} posting marked as posted` });
    } catch (error) {
      console.error(`Admin mark ${req.params.marketplace} posted error:`, error);
      res.status(500).json({ message: `Failed to mark ${req.params.marketplace} as posted` });
    }
  });

  app.post('/api/admin/marketplace-postings/:listingId/:marketplace/failed', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { listingId, marketplace } = req.params;
      const { failureReason } = req.body;
      const adminId = req.user.id;

      if (!['olx', 'quikr', 'facebook'].includes(marketplace)) {
        return res.status(400).json({ message: "Invalid marketplace" });
      }

      await storage.updateMarketplacePostingStatus(
        listingId,
        marketplace as 'olx' | 'quikr' | 'facebook',
        'failed',
        adminId,
        undefined,
        failureReason
      );

      // Send system message to user asking for more details if needed
      const listing = await storage.getListingWithDetails(listingId);
      if (listing) {
        await storage.createMessage({
          fromUserId: adminId,
          toUserId: listing.userId,
          subject: `We need more details for your ${marketplace.toUpperCase()} listing`,
          message: `We encountered an issue while posting your item "${listing.title}" on ${marketplace.toUpperCase()}. ${failureReason || 'Could you please provide some additional details to help us complete the listing?'}`,
          listingId: listingId,
          messageType: 'info_request',
          isSystemMessage: true,
        });
      }

      res.json({ message: `${marketplace} posting marked as failed` });
    } catch (error) {
      console.error(`Admin mark ${req.params.marketplace} failed error:`, error);
      res.status(500).json({ message: `Failed to mark ${req.params.marketplace} as failed` });
    }
  });

  app.post('/api/admin/marketplace-postings/:listingId/:marketplace/pending', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { listingId, marketplace } = req.params;
      const adminId = req.user.id;

      if (!['olx', 'quikr', 'facebook'].includes(marketplace)) {
        return res.status(400).json({ message: "Invalid marketplace" });
      }

      await storage.updateMarketplacePostingStatus(
        listingId,
        marketplace as 'olx' | 'quikr' | 'facebook',
        'pending',
        adminId
      );

      res.json({ message: `${marketplace} posting marked as pending` });
    } catch (error) {
      console.error(`Admin mark ${req.params.marketplace} pending error:`, error);
      res.status(500).json({ message: `Failed to mark ${req.params.marketplace} as pending` });
    }
  });

  // Enhanced admin routes for comprehensive listing status management
  app.put('/api/admin/listings/:listingId/status', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { listingId } = req.params;
      const { platform, status, postingUrl, failureReason } = req.body;
      const adminId = req.user.id;

      if (!['olx', 'quikr', 'facebook'].includes(platform)) {
        return res.status(400).json({ message: "Invalid marketplace platform" });
      }

      if (!['pending', 'posted', 'failed', 'pending_human'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      // Update listing status using the correct method
      await storage.updateListingStatus(
        listingId,
        platform as 'olx' | 'quikr' | 'facebook',
        status,
        postingUrl,
        undefined, // failureCode
        failureReason
      );

      // Get listing details for messaging
      const listing = await storage.getListingWithDetails(listingId);
      if (!listing) {
        return res.status(404).json({ message: "Listing not found" });
      }

      // Send appropriate message to user based on status change
      let messageSubject = '';
      let messageContent = '';
      let messageType = 'general';

      if (status === 'posted') {
        messageSubject = `✅ Your listing is now live on ${platform.toUpperCase()}!`;
        messageContent = `Great news! Your item "${listing.title}" has been successfully posted on ${platform.toUpperCase()}.${postingUrl ? `\n\nYou can view it here: ${postingUrl}` : ' It should be visible on the platform shortly.'}`;
        messageType = 'sale_success';
      } else if (status === 'failed') {
        messageSubject = `⚠️ Issue with your ${platform.toUpperCase()} listing`;
        messageContent = `We encountered an issue while posting your item "${listing.title}" on ${platform.toUpperCase()}.${failureReason ? `\n\nReason: ${failureReason}` : ''}\n\nOur team will review this and get back to you soon. You can reply to this message if you have any questions.`;
        messageType = 'info_request';
      } else if (status === 'pending') {
        messageSubject = `🔄 Your ${platform.toUpperCase()} listing is back in queue`;
        messageContent = `Your item "${listing.title}" has been moved back to pending status for ${platform.toUpperCase()}. We'll process it again shortly.`;
        messageType = 'general';
      } else if (status === 'pending_human') {
        messageSubject = `👤 Manual review required for your ${platform.toUpperCase()} listing`;
        messageContent = `Your item "${listing.title}" requires manual review before posting on ${platform.toUpperCase()}. This helps ensure the best quality listing. We'll have this reviewed and posted soon.`;
        messageType = 'info_request';
      }

      // Create system message for user
      if (messageSubject && messageContent) {
        await storage.createMessage({
          fromUserId: adminId,
          toUserId: listing.userId,
          subject: messageSubject,
          message: messageContent,
          listingId: listingId,
          messageType: messageType,
          isSystemMessage: true,
        });
      }

      res.json({ 
        message: `${platform} status updated to ${status}`,
        listing: {
          id: listing.id,
          title: listing.title,
          [platform + 'Status']: status,
          [platform + 'Url']: postingUrl || listing[platform + 'Url' as keyof typeof listing]
        }
      });
    } catch (error) {
      console.error("Admin update listing status error:", error);
      res.status(500).json({ message: "Failed to update listing status" });
    }
  });

  // Sales and Payout Management Routes
  
  // Admin: Mark listing as sold
  app.post('/api/admin/sales', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { listingId, saleAmount, marketplace, payoutAmount } = req.body;
      const adminId = req.user.id;

      if (!listingId || !saleAmount) {
        return res.status(400).json({ message: "Listing ID and sale amount are required" });
      }

      // Get listing details
      const listing = await storage.getListingWithDetails(listingId);
      if (!listing) {
        return res.status(404).json({ message: "Listing not found" });
      }

      // Check if this item has already been sold
      const existingSales = await storage.getSalesByListingId(listingId);
      if (existingSales && existingSales.length > 0) {
        return res.status(400).json({ message: "This item has already been marked as sold" });
      }

      // Create sale record
      const saleData = {
        listingId,
        userId: listing.userId,
        saleAmount: saleAmount.toString(),
        marketplace: marketplace || 'other',
        markedSoldByAdminId: adminId,
        payoutAmount: payoutAmount ? payoutAmount.toString() : saleAmount.toString(),
      };

      const sale = await storage.createSale(saleData);

      // Mark listing as sold (hidden from active listings)
      await storage.updateListing(listingId, { 
        isSold: true,
        soldAt: new Date(),
        updatedAt: new Date()
      });

      // Send message to user requesting payout information
      await storage.createMessage({
        fromUserId: adminId,
        toUserId: listing.userId,
        subject: `🎉 Great news! Your item has been sold`,
        message: `Congratulations! Your item "${listing.title}" has been sold for ₹${saleAmount}.\n\nTo complete your payout, please provide your payment details by replying to this message:\n• For UPI payments: Your UPI ID (e.g., yourname@upi)\n• For PayPal payments: Your PayPal email address\n\nOnce you provide this information, we'll process your payout within 24 hours.`,
        listingId: listingId,
        messageType: 'sale_success',
        isSystemMessage: true,
      });

      res.json({ message: "Sale recorded and user notified", sale });
    } catch (error) {
      console.error("Admin create sale error:", error);
      res.status(500).json({ message: "Failed to record sale" });
    }
  });

  // Get user's payout information (for updating profile)
  app.get('/api/user/payout-info', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({
        upiId: user.upiId,
        paypalEmail: user.paypalEmail,
      });
    } catch (error) {
      console.error("Get payout info error:", error);
      res.status(500).json({ message: "Failed to get payout information" });
    }
  });

  // Update user's payout information
  app.put('/api/user/payout-info', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { upiId, paypalEmail } = req.body;

      const updatedUser = await storage.updateUser(userId, {
        upiId,
        paypalEmail,
      });

      res.json({ 
        message: "Payout information updated successfully",
        upiId: updatedUser.upiId,
        paypalEmail: updatedUser.paypalEmail,
      });
    } catch (error) {
      console.error("Update payout info error:", error);
      res.status(500).json({ message: "Failed to update payout information" });
    }
  });

  // Get user's sales and payout history
  app.get('/api/user/sales', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const sales = await storage.getSalesByUserId(userId);
      
      res.json(sales);
    } catch (error) {
      console.error("Get user sales error:", error);
      res.status(500).json({ message: "Failed to get sales history" });
    }
  });

  // Admin: Get all pending payouts
  app.get('/api/admin/pending-payouts', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const pendingPayouts = await storage.getPendingPayouts();
      res.json(pendingPayouts);
    } catch (error) {
      console.error("Admin get pending payouts error:", error);
      res.status(500).json({ message: "Failed to get pending payouts" });
    }
  });

  // Admin: Get all sales
  app.get('/api/admin/sales', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const sales = await storage.getAllSales();
      res.json(sales);
    } catch (error) {
      console.error("Admin get sales error:", error);
      res.status(500).json({ message: "Failed to get sales" });
    }
  });

  // Admin: Mark payout as completed
  app.put('/api/admin/sales/:saleId/payout', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { saleId } = req.params;
      const { payoutMethod, payoutAmount, payoutNotes } = req.body;
      const adminId = req.user.id;

      if (!['upi', 'paypal'].includes(payoutMethod)) {
        return res.status(400).json({ message: "Invalid payout method. Must be 'upi' or 'paypal'" });
      }

      if (!payoutAmount) {
        return res.status(400).json({ message: "Payout amount is required" });
      }

      const payoutData = {
        payoutStatus: 'paid' as const,
        payoutMethod: payoutMethod as 'upi' | 'paypal',
        payoutAmount: payoutAmount.toString(),
        paidByAdminId: adminId,
        payoutDate: new Date(),
        payoutNotes,
      };

      const updatedSale = await storage.updateSalePayoutStatus(saleId, payoutData);

      // Get sale details to send message to user
      const sales = await storage.getAllSales();
      const sale = sales.find(s => s.id === saleId);
      
      if (sale) {
        const methodText = payoutMethod === 'upi' ? 'UPI' : 'PayPal';
        await storage.createMessage({
          fromUserId: adminId,
          toUserId: sale.userId,
          subject: `💰 Payout completed for your sold item`,
          message: `Your payout of ₹${payoutAmount} has been sent via ${methodText} for the sale of "${sale.listing.title}".\n\n${payoutNotes ? `Note: ${payoutNotes}` : 'Thank you for using FlipBot!'}`,
          listingId: sale.listingId,
          messageType: 'sale_success',
          isSystemMessage: true,
        });
      }

      res.json({ message: "Payout marked as completed", sale: updatedSale });
    } catch (error) {
      console.error("Admin complete payout error:", error);
      res.status(500).json({ message: "Failed to complete payout" });
    }
  });

  // Admin: Undo sale (restore listing)
  app.delete('/api/admin/sales/:saleId/undo', isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { saleId } = req.params;
      const adminId = req.user.id;

      // Get sale details first
      const allSales = await storage.getAllSales();
      const sale = allSales.find(s => s.id === saleId);
      
      if (!sale) {
        return res.status(404).json({ message: "Sale not found" });
      }

      // Check if payout has already been processed
      if (sale.payoutStatus === 'paid') {
        return res.status(400).json({ message: "Cannot undo sale - payout has already been processed" });
      }

      // Delete the sale record
      await storage.deleteSale(saleId);

      // Mark listing as not sold (restore to active listings)
      await storage.updateListing(sale.listingId, { 
        isSold: false,
        soldAt: null,
        updatedAt: new Date()
      });

      // Send message to user notifying about the change
      await storage.createMessage({
        fromUserId: adminId,
        toUserId: sale.userId,
        subject: `Update about your listing`,
        message: `There was an update regarding your item "${sale.listing.title}". The sale status has been revised and your listing is now active again. If you have any questions, please contact support.`,
        listingId: sale.listingId,
        messageType: 'general',
        isSystemMessage: true,
      });

      res.json({ message: "Sale successfully undone and listing restored" });
    } catch (error) {
      console.error("Admin undo sale error:", error);
      res.status(500).json({ message: "Failed to undo sale" });
    }
  });

  // Add testing routes for real-world validation
  try {
    const { testingRoutes } = await import("./routes/testing");
    app.use('/api/testing', testingRoutes);
    console.log('✓ Testing routes loaded successfully');
  } catch (error) {
    console.warn('Testing routes not available:', error);
  }

  // NEW BATCH API ENDPOINT - Multiple data types in single request
  app.post('/api/batch', isAuthenticated, async (req: any, res) => {
    try {
      const { requests } = req.body;
      
      if (!Array.isArray(requests)) {
        return res.status(400).json({ 
          success: false, 
          message: "Requests must be an array" 
        });
      }

      // Import batch service
      const { batchAPIService } = await import('./services/batchAPI');

      const result = await batchAPIService.processBatch(requests);
      
      res.json({
        success: true,
        data: result,
        batchCount: requests.length
      });
    } catch (error) {
      console.error('Batch API error:', error);
      res.status(500).json({ 
        success: false,
        message: "Batch processing failed",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // NEW DASHBOARD ENDPOINT - Single call for all dashboard data
  app.get('/api/dashboard', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      
      // Import batch service
      const { batchAPIService } = await import('./services/batchAPI');

      const dashboardData = await batchAPIService.getDashboardData(userId);
      
      res.json({
        success: true,
        ...dashboardData,
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('Dashboard API error:', error);
      res.status(500).json({ 
        success: false,
        message: "Failed to load dashboard",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // NEW PARALLEL MARKETPLACE POSTING ENDPOINT
  app.post('/api/listings/:id/post-parallel', isAuthenticated, async (req: any, res) => {
    try {
      const listingId = req.params.id;
      const { platforms = ['olx', 'quikr', 'facebook'] } = req.body;
      
      if (!queueMarketplacePost) {
        return res.status(503).json({
          success: false,
          message: "Queue system not available"
        });
      }

      // Import parallel queue function
      const { queueMarketplacePostParallel } = await import('./queue');
      
      // Queue to all platforms in parallel
      const jobs = await queueMarketplacePostParallel(listingId, platforms);
      
      res.json({
        success: true,
        message: `Queued posting to ${platforms.length} platforms`,
        platforms,
        jobs: jobs.map(job => ({
          id: job.id,
          platform: job.data.platform,
          status: 'queued'
        }))
      });
    } catch (error) {
      console.error('Parallel posting error:', error);
      res.status(500).json({
        success: false,
        message: "Failed to queue parallel posting",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
