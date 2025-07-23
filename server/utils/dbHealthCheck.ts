import { db } from '../db';
import { sql } from 'drizzle-orm';

export class DatabaseHealthChecker {
  private static instance: DatabaseHealthChecker;
  private isHealthy = true;
  private lastCheck = 0;
  private readonly checkInterval = 30000; // 30 seconds

  static getInstance(): DatabaseHealthChecker {
    if (!DatabaseHealthChecker.instance) {
      DatabaseHealthChecker.instance = new DatabaseHealthChecker();
    }
    return DatabaseHealthChecker.instance;
  }

  async checkHealth(): Promise<boolean> {
    const now = Date.now();
    
    // Only check if enough time has passed since last check
    if (now - this.lastCheck < this.checkInterval && this.isHealthy) {
      return this.isHealthy;
    }

    try {
      // Simple query to test database connectivity
      await db.execute(sql`SELECT 1`);
      this.isHealthy = true;
      this.lastCheck = now;
      
      if (!this.isHealthy) {
        console.log('✅ Database connection restored');
      }
    } catch (error) {
      this.isHealthy = false;
      this.lastCheck = now;
      console.error('❌ Database health check failed:', error);
      
      // If it's a WebSocket error (event 4500), log specific details
      if (error instanceof Error && error.message.includes('4500')) {
        console.error('🔌 WebSocket connection error (event 4500) detected');
        console.error('💡 This usually indicates a temporary network issue or database restart');
      }
    }

    return this.isHealthy;
  }

  isHealthySync(): boolean {
    return this.isHealthy;
  }

  async waitForHealthy(timeoutMs = 10000): Promise<boolean> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeoutMs) {
      if (await this.checkHealth()) {
        return true;
      }
      
      // Wait 1 second before retrying
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    return false;
  }
}

export const dbHealthChecker = DatabaseHealthChecker.getInstance();