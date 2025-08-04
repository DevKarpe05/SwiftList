import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

// Configure Neon with proper WebSocket handling
neonConfig.webSocketConstructor = ws;
neonConfig.poolQueryViaFetch = true;
neonConfig.fetchConnectionCache = true;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Create pool with better connection handling
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

// Add connection error handling
pool.on('error', (err) => {
  console.error('Database pool error:', err);
});

export const db = drizzle({ client: pool, schema });

// Test connection on startup
let connectionTested = false;
export async function testConnection() {
  if (connectionTested) return;
  
  try {
    await pool.query('SELECT 1');
    console.log('✅ Database connection successful');
    connectionTested = true;
  } catch (error: any) {
    console.error('❌ Database connection failed:', error.message);
    connectionTested = false; // Allow retries
    if (error.message && error.message.includes('endpoint has been disabled')) {
      throw new Error('Database endpoint disabled');
    }
    throw error;
  }
}