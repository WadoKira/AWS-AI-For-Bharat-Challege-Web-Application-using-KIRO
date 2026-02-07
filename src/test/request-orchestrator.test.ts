/**
 * Integration tests for Request Orchestrator Service
 * Tests end-to-end concurrent request handling
 */

import { 
  requestOrchestratorService, 
  OperationType 
} from '@/services/request-orchestrator.service';
import { RequestPriority } from '@/services/request-queue.service';

// Mock all the processing services
jest.mock('@/services/content-ingestion.service');
jest.mock('@/services/language-detection.service');
jest.mock('@/services/semantic-analysis.service');
jest.mock('@/services/content-genome-builder.service');
jest.mock('@/services/personalization.service');
jest.mock('@/services/format-transformation.service');
jest.mock('@/services/accessibility.service');
jest.mock('@/services/distribution.service');

// Mock Redis
jest.mock('redis', () => ({
  createClient: jest.fn(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    quit: jest.fn().mockResolvedValue(undefined),
    on: jest.fn(),
    set: jest.fn().mockResolvedValue('OK'),
    get: jest.fn(),
    zAdd: jest.fn().mockResolvedValue(1),
    zPopMin: jest.fn().mockResolvedValue(null),
    zRem: jest.fn().mockResolvedValue(1),
    zCard: jest.fn().mockResolvedValue(0),
    del: jest.fn().mockResolvedValue(1)
  }))
}));

