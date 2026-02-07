/**
 * Worker Pool Service
 * Manages a pool of workers for concurrent content processing
 * Implements auto-scaling based on queue size and system load
 */

import { EventEmitter } from 'events';
import { logger } from '@/utils/logger';
import { requestQueueService, QueuedRequest, RequestStatus } from './request-queue.service';
import os from 'os';

export interface WorkerPoolConfig {
  minWorkers: number;
  maxWorkers: number;
  scaleUpThreshold: number;
  scaleDownThreshold: number;
  workerIdleTimeout: number;
  healthCheckInterval: number;
}

export interface WorkerStats {
  id: string;
  status: 'idle' | 'busy' | 'stopped';
  requestsProcessed: number;
  currentRequest?: string;
  startedAt: Date;
  lastActivityAt: Date;
}

export interface PoolMetrics {
  activeWorkers: number;
  idleWorkers: number;
  busyWorkers: number;
  totalRequestsProcessed: number;
  averageProcessingTime: number;
  cpuUsage: number;
  memoryUsage: number;
}

export type RequestProcessor = (request: QueuedRequest) => Promise<any>;

class Worker extends EventEmitter {
  public readonly id: string;
  public status: 'idle' | 'busy' | 'stopped' = 'idle';
  public requestsProcessed: number = 0;
  public currentRequest?: QueuedRequest;
  public readonly startedAt: Date;
  public lastActivityAt: Date;
  private processor: RequestProcessor;
  private isRunning: boolean = false;

  constructor(id: string, processor: RequestProcessor) {
    super();
    this.id = id;
    this.processor = processor;
    this.startedAt = new Date();
    this.lastActivityAt = new Date();
  }

  async start(): Promise<void> {
    this.isRunning = true;
    this.status = 'idle';
    logger.info(`Worker ${this.id} started`);
    
    // Start processing loop
    this.processLoop();
  }

  async stop(): Promise<void> {
    this.isRunning = false;
    this.status = 'stopped';
    logger.info(`Worker ${this.id} stopped`);
  }

  private async processLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        // Try to get a request from the queue
        const request = await requestQueueService.dequeueRequest();

