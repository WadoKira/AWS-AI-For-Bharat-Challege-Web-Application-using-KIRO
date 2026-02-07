/**
 * Request Queue Service
 * Manages request queuing and load balancing for concurrent content processing
 * Implements thread-safe operations using Redis as the backing store
 */

import { createClient, RedisClientType } from 'redis';
import { config } from '@/config/environment';
import { logger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

export enum RequestPriority {
  LOW = 0,
  NORMAL = 1,
  HIGH = 2,
  URGENT = 3
}

export enum RequestStatus {
  QUEUED = 'queued',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export interface QueuedRequest {
  id: string;
  userId: string;
  contentId: string;
  operation: string;
  priority: RequestPriority;
  status: RequestStatus;
  payload: any;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  retryCount: number;
  maxRetries: number;
}

export interface QueueMetrics {
  queuedCount: number;
  processingCount: number;
  completedCount: number;
  failedCount: number;
  averageWaitTime: number;
  averageProcessingTime: number;
}

export class RequestQueueService {
  private redisClient: RedisClientType;
  private isConnected: boolean = false;
  private readonly QUEUE_KEY_PREFIX = 'request_queue:';
  private readonly STATUS_KEY_PREFIX = 'request_status:';
  private readonly METRICS_KEY = 'queue_metrics';
  private readonly MAX_QUEUE_SIZE = 10000;

  constructor() {
    this.redisClient = createClient({
      socket: {
        host: config.redis.host,
        port: config.redis.port
      },
      password: config.redis.password,
      database: config.redis.database
    });

    this.setupRedisHandlers();
  }

  private setupRedisHandlers(): void {
    this.redisClient.on('error', (err) => {
      logger.error('Redis client error in RequestQueueService', { error: err });
      this.isConnected = false;
    });

    this.redisClient.on('connect', () => {
      logger.info('Redis client connected in RequestQueueService');
      this.isConnected = true;
    });

    this.redisClient.on('ready', () => {
      logger.info('Redis client ready in RequestQueueService');
      this.isConnected = true;
    });
  }

  async connect(): Promise<void> {
    if (!this.isConnected) {
      await this.redisClient.connect();
      this.isConnected = true;
      logger.info('RequestQueueService connected to Redis');
    }
  }

  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.redisClient.quit();
      this.isConnected = false;
      logger.info('RequestQueueService disconnected from Redis');
    }
  }

  /**
   * Enqueue a new request for processing
   * Thread-safe operation using Redis atomic operations
   */
  async enqueueRequest(
    userId: string,
    contentId: string,
    operation: string,
    payload: any,
    priority: RequestPriority = RequestPriority.NORMAL,
    maxRetries: number = 3
  ): Promise<QueuedRequest> {
    await this.ensureConnected();

    // Check queue size limit
    const queueSize = await this.getQueueSize();
    if (queueSize >= this.MAX_QUEUE_SIZE) {
      throw new Error('Queue is full. Please try again later.');
    }

    const request: QueuedRequest = {
      id: uuidv4(),
      userId,
      contentId,
      operation,
      priority,
      status: RequestStatus.QUEUED,
      payload,
      createdAt: new Date(),
      retryCount: 0,
      maxRetries
    };

    // Store request data
    const requestKey = `${this.STATUS_KEY_PREFIX}${request.id}`;
    await this.redisClient.set(requestKey, JSON.stringify(request), {
      EX: 86400 // Expire after 24 hours
    });

    // Add to priority queue (using sorted set with priority as score)
    const queueKey = this.getQueueKey(priority);
    const score = Date.now(); // Use timestamp for FIFO within same priority
    await this.redisClient.zAdd(queueKey, {
      score,
      value: request.id
    });

    logger.info('Request enqueued', {
      requestId: request.id,
      userId,
      contentId,
      operation,
      priority,
      queueSize: queueSize + 1
    });

    return request;
  }

  /**
   * Dequeue the next highest priority request
   * Thread-safe operation using Redis atomic operations
   */
  async dequeueRequest(): Promise<QueuedRequest | null> {
    await this.ensureConnected();

    // Try to dequeue from highest to lowest priority
    for (const priority of [
      RequestPriority.URGENT,
      RequestPriority.HIGH,
      RequestPriority.NORMAL,
      RequestPriority.LOW
    ]) {
      const queueKey = this.getQueueKey(priority);
      
      // Use ZPOPMIN for atomic pop operation
      const result = await this.redisClient.zPopMin(queueKey);
      
      if (result) {
        const requestId = result.value;
        const requestKey = `${this.STATUS_KEY_PREFIX}${requestId}`;
        const requestData = await this.redisClient.get(requestKey);
        
        if (requestData) {
          const request: QueuedRequest = JSON.parse(requestData);
          
          // Update status to processing
          request.status = RequestStatus.PROCESSING;
          request.startedAt = new Date();
          
          await this.redisClient.set(requestKey, JSON.stringify(request), {
            EX: 86400
          });

          logger.info('Request dequeued', {
            requestId: request.id,
            priority: request.priority,
            waitTime: request.startedAt.getTime() - request.createdAt.getTime()
          });

          return request;
        }
      }
    }

    return null;
  }

  /**
   * Mark a request as completed
   */
  async completeRequest(requestId: string, result?: any): Promise<void> {
    await this.ensureConnected();

    const requestKey = `${this.STATUS_KEY_PREFIX}${requestId}`;
    const requestData = await this.redisClient.get(requestKey);

    if (!requestData) {
      throw new Error(`Request ${requestId} not found`);
    }

    const request: QueuedRequest = JSON.parse(requestData);
    request.status = RequestStatus.COMPLETED;
    request.completedAt = new Date();

    await this.redisClient.set(requestKey, JSON.stringify(request), {
      EX: 86400
    });

    // Update metrics
    await this.updateMetrics(request);

    logger.info('Request completed', {
      requestId,
      processingTime: request.completedAt.getTime() - (request.startedAt?.getTime() || 0)
    });
  }

  /**
   * Mark a request as failed and optionally retry
   */
  async failRequest(requestId: string, error: string): Promise<boolean> {
    await this.ensureConnected();

    const requestKey = `${this.STATUS_KEY_PREFIX}${requestId}`;
    const requestData = await this.redisClient.get(requestKey);

    if (!requestData) {
      throw new Error(`Request ${requestId} not found`);
    }

    const request: QueuedRequest = JSON.parse(requestData);
    request.retryCount++;
    request.error = error;

    // Check if we should retry
    if (request.retryCount < request.maxRetries) {
      // Re-queue the request with exponential backoff
      request.status = RequestStatus.QUEUED;
      const queueKey = this.getQueueKey(request.priority);
      const backoffDelay = Math.pow(2, request.retryCount) * 1000; // Exponential backoff
      const score = Date.now() + backoffDelay;

      await this.redisClient.zAdd(queueKey, {
        score,
        value: request.id
      });

      await this.redisClient.set(requestKey, JSON.stringify(request), {
        EX: 86400
      });

      logger.warn('Request failed, retrying', {
        requestId,
        retryCount: request.retryCount,
        maxRetries: request.maxRetries,
        backoffDelay,
        error
      });

      return true; // Will retry
    } else {
      // Max retries reached, mark as failed
      request.status = RequestStatus.FAILED;
      request.completedAt = new Date();

      await this.redisClient.set(requestKey, JSON.stringify(request), {
        EX: 86400
      });

      logger.error('Request failed permanently', {
        requestId,
        retryCount: request.retryCount,
        error
      });

      return false; // Will not retry
    }
  }

  /**
   * Cancel a queued request
   */
  async cancelRequest(requestId: string): Promise<void> {
    await this.ensureConnected();

    const requestKey = `${this.STATUS_KEY_PREFIX}${requestId}`;
    const requestData = await this.redisClient.get(requestKey);

    if (!requestData) {
      throw new Error(`Request ${requestId} not found`);
    }

    const request: QueuedRequest = JSON.parse(requestData);

    // Remove from queue if still queued
    if (request.status === RequestStatus.QUEUED) {
      const queueKey = this.getQueueKey(request.priority);
      await this.redisClient.zRem(queueKey, request.id);
    }

    request.status = RequestStatus.CANCELLED;
    request.completedAt = new Date();

    await this.redisClient.set(requestKey, JSON.stringify(request), {
      EX: 86400
    });

    logger.info('Request cancelled', { requestId });
  }

  /**
   * Get request status
   */
  async getRequestStatus(requestId: string): Promise<QueuedRequest | null> {
    await this.ensureConnected();

    const requestKey = `${this.STATUS_KEY_PREFIX}${requestId}`;
    const requestData = await this.redisClient.get(requestKey);

    if (!requestData) {
      return null;
    }

    return JSON.parse(requestData);
  }

  /**
   * Get queue size for a specific priority
   */
  async getQueueSize(priority?: RequestPriority): Promise<number> {
    await this.ensureConnected();

    if (priority !== undefined) {
      const queueKey = this.getQueueKey(priority);
      return await this.redisClient.zCard(queueKey);
    }

    // Get total queue size across all priorities
    let total = 0;
    for (const p of [
      RequestPriority.URGENT,
      RequestPriority.HIGH,
      RequestPriority.NORMAL,
      RequestPriority.LOW
    ]) {
      const queueKey = this.getQueueKey(p);
      total += await this.redisClient.zCard(queueKey);
    }

    return total;
  }

  /**
   * Get queue metrics
   */
  async getMetrics(): Promise<QueueMetrics> {
    await this.ensureConnected();

    const metricsData = await this.redisClient.get(this.METRICS_KEY);
    
    if (!metricsData) {
      return {
        queuedCount: await this.getQueueSize(),
        processingCount: 0,
        completedCount: 0,
        failedCount: 0,
        averageWaitTime: 0,
        averageProcessingTime: 0
      };
    }

    return JSON.parse(metricsData);
  }

  /**
   * Update queue metrics
   */
  private async updateMetrics(request: QueuedRequest): Promise<void> {
    const metrics = await this.getMetrics();

    if (request.status === RequestStatus.COMPLETED) {
      metrics.completedCount++;
      
      if (request.startedAt && request.completedAt) {
        const processingTime = request.completedAt.getTime() - request.startedAt.getTime();
        metrics.averageProcessingTime = 
          (metrics.averageProcessingTime * (metrics.completedCount - 1) + processingTime) / 
          metrics.completedCount;
      }

      if (request.startedAt) {
        const waitTime = request.startedAt.getTime() - request.createdAt.getTime();
        metrics.averageWaitTime = 
          (metrics.averageWaitTime * (metrics.completedCount - 1) + waitTime) / 
          metrics.completedCount;
      }
    } else if (request.status === RequestStatus.FAILED) {
      metrics.failedCount++;
    }

    await this.redisClient.set(this.METRICS_KEY, JSON.stringify(metrics), {
      EX: 86400
    });
  }

  /**
   * Clear all queues (for testing purposes)
   */
  async clearAllQueues(): Promise<void> {
    await this.ensureConnected();

    for (const priority of [
      RequestPriority.URGENT,
      RequestPriority.HIGH,
      RequestPriority.NORMAL,
      RequestPriority.LOW
    ]) {
      const queueKey = this.getQueueKey(priority);
      await this.redisClient.del(queueKey);
    }

    await this.redisClient.del(this.METRICS_KEY);

    logger.info('All queues cleared');
  }

  private getQueueKey(priority: RequestPriority): string {
    return `${this.QUEUE_KEY_PREFIX}priority_${priority}`;
  }

  private async ensureConnected(): Promise<void> {
    if (!this.isConnected) {
      await this.connect();
    }
  }
}

