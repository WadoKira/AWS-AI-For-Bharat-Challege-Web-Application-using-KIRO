/**
 * Unit tests for Worker Pool Service
 * Tests concurrent processing and auto-scaling
 */

import { WorkerPoolService } from '@/services/worker-pool.service';
import { requestQueueService, QueuedRequest, RequestStatus, RequestPriority } from '@/services/request-queue.service';

// Mock the request queue service
jest.mock('@/services/request-queue.service', () => ({
  requestQueueService: {
    dequeueRequest: jest.fn(),
    completeRequest: jest.fn(),
    failRequest: jest.fn(),
    getQueueSize: jest.fn()
  },
  RequestStatus: {
    QUEUED: 'queued',
    PROCESSING: 'processing',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CANCELLED: 'cancelled'
  },
  RequestPriority: {
    LOW: 0,
    NORMAL: 1,
    HIGH: 2,
    URGENT: 3
  }
}));

describe('WorkerPoolService', () => {
  let service: WorkerPoolService;
  let mockProcessor: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockProcessor = jest.fn().mockResolvedValue({ success: true });
    
    service = new WorkerPoolService(mockProcessor, {
      minWorkers: 2,
      maxWorkers: 5,
      scaleUpThreshold: 5,
      scaleDownThreshold: 1,
      workerIdleTimeout: 10000,
      healthCheckInterval: 5000
    });
  });

  afterEach(async () => {
    await service.stop();
  });

  describe('initialization', () => {
    it('should start with minimum number of workers', async () => {
      await service.start();

      const metrics = service.getMetrics();
      expect(metrics.activeWorkers).toBe(2);
    });

    it('should not start if already running', async () => {
      await service.start();
      const initialMetrics = service.getMetrics();

      await service.start();
      const finalMetrics = service.getMetrics();

      expect(finalMetrics.activeWorkers).toBe(initialMetrics.activeWorkers);
    });
  });

  describe('worker processing', () => {
    it('should process requests from queue', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(mockProcessor).toHaveBeenCalledWith(mockRequest);
      expect(requestQueueService.completeRequest).toHaveBeenCalledWith('req123', { success: true });
    });

    it('should handle processing errors', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockProcessor.mockRejectedValueOnce(new Error('Processing failed'));
      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(requestQueueService.failRequest).toHaveBeenCalledWith('req123', 'Processing failed');
    });

    it('should track requests processed', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      const metrics = service.getMetrics();
      expect(metrics.totalRequestsProcessed).toBeGreaterThan(0);
    });
  });

  describe('auto-scaling', () => {
    it('should scale up when queue size exceeds threshold', async () => {
      (requestQueueService.getQueueSize as jest.Mock).mockResolvedValue(10);
      (requestQueueService.dequeueRequest as jest.Mock).mockResolvedValue(null);

      await service.start();
      const initialMetrics = service.getMetrics();

      // Wait for scaling check
      await new Promise(resolve => setTimeout(resolve, 11000));

      const finalMetrics = service.getMetrics();
      expect(finalMetrics.activeWorkers).toBeGreaterThan(initialMetrics.activeWorkers);
    });

    it('should not exceed max workers', async () => {
      (requestQueueService.getQueueSize as jest.Mock).mockResolvedValue(100);
      (requestQueueService.dequeueRequest as jest.Mock).mockResolvedValue(null);

      await service.start();

      // Wait for scaling check
      await new Promise(resolve => setTimeout(resolve, 11000));

      const metrics = service.getMetrics();
      expect(metrics.activeWorkers).toBeLessThanOrEqual(5);
    });

    it('should scale down when queue is small', async () => {
      (requestQueueService.getQueueSize as jest.Mock)
        .mockResolvedValueOnce(10)  // Initial high load
        .mockResolvedValue(0);       // Then low load
      (requestQueueService.dequeueRequest as jest.Mock).mockResolvedValue(null);

      await service.start();

      // Wait for scale up
      await new Promise(resolve => setTimeout(resolve, 11000));
      const scaledUpMetrics = service.getMetrics();

      // Wait for scale down
      await new Promise(resolve => setTimeout(resolve, 11000));
      const scaledDownMetrics = service.getMetrics();

      expect(scaledDownMetrics.activeWorkers).toBeLessThan(scaledUpMetrics.activeWorkers);
    });

    it('should not go below minimum workers', async () => {
      (requestQueueService.getQueueSize as jest.Mock).mockResolvedValue(0);
      (requestQueueService.dequeueRequest as jest.Mock).mockResolvedValue(null);

      await service.start();

      // Wait for scaling checks
      await new Promise(resolve => setTimeout(resolve, 25000));

      const metrics = service.getMetrics();
      expect(metrics.activeWorkers).toBeGreaterThanOrEqual(2);
    });
  });

  describe('metrics', () => {
    it('should provide accurate pool metrics', async () => {
      await service.start();

      const metrics = service.getMetrics();

      expect(metrics).toHaveProperty('activeWorkers');
      expect(metrics).toHaveProperty('idleWorkers');
      expect(metrics).toHaveProperty('busyWorkers');
      expect(metrics).toHaveProperty('totalRequestsProcessed');
      expect(metrics).toHaveProperty('averageProcessingTime');
      expect(metrics).toHaveProperty('cpuUsage');
      expect(metrics).toHaveProperty('memoryUsage');
    });

    it('should track idle and busy workers', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      // Make processor slow to keep worker busy
      mockProcessor.mockImplementation(() => 
        new Promise(resolve => setTimeout(() => resolve({ success: true }), 5000))
      );

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait a bit for worker to start processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      const metrics = service.getMetrics();
      expect(metrics.busyWorkers).toBeGreaterThan(0);
    });

    it('should calculate average processing time', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      const metrics = service.getMetrics();
      expect(metrics.averageProcessingTime).toBeGreaterThan(0);
    });
  });

  describe('worker stats', () => {
    it('should provide individual worker statistics', async () => {
      await service.start();

      const workerStats = service.getWorkerStats();

      expect(workerStats).toHaveLength(2);
      expect(workerStats[0]).toHaveProperty('id');
      expect(workerStats[0]).toHaveProperty('status');
      expect(workerStats[0]).toHaveProperty('requestsProcessed');
      expect(workerStats[0]).toHaveProperty('startedAt');
      expect(workerStats[0]).toHaveProperty('lastActivityAt');
    });

    it('should track worker activity', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      const workerStats = service.getWorkerStats();
      const activeWorker = workerStats.find(w => w.requestsProcessed > 0);

      expect(activeWorker).toBeDefined();
      expect(activeWorker!.requestsProcessed).toBeGreaterThan(0);
    });
  });

  describe('shutdown', () => {
    it('should stop all workers', async () => {
      await service.start();
      const initialMetrics = service.getMetrics();
      expect(initialMetrics.activeWorkers).toBeGreaterThan(0);

      await service.stop();

      const finalMetrics = service.getMetrics();
      expect(finalMetrics.activeWorkers).toBe(0);
    });

    it('should not stop if not running', async () => {
      await service.stop();
      // Should not throw error
      expect(true).toBe(true);
    });
  });

  describe('events', () => {
    it('should emit requestCompleted event', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      const completedHandler = jest.fn();
      service.on('requestCompleted', completedHandler);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(completedHandler).toHaveBeenCalled();
    });

    it('should emit requestFailed event', async () => {
      const mockRequest: QueuedRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockProcessor.mockRejectedValueOnce(new Error('Processing failed'));
      (requestQueueService.dequeueRequest as jest.Mock)
        .mockResolvedValueOnce(mockRequest)
        .mockResolvedValue(null);

      const failedHandler = jest.fn();
      service.on('requestFailed', failedHandler);

      await service.start();

      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));

      expect(failedHandler).toHaveBeenCalled();
    });
  });
});