        if (request) {
          await this.processRequest(request);
        } else {
          // No requests available, wait a bit
          await this.sleep(1000);
        }
      } catch (error) {
        logger.error(`Worker ${this.id} error in process loop`, { error });
        await this.sleep(5000); // Wait longer on error
      }
    }
  }

  private async processRequest(request: QueuedRequest): Promise<void> {
    this.status = 'busy';
    this.currentRequest = request;
    this.lastActivityAt = new Date();

    const startTime = Date.now();

    try {
      logger.info(`Worker ${this.id} processing request`, {
        requestId: request.id,
        operation: request.operation
      });

      // Process the request using the provided processor
      const result = await this.processor(request);

      // Mark request as completed
      await requestQueueService.completeRequest(request.id, result);

      this.requestsProcessed++;
      const processingTime = Date.now() - startTime;

      logger.info(`Worker ${this.id} completed request`, {
        requestId: request.id,
        processingTime
      });

      this.emit('requestCompleted', {
        workerId: this.id,
        requestId: request.id,
        processingTime
      });
    } catch (error: any) {
      const processingTime = Date.now() - startTime;
      
      logger.error(`Worker ${this.id} failed to process request`, {
        requestId: request.id,
        error: error.message,
        processingTime
      });

      // Mark request as failed (will retry if retries available)
      await requestQueueService.failRequest(request.id, error.message);

      this.emit('requestFailed', {
        workerId: this.id,
        requestId: request.id,
        error: error.message,
        processingTime
      });
    } finally {
      this.status = 'idle';
      this.currentRequest = undefined;
      this.lastActivityAt = new Date();
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  getStats(): WorkerStats {
    return {
      id: this.id,
      status: this.status,
      requestsProcessed: this.requestsProcessed,
      currentRequest: this.currentRequest?.id,
      startedAt: this.startedAt,
      lastActivityAt: this.lastActivityAt
    };
  }
}

export class WorkerPoolService extends EventEmitter {
  private workers: Map<string, Worker> = new Map();
  private config: WorkerPoolConfig;
  private processor: RequestProcessor;
  private isRunning: boolean = false;
  private scalingCheckInterval?: NodeJS.Timeout;
  private healthCheckInterval?: NodeJS.Timeout;
  private totalRequestsProcessed: number = 0;
  private totalProcessingTime: number = 0;

  constructor(processor: RequestProcessor, config?: Partial<WorkerPoolConfig>) {
    super();
    this.processor = processor;
    
    // Default configuration
    const cpuCount = os.cpus().length;
    this.config = {
      minWorkers: config?.minWorkers || Math.max(2, Math.floor(cpuCount / 2)),
      maxWorkers: config?.maxWorkers || cpuCount * 2,
      scaleUpThreshold: config?.scaleUpThreshold || 10, // Queue size threshold
      scaleDownThreshold: config?.scaleDownThreshold || 2,
      workerIdleTimeout: config?.workerIdleTimeout || 300000, // 5 minutes
      healthCheckInterval: config?.healthCheckInterval || 30000 // 30 seconds
    };

    logger.info('WorkerPoolService initialized', {
      config: this.config,
      cpuCount
    });
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('WorkerPoolService already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting WorkerPoolService');

    // Start minimum number of workers
    await this.scaleWorkers(this.config.minWorkers);

    // Start auto-scaling monitor
    this.startScalingMonitor();

    // Start health check monitor
    this.startHealthCheckMonitor();

    logger.info('WorkerPoolService started', {
      activeWorkers: this.workers.size
    });
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.isRunning = false;
    logger.info('Stopping WorkerPoolService');

    // Stop monitoring
    if (this.scalingCheckInterval) {
      clearInterval(this.scalingCheckInterval);
    }
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }

    // Stop all workers
    const stopPromises = Array.from(this.workers.values()).map(worker => worker.stop());
    await Promise.all(stopPromises);

    this.workers.clear();

    logger.info('WorkerPoolService stopped');
  }

  private async scaleWorkers(targetCount: number): Promise<void> {
    const currentCount = this.workers.size;

    if (targetCount > currentCount) {
      // Scale up
      const workersToAdd = Math.min(targetCount - currentCount, this.config.maxWorkers - currentCount);
      
      for (let i = 0; i < workersToAdd; i++) {
        await this.addWorker();
      }

      logger.info('Scaled up workers', {
        from: currentCount,
        to: this.workers.size,
        target: targetCount
      });
    } else if (targetCount < currentCount) {
      // Scale down
      const workersToRemove = Math.max(currentCount - targetCount, currentCount - this.config.minWorkers);
      
      await this.removeIdleWorkers(workersToRemove);

      logger.info('Scaled down workers', {
        from: currentCount,
        to: this.workers.size,
        target: targetCount
      });
    }
  }

  private async addWorker(): Promise<void> {
    if (this.workers.size >= this.config.maxWorkers) {
      logger.warn('Cannot add worker: max workers reached', {
        current: this.workers.size,
        max: this.config.maxWorkers
      });
      return;
    }

    const workerId = `worker-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const worker = new Worker(workerId, this.processor);

    // Listen to worker events
    worker.on('requestCompleted', (data) => {
      this.totalRequestsProcessed++;
      this.totalProcessingTime += data.processingTime;
      this.emit('requestCompleted', data);
    });

    worker.on('requestFailed', (data) => {
      this.emit('requestFailed', data);
    });

    this.workers.set(workerId, worker);
    await worker.start();

    logger.info('Worker added', { workerId, totalWorkers: this.workers.size });
  }

  private async removeIdleWorkers(count: number): Promise<void> {
    const idleWorkers = Array.from(this.workers.values())
      .filter(w => w.status === 'idle')
      .sort((a, b) => a.lastActivityAt.getTime() - b.lastActivityAt.getTime())
      .slice(0, count);

    for (const worker of idleWorkers) {
      await worker.stop();
      this.workers.delete(worker.id);
      logger.info('Worker removed', { workerId: worker.id, totalWorkers: this.workers.size });
    }
  }

  private startScalingMonitor(): void {
    this.scalingCheckInterval = setInterval(async () => {
      try {
        await this.checkAndScale();
      } catch (error) {
        logger.error('Error in scaling monitor', { error });
      }
    }, 10000); // Check every 10 seconds
  }

  private async checkAndScale(): Promise<void> {
    const queueSize = await requestQueueService.getQueueSize();
    const currentWorkers = this.workers.size;
    const busyWorkers = Array.from(this.workers.values()).filter(w => w.status === 'busy').length;
    const idleWorkers = currentWorkers - busyWorkers;

    logger.debug('Scaling check', {
      queueSize,
      currentWorkers,
      busyWorkers,
      idleWorkers
    });

    // Scale up if queue is growing and we have capacity
    if (queueSize > this.config.scaleUpThreshold && currentWorkers < this.config.maxWorkers) {
      const workersNeeded = Math.min(
        Math.ceil(queueSize / 5), // Add 1 worker per 5 queued requests
        this.config.maxWorkers - currentWorkers
      );
      
      if (workersNeeded > 0) {
        logger.info('Scaling up due to queue size', {
          queueSize,
          workersNeeded,
          currentWorkers
        });
        await this.scaleWorkers(currentWorkers + workersNeeded);
      }
    }

    // Scale down if queue is small and we have many idle workers
    if (queueSize < this.config.scaleDownThreshold && idleWorkers > this.config.minWorkers) {
      const workersToRemove = Math.min(
        idleWorkers - this.config.minWorkers,
        Math.floor(idleWorkers / 2) // Remove half of idle workers
      );

      if (workersToRemove > 0) {
        logger.info('Scaling down due to low queue size', {
          queueSize,
          workersToRemove,
          currentWorkers
        });
        await this.removeIdleWorkers(workersToRemove);
      }
    }
  }

  private startHealthCheckMonitor(): void {
    this.healthCheckInterval = setInterval(() => {
      try {
        this.performHealthCheck();
      } catch (error) {
        logger.error('Error in health check monitor', { error });
      }
    }, this.config.healthCheckInterval);
  }

  private performHealthCheck(): void {
    const now = Date.now();
    const stuckWorkers: Worker[] = [];

    for (const worker of this.workers.values()) {
      // Check if worker is stuck (busy for too long)
      if (worker.status === 'busy' && worker.currentRequest) {
        const processingTime = now - worker.lastActivityAt.getTime();
        
        // If processing for more than 10 minutes, consider it stuck
        if (processingTime > 600000) {
          stuckWorkers.push(worker);
          logger.warn('Worker appears stuck', {
            workerId: worker.id,
            requestId: worker.currentRequest.id,
            processingTime
          });
        }
      }
    }

    // Restart stuck workers
    for (const worker of stuckWorkers) {
      this.restartWorker(worker.id);
    }
  }

  private async restartWorker(workerId: string): Promise<void> {
    const worker = this.workers.get(workerId);
    if (!worker) {
      return;
    }

    logger.info('Restarting worker', { workerId });

    // If worker has a current request, mark it as failed
    if (worker.currentRequest) {
      await requestQueueService.failRequest(
        worker.currentRequest.id,
        'Worker timeout - request will be retried'
      );
    }

    // Stop and remove the worker
    await worker.stop();
    this.workers.delete(workerId);

    // Add a new worker
    await this.addWorker();
  }

  getMetrics(): PoolMetrics {
    const workers = Array.from(this.workers.values());
    const busyWorkers = workers.filter(w => w.status === 'busy').length;
    const idleWorkers = workers.filter(w => w.status === 'idle').length;

    return {
      activeWorkers: this.workers.size,
      idleWorkers,
      busyWorkers,
      totalRequestsProcessed: this.totalRequestsProcessed,
      averageProcessingTime: this.totalRequestsProcessed > 0 
        ? this.totalProcessingTime / this.totalRequestsProcessed 
        : 0,
      cpuUsage: this.getCpuUsage(),
      memoryUsage: this.getMemoryUsage()
    };
  }

  getWorkerStats(): WorkerStats[] {
    return Array.from(this.workers.values()).map(w => w.getStats());
  }

  private getCpuUsage(): number {
    const cpus = os.cpus();
    let totalIdle = 0;
    let totalTick = 0;

    for (const cpu of cpus) {
      for (const type in cpu.times) {
        totalTick += cpu.times[type as keyof typeof cpu.times];
      }
      totalIdle += cpu.times.idle;
    }

    return 100 - (100 * totalIdle / totalTick);
  }

  private getMemoryUsage(): number {
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    return ((totalMemory - freeMemory) / totalMemory) * 100;
  }
}