// Singleton instance for application use
let _requestQueueServiceInstance: RequestQueueService | null = null;

export const requestQueueService = {
  get instance(): RequestQueueService {
    if (!_requestQueueServiceInstance) {
      _requestQueueServiceInstance = new RequestQueueService();
    }
    return _requestQueueServiceInstance;
  },
  // Delegate methods
  connect: async () => requestQueueService.instance.connect(),
  disconnect: async () => requestQueueService.instance.disconnect(),
  enqueueRequest: async (...args: Parameters<RequestQueueService['enqueueRequest']>) => 
    requestQueueService.instance.enqueueRequest(...args),
  dequeueRequest: async () => requestQueueService.instance.dequeueRequest(),
  completeRequest: async (...args: Parameters<RequestQueueService['completeRequest']>) => 
    requestQueueService.instance.completeRequest(...args),
  failRequest: async (...args: Parameters<RequestQueueService['failRequest']>) => 
    requestQueueService.instance.failRequest(...args),
  cancelRequest: async (...args: Parameters<RequestQueueService['cancelRequest']>) => 
    requestQueueService.instance.cancelRequest(...args),
  getRequestStatus: async (...args: Parameters<RequestQueueService['getRequestStatus']>) => 
    requestQueueService.instance.getRequestStatus(...args),
  getQueueSize: async (...args: Parameters<RequestQueueService['getQueueSize']>) => 
    requestQueueService.instance.getQueueSize(...args),
  getMetrics: async () => requestQueueService.instance.getMetrics(),
  clearAllQueues: async () => requestQueueService.instance.clearAllQueues()
};