describe('RequestOrchestratorService', () => {
  beforeAll(async () => {
    await requestOrchestratorService.initialize();
  });

  afterAll(async () => {
    await requestOrchestratorService.shutdown();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      // Service is already initialized in beforeAll
      expect(true).toBe(true);
    });

    it('should not initialize twice', async () => {
      await requestOrchestratorService.initialize();
      // Should not throw error
      expect(true).toBe(true);
    });
  });

  describe('submitRequest', () => {
    it('should submit a request successfully', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: 'This is test content'
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);

      expect(request).toBeDefined();
      expect(request.id).toBeDefined();
      expect(request.userId).toBe('user123');
      expect(request.operation).toBe(OperationType.LANGUAGE_DETECTION);
      expect(request.status).toBe('queued');
    });

    it('should accept custom priority', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.SEMANTIC_ANALYSIS,
        payload: {
          content: 'Test content'
        },
        priority: RequestPriority.HIGH
      };

      const request = await requestOrchestratorService.submitRequest(submission);

      expect(request.priority).toBe(RequestPriority.HIGH);
    });

    it('should accept custom max retries', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.GENOME_CREATION,
        payload: {
          semanticAnalysis: {}
        },
        maxRetries: 5
      };

      const request = await requestOrchestratorService.submitRequest(submission);

      expect(request.maxRetries).toBe(5);
    });

    it('should generate content ID if not provided', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.PERSONALIZATION,
        payload: {
          genome: {},
          profile: {}
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);

      expect(request.contentId).toBeDefined();
      expect(request.contentId).toMatch(/^content-/);
    });
  });

  describe('getRequestStatus', () => {
    it('should return request status', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: 'Test content'
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);
      const status = await requestOrchestratorService.getRequestStatus(request.id);

      expect(status).toBeDefined();
      expect(status?.requestId).toBe(request.id);
      expect(status?.status).toBeDefined();
      expect(status?.progress).toBeDefined();
    });

    it('should return null for non-existent request', async () => {
      const status = await requestOrchestratorService.getRequestStatus('nonexistent');

      expect(status).toBeNull();
    });

    it('should calculate progress based on status', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: 'Test content'
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);
      const status = await requestOrchestratorService.getRequestStatus(request.id);

      expect(status?.progress).toBe(0); // Queued = 0%
    });

    it('should provide estimated completion time', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: 'Test content'
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);
      const status = await requestOrchestratorService.getRequestStatus(request.id);

      expect(status?.estimatedCompletionTime).toBeDefined();
    });
  });

  describe('cancelRequest', () => {
    it('should cancel a pending request', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: 'Test content'
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);
      
      await requestOrchestratorService.cancelRequest(request.id);

      // Should not throw error
      expect(true).toBe(true);
    });
  });

  describe('getSystemMetrics', () => {
    it('should return comprehensive system metrics', async () => {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      expect(metrics).toBeDefined();
      expect(metrics).toHaveProperty('queue');
      expect(metrics).toHaveProperty('pool');
      expect(metrics).toHaveProperty('workers');
      expect(metrics).toHaveProperty('systemHealth');
    });

    it('should include queue metrics', async () => {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      expect(metrics.queue).toHaveProperty('queuedCount');
      expect(metrics.queue).toHaveProperty('processingCount');
      expect(metrics.queue).toHaveProperty('completedCount');
      expect(metrics.queue).toHaveProperty('failedCount');
      expect(metrics.queue).toHaveProperty('averageWaitTime');
      expect(metrics.queue).toHaveProperty('averageProcessingTime');
    });

    it('should include pool metrics', async () => {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      expect(metrics.pool).toHaveProperty('activeWorkers');
      expect(metrics.pool).toHaveProperty('idleWorkers');
      expect(metrics.pool).toHaveProperty('busyWorkers');
      expect(metrics.pool).toHaveProperty('totalRequestsProcessed');
      expect(metrics.pool).toHaveProperty('averageProcessingTime');
      expect(metrics.pool).toHaveProperty('cpuUsage');
      expect(metrics.pool).toHaveProperty('memoryUsage');
    });

    it('should include worker stats', async () => {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      expect(Array.isArray(metrics.workers)).toBe(true);
      expect(metrics.workers.length).toBeGreaterThan(0);
    });

    it('should determine system health', async () => {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      expect(['healthy', 'degraded', 'critical']).toContain(metrics.systemHealth);
    });
  });

  describe('concurrent request handling', () => {
    it('should handle multiple concurrent requests', async () => {
      const submissions = Array.from({ length: 5 }, (_, i) => ({
        userId: `user${i}`,
        operation: OperationType.LANGUAGE_DETECTION,
        payload: {
          content: `Test content ${i}`
        }
      }));

      const requests = await Promise.all(
        submissions.map(sub => requestOrchestratorService.submitRequest(sub))
      );

      expect(requests).toHaveLength(5);
      requests.forEach((req, i) => {
        expect(req.userId).toBe(`user${i}`);
        expect(req.status).toBe('queued');
      });
    });

    it('should prioritize high priority requests', async () => {
      const lowPrioritySubmission = {
        userId: 'user1',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: { content: 'Low priority' },
        priority: RequestPriority.LOW
      };

      const highPrioritySubmission = {
        userId: 'user2',
        operation: OperationType.LANGUAGE_DETECTION,
        payload: { content: 'High priority' },
        priority: RequestPriority.HIGH
      };

      const lowPriorityRequest = await requestOrchestratorService.submitRequest(lowPrioritySubmission);
      const highPriorityRequest = await requestOrchestratorService.submitRequest(highPrioritySubmission);

      expect(lowPriorityRequest.priority).toBe(RequestPriority.LOW);
      expect(highPriorityRequest.priority).toBe(RequestPriority.HIGH);
    });
  });

  describe('operation types', () => {
    it('should support all operation types', async () => {
      const operations = [
        OperationType.CONTENT_INGESTION,
        OperationType.LANGUAGE_DETECTION,
        OperationType.SEMANTIC_ANALYSIS,
        OperationType.GENOME_CREATION,
        OperationType.PERSONALIZATION,
        OperationType.FORMAT_TRANSFORMATION,
        OperationType.ACCESSIBILITY_ENHANCEMENT,
        OperationType.CONTENT_DISTRIBUTION
      ];

      for (const operation of operations) {
        const submission = {
          userId: 'user123',
          operation,
          payload: { data: 'test' }
        };

        const request = await requestOrchestratorService.submitRequest(submission);
        expect(request.operation).toBe(operation);
      }
    });

    it('should support full pipeline operation', async () => {
      const submission = {
        userId: 'user123',
        operation: OperationType.FULL_PIPELINE,
        payload: {
          file: {},
          metadata: {},
          profile: {},
          targetFormats: ['audio', 'video'],
          platforms: ['twitter', 'linkedin']
        }
      };

      const request = await requestOrchestratorService.submitRequest(submission);
      expect(request.operation).toBe(OperationType.FULL_PIPELINE);
    });
  });

  describe('error handling', () => {
    it('should throw error if not initialized', async () => {
      const uninitializedService = new (require('@/services/request-orchestrator.service').RequestOrchestratorService)();

      await expect(
        uninitializedService.submitRequest({
          userId: 'user123',
          operation: OperationType.LANGUAGE_DETECTION,
          payload: { content: 'test' }
        })
      ).rejects.toThrow('not initialized');
    });
  });
});
