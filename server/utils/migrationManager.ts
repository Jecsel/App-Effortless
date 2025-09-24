import { exec } from 'child_process';
import { promisify } from 'util';
import * as Sentry from '@sentry/node';

const execAsync = promisify(exec);

export interface MigrationResult {
  success: boolean;
  message: string;
  error?: Error;
  appliedChanges?: boolean;
  output?: string;
}

/**
 * Migration manager for handling database schema updates
 * Ensures safe, idempotent database migrations during deployment
 */
export class MigrationManager {
  private isRunning = false;
  private lastRunResult: MigrationResult | null = null;
  private lastRunTime: Date | null = null;

  /**
   * Check and apply database migrations if needed
   * This is idempotent - safe to run multiple times
   */
  async checkAndApplyMigrations(): Promise<MigrationResult> {
    // Prevent concurrent migration runs
    if (this.isRunning) {
      console.log('🔄 Migration check already in progress, skipping...');
      return {
        success: true,
        message: 'Migration check already in progress',
        appliedChanges: false
      };
    }

    // If we've run successfully in the last 5 minutes, skip
    if (this.lastRunTime && this.lastRunResult?.success) {
      const timeSinceLastRun = Date.now() - this.lastRunTime.getTime();
      if (timeSinceLastRun < 5 * 60 * 1000) {
        console.log('✅ Migrations were checked recently, skipping...');
        return this.lastRunResult;
      }
    }

    this.isRunning = true;
    const startTime = Date.now();

    try {
      console.log('🔍 Starting database migration check...');
      console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔗 Database URL exists: ${!!process.env.DATABASE_URL}`);

      // Run drizzle-kit push with force flag to apply migrations
      // Since drizzle-kit push doesn't have a dry-run option, we'll just run it
      // It will tell us if there are no changes needed

      const pushResult = await this.runDrizzleCommand('push');
      
      if (pushResult.success) {
        const appliedChanges = !pushResult.noChanges;
        const message = pushResult.noChanges 
          ? 'Database schema is up to date' 
          : 'Migrations applied successfully';
        
        const result: MigrationResult = {
          success: true,
          message,
          appliedChanges,
          output: pushResult.output
        };

        const duration = Date.now() - startTime;
        if (appliedChanges) {
          console.log(`✅ Migrations applied successfully in ${duration}ms`);
        } else {
          console.log(`✅ Database schema is already up to date (${duration}ms)`);
        }
        
        // Log to Sentry for monitoring (only if changes were applied)
        if (appliedChanges) {
          Sentry.captureMessage('Database migrations applied', {
            level: 'info',
            tags: {
              type: 'migration',
              environment: process.env.NODE_ENV || 'development',
              duration: duration
            },
            extra: {
              output: pushResult.output
            }
          });
        }

        this.lastRunResult = result;
        this.lastRunTime = new Date();
        return result;
      } else {
        throw new Error(`Migration failed: ${pushResult.error}`);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('❌ Migration check failed:', errorMessage);

      // Log error to Sentry
      Sentry.captureException(error, {
        tags: {
          type: 'migration_error',
          environment: process.env.NODE_ENV || 'development'
        }
      });

      const result: MigrationResult = {
        success: false,
        message: `Migration failed: ${errorMessage}`,
        error: error instanceof Error ? error : new Error(errorMessage),
        appliedChanges: false
      };

      this.lastRunResult = result;
      this.lastRunTime = new Date();
      return result;

    } finally {
      this.isRunning = false;
    }
  }

  /**
   * Run drizzle-kit command with proper error handling
   */
  private async runDrizzleCommand(command: 'push' | 'generate'): Promise<{
    success: boolean;
    output: string;
    error?: string;
    noChanges?: boolean;
    changes?: string[];
  }> {
    try {
      // Build the command
      let cmd = `npx drizzle-kit ${command}`;
      
      // Add --force flag to skip confirmation prompts
      // This is safe because we're controlling when migrations run
      if (command === 'push') {
        cmd += ' --force';
      }

      console.log(`🔧 Executing: ${cmd}`);

      const { stdout, stderr } = await execAsync(cmd, {
        env: {
          ...process.env,
          // Ensure DATABASE_URL is available
          DATABASE_URL: process.env.DATABASE_URL,
          // Set NODE_ENV to ensure correct config is used
          NODE_ENV: process.env.NODE_ENV || 'development'
        },
        // Increase timeout for large migrations
        timeout: 60000 // 60 seconds
      });

      const output = stdout + (stderr ? `\nWarnings:\n${stderr}` : '');
      
      // Check if no changes are needed
      const noChanges = output.includes('No SQL statements to execute') ||
                       output.includes('nothing to push') ||
                       output.includes('Database schema is up to date') ||
                       output.includes('No schema changes');

      // Extract changes if present
      let changes: string[] = [];
      if (!noChanges && output.includes('statements:')) {
        // Parse the SQL statements from the output
        const statementsMatch = output.match(/statements:\s*([\s\S]*?)(?:\n\n|\n$)/);
        if (statementsMatch) {
          changes = statementsMatch[1]
            .split('\n')
            .filter(line => line.trim())
            .map(line => line.trim());
        }
      }

      return {
        success: true,
        output,
        noChanges,
        changes
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Drizzle command failed: ${errorMessage}`);
      
      return {
        success: false,
        output: '',
        error: errorMessage
      };
    }
  }

  /**
   * Force a migration check (ignores time-based cache)
   */
  async forceMigrationCheck(): Promise<MigrationResult> {
    this.lastRunTime = null;
    this.lastRunResult = null;
    return this.checkAndApplyMigrations();
  }

  /**
   * Get the last migration run result
   */
  getLastRunInfo(): { result: MigrationResult | null; time: Date | null } {
    return {
      result: this.lastRunResult,
      time: this.lastRunTime
    };
  }
}

// Export singleton instance
export const migrationManager = new MigrationManager();