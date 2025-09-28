import { Redis } from 'ioredis';
import { automationDebugLogger } from '../services/automationDebugLogger';

// Redis connection configuration
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  retryStrategy: (times: number) => {
    const delay = Math.min(times * 50, 2000);
    automationDebugLogger.logWorkflowStep('Redis', 'retry_connection', {
      attemptNumber: times,
      nextRetryIn: delay
    }, 'debug');
    return delay;
  }
};

// Create Redis connection for BullMQ
export const createRedisConnection = () => {
  const connection = new Redis(redisConfig);
  
  connection.on('connect', () => {
    automationDebugLogger.logWorkflowStep('Redis', 'connected', {
      host: redisConfig.host,
      port: redisConfig.port
    });
    console.log('✅ Redis connected for BullMQ automation');
  });

  connection.on('error', (error) => {
    automationDebugLogger.logError('Redis', 'connection_error', error);
    console.error('❌ Redis connection error:', error.message);
  });

  connection.on('close', () => {
    automationDebugLogger.logWorkflowStep('Redis', 'connection_closed', {}, 'debug');
    console.log('🔌 Redis connection closed');
  });

  return connection;
};

// Singleton connections for queues and workers
let queueConnection: Redis | null = null;
let workerConnection: Redis | null = null;

export const getQueueConnection = (): Redis => {
  if (!queueConnection) {
    queueConnection = createRedisConnection();
  }
  return queueConnection;
};

export const getWorkerConnection = (): Redis => {
  if (!workerConnection) {
    workerConnection = createRedisConnection();
  }
  return workerConnection;
};

// Check if Redis is available
export const isRedisAvailable = async (): Promise<boolean> => {
  try {
    if (!queueConnection) {
      queueConnection = createRedisConnection();
    }
    // Try to ping Redis
    const result = await queueConnection.ping();
    return result === 'PONG';
  } catch (error) {
    console.log('⚠️ Redis is not available, using synchronous fallback');
    return false;
  }
};

// Graceful shutdown
export const closeRedisConnections = async () => {
  const promises = [];
  
  if (queueConnection) {
    promises.push(queueConnection.quit());
  }
  
  if (workerConnection) {
    promises.push(workerConnection.quit());
  }
  
  await Promise.all(promises);
  
  queueConnection = null;
  workerConnection = null;
  
  console.log('✅ Redis connections closed gracefully');
};