import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";
import { config } from './config/environment';

// Configure Neon with robust WebSocket handling
neonConfig.webSocketConstructor = ws;

// Add WebSocket error handling and reconnection logic
neonConfig.wsProxy = (host) => `wss://${host}/v2`;

// Configure pool connection options for stability
neonConfig.poolQueryViaFetch = true;

if (!config.database.url) {
  throw new Error(
    "Database URL must be set. Did you forget to provision a database?",
  );
}

// Create pool with enhanced error handling and connection management
export const pool = new Pool({ 
  connectionString: config.database.url,
  // Connection pool configuration for stability
  max: 20, // Maximum number of connections
  idleTimeoutMillis: 30000, // Close idle connections after 30 seconds
  connectionTimeoutMillis: 10000, // Connection timeout
});

// Enhanced database connection with error handling
export const db = drizzle({ client: pool, schema });

// Add connection error handling
pool.on('error', (err) => {
  console.error('Database pool error:', err);
  // Log but don't crash - let the pool handle reconnection
});

// Add graceful shutdown handling
process.on('SIGINT', async () => {
  console.log('Shutting down database connections...');
  await pool.end();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('Shutting down database connections...');
  await pool.end();
  process.exit(0);
});