import { spawn } from 'child_process';
import * as Sentry from '@sentry/node';

/**
 * Asynchronous Migration Runner
 * Runs database migrations in the background without blocking server startup
 */
export class AsyncMigrationRunner {
  private isRunning = false;
  private lastRunTime: Date | null = null;
  private lastRunSuccess = false;

  /**
   * Run migrations asynchronously after server startup
   * This ensures the server starts quickly and migrations don't block
   */
  async runMigrationsAsync(delayMs: number = 5000): Promise<void> {
    // Delay migration check to allow server to fully start
    setTimeout(() => {
      this.executeMigrations();
    }, delayMs);
  }

  /**
   * Execute migrations with proper error handling
   */
  private async executeMigrations(): Promise<void> {
    if (this.isRunning) {
      console.log('⏳ Migration check already in progress, skipping...');
      return;
    }

    // Skip if we've successfully run in the last 30 minutes
    if (this.lastRunTime && this.lastRunSuccess) {
      const timeSinceLastRun = Date.now() - this.lastRunTime.getTime();
      if (timeSinceLastRun < 30 * 60 * 1000) {
        console.log('✅ Migrations were checked recently, skipping...');
        return;
      }
    }

    this.isRunning = true;

    try {
      console.log('🗄️ Starting background database migration check...');
      
      // Run drizzle-kit push as a child process with timeout
      const migrationProcess = spawn('npx', ['drizzle-kit', 'push'], {
        env: {
          ...process.env,
          DATABASE_URL: process.env.DATABASE_URL,
          NODE_ENV: process.env.NODE_ENV || 'development'
        },
        stdio: ['pipe', 'pipe', 'pipe']
      });

      // Auto-respond "yes" to any prompts
      migrationProcess.stdin.write('Y\n');

      let output = '';
      let errorOutput = '';
      let hasTimedOut = false;

      // Set timeout for migration process
      const timeout = setTimeout(() => {
        hasTimedOut = true;
        console.warn('⚠️ Migration check timed out after 60 seconds, killing process...');
        migrationProcess.kill('SIGTERM');
      }, 60000); // 60 seconds timeout

      // Capture output
      migrationProcess.stdout.on('data', (data) => {
        output += data.toString();
      });

      migrationProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      // Handle process completion
      migrationProcess.on('close', (code) => {
        clearTimeout(timeout);
        this.isRunning = false;
        this.lastRunTime = new Date();

        if (hasTimedOut) {
          console.error('❌ Migration check timed out');
          this.lastRunSuccess = false;
          
          // Log timeout to Sentry
          Sentry.captureMessage('Database migration check timed out', {
            level: 'warning',
            tags: {
              type: 'migration_timeout',
              environment: process.env.NODE_ENV || 'development'
            }
          });
          return;
        }

        if (code === 0) {
          this.lastRunSuccess = true;
          
          // Check if any changes were applied
          const hasChanges = !output.includes('No SQL statements to execute') &&
                           !output.includes('nothing to push') &&
                           !output.includes('Database schema is up to date');

          if (hasChanges) {
            console.log('✅ Database migrations applied successfully');
            
            // Log successful migration to Sentry
            Sentry.captureMessage('Database migrations applied', {
              level: 'info',
              tags: {
                type: 'migration_success',
                environment: process.env.NODE_ENV || 'development'
              }
            });
          } else {
            console.log('✅ Database schema is up to date');
          }
        } else {
          this.lastRunSuccess = false;
          console.error(`❌ Migration check failed with exit code ${code}`);
          
          if (errorOutput) {
            console.error('Error output:', errorOutput);
          }

          // Log error to Sentry
          Sentry.captureException(new Error(`Migration failed: ${errorOutput || 'Unknown error'}`), {
            tags: {
              type: 'migration_error',
              environment: process.env.NODE_ENV || 'development',
              exitCode: code
            }
          });
        }
      });

      // Handle process errors
      migrationProcess.on('error', (error) => {
        clearTimeout(timeout);
        this.isRunning = false;
        this.lastRunTime = new Date();
        this.lastRunSuccess = false;

        console.error('❌ Failed to run migration process:', error.message);
        
        // Log error to Sentry
        Sentry.captureException(error, {
          tags: {
            type: 'migration_spawn_error',
            environment: process.env.NODE_ENV || 'development'
          }
        });
      });

    } catch (error) {
      this.isRunning = false;
      this.lastRunTime = new Date();
      this.lastRunSuccess = false;

      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('❌ Unexpected error during migration check:', errorMessage);

      // Log error to Sentry
      Sentry.captureException(error, {
        tags: {
          type: 'migration_unexpected_error',
          environment: process.env.NODE_ENV || 'development'
        }
      });
    }
  }

  /**
   * Force a migration check (ignores time-based cache)
   */
  async forceMigrationCheck(): Promise<void> {
    this.lastRunTime = null;
    this.lastRunSuccess = false;
    await this.executeMigrations();
  }

  /**
   * Get migration status
   */
  getStatus(): { isRunning: boolean; lastRunTime: Date | null; lastRunSuccess: boolean } {
    return {
      isRunning: this.isRunning,
      lastRunTime: this.lastRunTime,
      lastRunSuccess: this.lastRunSuccess
    };
  }
}

// Export singleton instance
export const asyncMigrationRunner = new AsyncMigrationRunner();