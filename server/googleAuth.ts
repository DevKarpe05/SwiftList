import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import connectPg from "connect-pg-simple";
import MemoryStore from "memorystore";
import { storage } from "./storage";

if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  throw new Error("Google OAuth credentials not provided. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.");
}

export async function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  
  // Try to use PostgreSQL session store, fallback to memory store
  let sessionStore;
  
  try {
    // Test database connection first
    const { testConnection } = await import("./db");
    await testConnection();
    
    const pgStore = connectPg(session);
    sessionStore = new pgStore({
      conString: process.env.DATABASE_URL,
      createTableIfMissing: true,
      ttl: sessionTtl,
      tableName: "sessions",
    });
    console.log("Using PostgreSQL session store");
  } catch (error: any) {
    console.warn("PostgreSQL session store failed, using memory store:", error.message);
    const MemStore = MemoryStore(session);
    sessionStore = new MemStore({
      checkPeriod: 86400000, // prune expired entries every 24h
      ttl: sessionTtl,
    });
    console.log("Using memory session store");
  }
  
  return session({
    secret: process.env.SESSION_SECRET || 'flipbot-dev-secret-key-change-in-production',
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: sessionTtl,
    },
  });
}

export async function setupGoogleAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(await getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  // Configure Google OAuth strategy
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    callbackURL: "/api/auth/google/callback"
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      console.log('🔐 Google OAuth callback for user:', profile.id, profile.displayName);
      
      // Extract user data from Google profile
      const userData = {
        id: profile.id,
        email: profile.emails?.[0]?.value || null,
        firstName: profile.name?.givenName || null,
        lastName: profile.name?.familyName || null,
        profileImageUrl: profile.photos?.[0]?.value || null,
      };

      // Ensure we have an email for database operations
      if (!userData.email) {
        return done(new Error('No email provided by Google OAuth'), undefined);
      }

      // Check if user exists and handle accordingly
      let user = userData;
      try {
        // First check if user exists with this email
        const existingUser = await storage.getUserByEmail(userData.email);
        
        if (existingUser) {
          // If user exists with email auth, update their OAuth info while preserving password
          if ((existingUser.authProvider === "email" || existingUser.authProvider === "hybrid") && existingUser.password) {
            user = await storage.updateUser(existingUser.id, {
              firstName: userData.firstName || existingUser.firstName,
              lastName: userData.lastName || existingUser.lastName,
              profileImageUrl: userData.profileImageUrl || existingUser.profileImageUrl,
              providerId: userData.id,
              authProvider: "hybrid", // Mark as supporting both methods
            });
          } else {
            // Existing OAuth user, update their info
            user = await storage.updateUser(existingUser.id, {
              firstName: userData.firstName || existingUser.firstName,
              lastName: userData.lastName || existingUser.lastName,
              profileImageUrl: userData.profileImageUrl || existingUser.profileImageUrl,
              providerId: userData.id,
              authProvider: "google",
            });
          }
        } else {
          // New user, create with Google OAuth
          user = await storage.createUser({
            email: userData.email,
            firstName: userData.firstName,
            lastName: userData.lastName,
            profileImageUrl: userData.profileImageUrl,
            authProvider: "google",
            providerId: userData.id,
          });
        }
        console.log('✅ User authenticated and stored in database:', user.email);
      } catch (dbError) {
        console.log('⚠️ Database unavailable, proceeding with session-only auth:', userData.email);
        // Use the extracted data directly when database is unavailable
        user = userData;
      }
      
      return done(null, user);
    } catch (error) {
      console.error('❌ Google auth error:', error);
      return done(error, undefined);
    }
  }));

  // Serialize user for session - store entire user object to avoid database dependency
  passport.serializeUser((user: any, done) => {
    done(null, user);
  });

  // Deserialize user from session - return the stored user object directly
  passport.deserializeUser((user: any, done) => {
    done(null, user);
  });

  // Google OAuth routes
  app.get("/api/auth/google", 
    passport.authenticate("google", { scope: ["profile", "email"] })
  );

  app.get("/api/auth/google/callback",
    passport.authenticate("google", { failureRedirect: "/login-failed" }),
    (req, res) => {
      // Successful authentication, redirect to dashboard
      res.redirect("/");
    }
  );

  app.get("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        console.error('Logout error:', err);
        return res.status(500).json({ message: "Error logging out" });
      }
      res.redirect("/");
    });
  });
}

export const isAuthenticated: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Authentication required" });
};

export const requireAuth: RequestHandler = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect("/api/auth/google");
};