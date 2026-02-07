/**
 * Unit tests for Request Queue Service
 * Tests thread-safe queuing operations
 */

// Mock Redis client before imports
const mockRedisClient = {
  connect: jest.fn().mockResolvedValue(undefined),
  quit: jest.fn().mockResolvedValue(undefined),
  on: jest.fn(),
  set: jest.fn().mockResolvedValue('OK'),
  get: jest.fn(),
  zAdd: jest.fn().mockResolvedValue(1),
  zPopMin: jest.fn(),
  zRem: jest.fn().mockResolvedValue(1),
  zCard: jest.fn().mockResolvedValue(0),
  del: jest.fn().mockResolvedValue(1)
};

jest.mock('redis', () => ({
  createClient: jest.fn(() => mockRedisClient)
}));

import { 
  RequestQueueService, 
  RequestPriority, 
  RequestStatus 
} from '@/services/request-queue.service';

describe('RequestQueueService', () => {
  let service: RequestQueueService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new RequestQueueService();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('enqueueRequest', () => {
    it('should enqueue a request with correct priority', async () => {
      await service.connect();

      const request = await service.enqueueRequest(
        'user123',
        'content456',
        'test_operation',
        { data: 'test' },
        RequestPriority.HIGH
      );

      expect(request).toBeDefined();
      expect(request.userId).toBe('user123');
      expect(request.contentId).toBe('content456');
      expect(request.operation).toBe('test_operation');
      expect(request.priority).toBe(RequestPriority.HIGH);
      expect(request.status).toBe(RequestStatus.QUEUED);
      expect(mockRedisClient.set).toHaveBeenCalled();
      expect(mockRedisClient.zAdd).toHaveBeenCalled();
    });

    it('should throw error when queue is full', async () => {
      await service.connect();
      mockRedisClient.zCard.mockResolvedValue(10000);

      await expect(
        service.enqueueRequest(
          'user123',
          'content456',
          'test_operation',
          { data: 'test' }
        )
      ).rejects.toThrow('Queue is full');
    });

    it('should set default priority to NORMAL', async () => {
      await service.connect();

      const request = await service.enqueueRequest(
        'user123',
        'content456',
        'test_operation',
        { data: 'test' }
      );

      expect(request.priority).toBe(RequestPriority.NORMAL);
    });

    it('should set retry count to 0 initially', async () => {
      await service.connect();

      const request = await service.enqueueRequest(
        'user123',
        'content456',
        'test_operation',
        { data: 'test' }
      );

      expect(request.retryCount).toBe(0);
      expect(request.maxRetries).toBe(3);
    });
  });

  describe('dequeueRequest', () => {
    it('should dequeue highest priority request first', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.URGENT,
        status: RequestStatus.QUEUED,
        payload: { data: 'test' },
        createdAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockRedisClient.zPopMin.mockResolvedValueOnce({ value: 'req123', score: Date.now() });
      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      const request = await service.dequeueRequest();

      expect(request).toBeDefined();
      expect(request?.id).toBe('req123');
      expect(request?.status).toBe(RequestStatus.PROCESSING);
      expect(request?.startedAt).toBeDefined();
    });

    it('should return null when queue is empty', async () => {
      await service.connect();
      mockRedisClient.zPopMin.mockResolvedValue(null);

      const request = await service.dequeueRequest();

      expect(request).toBeNull();
    });

    it('should try all priority levels', async () => {
      await service.connect();
      mockRedisClient.zPopMin.mockResolvedValue(null);

      await service.dequeueRequest();

      // Should call zPopMin 4 times (once for each priority level)
      expect(mockRedisClient.zPopMin).toHaveBeenCalledTimes(4);
    });
  });

  describe('completeRequest', () => {
    it('should mark request as completed', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      await service.completeRequest('req123');

      expect(mockRedisClient.set).toHaveBeenCalled();
      const setCall = mockRedisClient.set.mock.calls[0];
      const updatedRequest = JSON.parse(setCall[1]);
      expect(updatedRequest.status).toBe(RequestStatus.COMPLETED);
      expect(updatedRequest.completedAt).toBeDefined();
    });

    it('should throw error if request not found', async () => {
      await service.connect();
      mockRedisClient.get.mockResolvedValueOnce(null);

      await expect(service.completeRequest('nonexistent')).rejects.toThrow(
        'Request nonexistent not found'
      );
    });
  });

  describe('failRequest', () => {
    it('should retry request if retries available', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      const willRetry = await service.failRequest('req123', 'Test error');

      expect(willRetry).toBe(true);
      expect(mockRedisClient.zAdd).toHaveBeenCalled();
    });

    it('should mark as failed if max retries reached', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 3,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      const willRetry = await service.failRequest('req123', 'Test error');

      expect(willRetry).toBe(false);
      expect(mockRedisClient.set).toHaveBeenCalled();
      const setCall = mockRedisClient.set.mock.calls[0];
      const updatedRequest = JSON.parse(setCall[1]);
      expect(updatedRequest.status).toBe(RequestStatus.FAILED);
    });

    it('should apply exponential backoff for retries', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 1,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      await service.failRequest('req123', 'Test error');

      expect(mockRedisClient.zAdd).toHaveBeenCalled();
      const zAddCall = mockRedisClient.zAdd.mock.calls[0];
      const score = zAddCall[1].score;
      const now = Date.now();
      
      // Score should be in the future (with backoff)
      expect(score).toBeGreaterThan(now);
    });
  });

  describe('cancelRequest', () => {
    it('should cancel a queued request', async () => {
      await service.connect();

      const mockRequest = {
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

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      await service.cancelRequest('req123');

      expect(mockRedisClient.zRem).toHaveBeenCalled();
      expect(mockRedisClient.set).toHaveBeenCalled();
      const setCall = mockRedisClient.set.mock.calls[0];
      const updatedRequest = JSON.parse(setCall[1]);
      expect(updatedRequest.status).toBe(RequestStatus.CANCELLED);
    });

    it('should not remove from queue if already processing', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      await service.cancelRequest('req123');

      expect(mockRedisClient.zRem).not.toHaveBeenCalled();
    });
  });

  describe('getRequestStatus', () => {
    it('should return request status', async () => {
      await service.connect();

      const mockRequest = {
        id: 'req123',
        userId: 'user123',
        contentId: 'content456',
        operation: 'test_operation',
        priority: RequestPriority.NORMAL,
        status: RequestStatus.PROCESSING,
        payload: { data: 'test' },
        createdAt: new Date(),
        startedAt: new Date(),
        retryCount: 0,
        maxRetries: 3
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockRequest));

      const status = await service.getRequestStatus('req123');

      expect(status).toBeDefined();
      expect(status?.id).toBe('req123');
      expect(status?.status).toBe(RequestStatus.PROCESSING);
    });

    it('should return null if request not found', async () => {
      await service.connect();
      mockRedisClient.get.mockResolvedValueOnce(null);

      const status = await service.getRequestStatus('nonexistent');

      expect(status).toBeNull();
    });
  });

  describe('getQueueSize', () => {
    it('should return queue size for specific priority', async () => {
      await service.connect();
      mockRedisClient.zCard.mockResolvedValueOnce(5);

      const size = await service.getQueueSize(RequestPriority.HIGH);

      expect(size).toBe(5);
      expect(mockRedisClient.zCard).toHaveBeenCalledTimes(1);
    });

    it('should return total queue size across all priorities', async () => {
      await service.connect();
      mockRedisClient.zCard
        .mockResolvedValueOnce(2)  // URGENT
        .mockResolvedValueOnce(3)  // HIGH
        .mockResolvedValueOnce(5)  // NORMAL
        .mockResolvedValueOnce(1); // LOW

      const size = await service.getQueueSize();

      expect(size).toBe(11);
      expect(mockRedisClient.zCard).toHaveBeenCalledTimes(4);
    });
  });

  describe('getMetrics', () => {
    it('should return queue metrics', async () => {
      await service.connect();
      
      const mockMetrics = {
        queuedCount: 10,
        processingCount: 2,
        completedCount: 50,
        failedCount: 3,
        averageWaitTime: 5000,
        averageProcessingTime: 10000
      };

      mockRedisClient.get.mockResolvedValueOnce(JSON.stringify(mockMetrics));

      const metrics = await service.getMetrics();

      expect(metrics).toEqual(mockMetrics);
    });

    it('should return default metrics if none exist', async () => {
      await service.connect();
      mockRedisClient.get.mockResolvedValueOnce(null);
      mockRedisClient.zCard.mockResolvedValue(0);

      const metrics = await service.getMetrics();

      expect(metrics.queuedCount).toBe(0);
      expect(metrics.completedCount).toBe(0);
      expect(metrics.failedCount).toBe(0);
    });
  });

  describe('clearAllQueues', () => {
    it('should clear all priority queues', async () => {
      await service.connect();

      await service.clearAllQueues();

      // Should delete 4 priority queues + 1 metrics key
      expect(mockRedisClient.del).toHaveBeenCalledTimes(5);
    });
  });

  describe('connection management', () => {
    it('should connect to Redis', async () => {
      await service.connect();

      expect(mockRedisClient.connect).toHaveBeenCalled();
    });

    it('should disconnect from Redis', async () => {
      await service.connect();
      await service.disconnect();

      expect(mockRedisClient.quit).toHaveBeenCalled();
    });

    it('should not connect if already connected', async () => {
      await service.connect();
      await service.connect();

      expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
    });
  });
});
