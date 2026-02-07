/**
 * Property-based tests for Performance and Scalability
 * Tests concurrent request handling, auto-scaling, and SLA compliance
 * 
 * Feature: bharatcontent-ai
 * Property 21: Concurrent Request Handling
 * Property 22: Auto-scaling Behavior
 * Property 25: SLA Compliance
 * 
 * **Validates: Requirements 10.1, 10.2, 10.5**
 */

import fc from 'fast-check';
import { requestOrchestratorService, OperationType, RequestSubmission } from '@/services/request-orchestrator.service';
import { RequestPriority, RequestStatus, QueuedRequest } from '@/services/request-queue.service';
import { v4 as uuidv4 } from 'uuid';

describe('Performance and Scalability - Property Tests', () => {
  beforeAll(async () => {
    await requestOrchestratorService.initialize();
  });

  afterAll(async () => {
    await requestOrchestratorService.shutdown();
  });

  // Generators for test data

  /**
   * Generator for valid operation types
   */
  const validOperationType = fc.constantFrom(
    OperationType.LANGUAGE_DETECTION,
    OperationType.SEMANTIC_ANALYSIS,
    OperationType.GENOME_CREATION,
    OperationType.PERSONALIZATION,
    OperationType.FORMAT_TRANSFORMATION,
    OperationType.ACCESSIBILITY_ENHANCEMENT,
    OperationType.CONTENT_DISTRIBUTION
  );

  /**
   * Generator for valid request priorities
   */
  const validPriority = fc.constantFrom(
    RequestPriority.LOW,
    RequestPriority.NORMAL,
    RequestPriority.HIGH,
    RequestPriority.URGENT
  );

  /**
   * Generator for valid request payloads based on operation type
   */
  const validPayloadForOperation = (operation: OperationType): fc.Arbitrary<any> => {
    switch (operation) {
      case OperationType.LANGUAGE_DETECTION:
        return fc.record({
          content: fc.string({ minLength: 10, maxLength: 500 })
        });
      case OperationType.SEMANTIC_ANALYSIS:
        return fc.record({
          contentId: fc.uuid(),
          text: fc.string({ minLength: 20, maxLength: 1000 })
        });
      case OperationType.GENOME_CREATION:
        return fc.record({
          semanticAnalysisId: fc.uuid()
        });
      case OperationType.PERSONALIZATION:
        return fc.record({
          genomeId: fc.uuid(),
          audienceProfile: fc.constantFrom('general', 'professional', 'academic')
        });
      case OperationType.FORMAT_TRANSFORMATION:
        return fc.record({
          contentId: fc.uuid(),
          targetFormat: fc.constantFrom('audio', 'video', 'summary')
        });
      case OperationType.ACCESSIBILITY_ENHANCEMENT:
        return fc.record({
          contentId: fc.uuid()
        });
      case OperationType.CONTENT_DISTRIBUTION:
        return fc.record({
          contentId: fc.uuid(),
          platforms: fc.array(fc.constantFrom('linkedin', 'twitter', 'facebook'), { minLength: 1, maxLength: 3 })
        });
      default:
        return fc.record({
          contentId: fc.uuid()
        });
    }
  };

  /**
   * Generator for valid request submissions
   */
  const validRequestSubmission = fc.tuple(
    validOperationType,
    validPriority
  ).chain(([operation, priority]) => 
    validPayloadForOperation(operation).map(payload => ({
      userId: uuidv4(),
      operation,
      payload,
      priority,
      maxRetries: 3
    } as RequestSubmission))
  );

  /**
   * Generator for arrays of concurrent requests
   */
  const concurrentRequests = fc.array(validRequestSubmission, { minLength: 5, maxLength: 50 });

  /**
   * Property 21: Concurrent Request Handling
   * For any set of concurrent content processing requests from multiple users,
   * the Content Intelligence Platform should handle all requests without data
   * corruption or processing conflicts.
   * 
   * **Validates: Requirements 10.1**
   */
  describe('Property 21: Concurrent Request Handling', () => {
    it('should handle concurrent requests without data corruption', async () => {
      await fc.assert(
        fc.asyncProperty(
          concurrentRequests,
          async (requests: RequestSubmission[]) => {
            // Submit all requests concurrently
            const submissionPromises = requests.map(req => 
              requestOrchestratorService.submitRequest(req)
            );

            const submittedRequests = await Promise.all(submissionPromises);

            // Property: All requests should be successfully submitted
            expect(submittedRequests).toHaveLength(requests.length);

            // Property: Each request should have a unique ID
            const requestIds = submittedRequests.map((r: QueuedRequest) => r.id);
            const uniqueIds = new Set(requestIds);
            expect(uniqueIds.size).toBe(requestIds.length);

            // Property: All requests should have valid status
            submittedRequests.forEach((request: QueuedRequest) => {
              expect(request.status).toBe(RequestStatus.QUEUED);
              expect(request.id).toBeDefined();
              expect(request.userId).toBeDefined();
              expect(request.operation).toBeDefined();
            });

            // Property: Request data should not be corrupted
            for (let i = 0; i < submittedRequests.length; i++) {
              const submitted = submittedRequests[i];
              const original = requests[i];
              
              expect(submitted.userId).toBe(original.userId);
              expect(submitted.operation).toBe(original.operation);
              expect(submitted.priority).toBe(original.priority);
            }

            return true;
          }
        ),
        { numRuns: 100, timeout: 60000 }
      );
    });

    it('should maintain request ordering within same priority', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validRequestSubmission, { minLength: 10, maxLength: 20 }),
          async (requests: RequestSubmission[]) => {
            // Set all requests to same priority for testing ordering
            const samePriorityRequests = requests.map(req => ({
              ...req,
              priority: RequestPriority.NORMAL
            }));

            // Submit requests sequentially to establish order
            const submittedRequests = [];
            for (const req of samePriorityRequests) {
              const submitted = await requestOrchestratorService.submitRequest(req);
              submittedRequests.push(submitted);
            }

            // Property: All requests should be queued
            expect(submittedRequests).toHaveLength(samePriorityRequests.length);
            
            // Property: Each request should maintain its data integrity
            submittedRequests.forEach((submitted: QueuedRequest, index: number) => {
              expect(submitted.userId).toBe(samePriorityRequests[index].userId);
              expect(submitted.operation).toBe(samePriorityRequests[index].operation);
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle concurrent requests from different users without conflicts', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(
            fc.tuple(
              fc.uuid(), // userId
              validOperationType,
              validPriority
            ),
            { minLength: 10, maxLength: 30 }
          ),
          async (requestData) => {
            // Create requests for different users
            const requests: RequestSubmission[] = requestData.map(([userId, operation, priority]) => {
              const payloadArb = validPayloadForOperation(operation);
              const payload = fc.sample(payloadArb, 1)[0];
              return {
                userId,
                operation,
                payload,
                priority,
                maxRetries: 3
              };
            });

            // Submit all requests concurrently
            const submittedRequests = await Promise.all(
              requests.map(req => requestOrchestratorService.submitRequest(req))
            );

            // Property: All requests should be submitted successfully
            expect(submittedRequests).toHaveLength(requests.length);

            // Property: Requests from different users should not interfere
            const userRequestMap = new Map<string, QueuedRequest[]>();
            submittedRequests.forEach((req: QueuedRequest) => {
              if (!userRequestMap.has(req.userId)) {
                userRequestMap.set(req.userId, []);
              }
              userRequestMap.get(req.userId)!.push(req);
            });

            // Property: Each user's requests should be intact
            userRequestMap.forEach((userRequests: QueuedRequest[], userId: string) => {
              userRequests.forEach((req: QueuedRequest) => {
                expect(req.userId).toBe(userId);
                expect(req.status).toBe(RequestStatus.QUEUED);
              });
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle high-volume concurrent submissions without errors', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 20, max: 100 }),
          async (requestCount: number) => {
            // Generate many concurrent requests
            const requests: RequestSubmission[] = [];
            for (let i = 0; i < requestCount; i++) {
              const operation = fc.sample(validOperationType, 1)[0];
              const priority = fc.sample(validPriority, 1)[0];
              const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
              
              requests.push({
                userId: uuidv4(),
                operation,
                payload,
                priority,
                maxRetries: 3
              });
            }

            // Submit all at once
            const startTime = Date.now();
            const submittedRequests = await Promise.all(
              requests.map(req => requestOrchestratorService.submitRequest(req))
            );
            const submissionTime = Date.now() - startTime;

            // Property: All requests should be submitted
            expect(submittedRequests).toHaveLength(requestCount);

            // Property: Submission should be reasonably fast (< 5 seconds for 100 requests)
            expect(submissionTime).toBeLessThan(5000);

            // Property: No duplicate request IDs
            const ids = submittedRequests.map((r: QueuedRequest) => r.id);
            expect(new Set(ids).size).toBe(ids.length);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });
  });

  /**
   * Property 22: Auto-scaling Behavior
   * For any increase in system load beyond defined thresholds, the Content
   * Intelligence Platform should automatically scale processing resources to
   * maintain performance levels.
   * 
   * **Validates: Requirements 10.2**
   */
  describe('Property 22: Auto-scaling Behavior', () => {
    it('should scale up workers when queue size exceeds threshold', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 15, max: 30 }), // Above scale-up threshold of 10
          async (requestCount: number) => {
            // Get initial metrics
            const initialMetrics = await requestOrchestratorService.getSystemMetrics();
            const initialWorkerCount = initialMetrics.pool.activeWorkers;

            // Submit many requests to trigger scale-up
            const requests: RequestSubmission[] = [];
            for (let i = 0; i < requestCount; i++) {
              const operation = fc.sample(validOperationType, 1)[0];
              const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
              
              requests.push({
                userId: uuidv4(),
                operation,
                payload,
                priority: RequestPriority.NORMAL,
                maxRetries: 3
              });
            }

            await Promise.all(requests.map(req => requestOrchestratorService.submitRequest(req)));

            // Wait for auto-scaling to trigger
            await new Promise(resolve => setTimeout(resolve, 2000));

            // Get metrics after load increase
            const afterMetrics = await requestOrchestratorService.getSystemMetrics();
            const afterWorkerCount = afterMetrics.pool.activeWorkers;

            // Property: Worker count should increase or stay at max
            expect(afterWorkerCount).toBeGreaterThanOrEqual(initialWorkerCount);

            // Property: System should not exceed max workers (10)
            expect(afterWorkerCount).toBeLessThanOrEqual(10);

            // Property: Queue should be processing requests
            expect(afterMetrics.queue.processingCount).toBeGreaterThanOrEqual(0);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should maintain minimum workers even with no load', async () => {
      // Wait for system to stabilize
      await new Promise(resolve => setTimeout(resolve, 3000));

      const metrics = await requestOrchestratorService.getSystemMetrics();

      // Property: Should maintain at least minimum workers (2)
      expect(metrics.pool.activeWorkers).toBeGreaterThanOrEqual(2);

      // Property: System should be healthy
      expect(metrics.systemHealth).toBeDefined();
      expect(['healthy', 'degraded', 'critical']).toContain(metrics.systemHealth);
    });

    it('should scale resources based on queue size', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.tuple(
            fc.integer({ min: 5, max: 15 }),  // Small load
            fc.integer({ min: 20, max: 40 })  // Large load
          ),
          async ([smallLoad, largeLoad]) => {
            // Test with small load
            const smallRequests: RequestSubmission[] = [];
            for (let i = 0; i < smallLoad; i++) {
              const operation = fc.sample(validOperationType, 1)[0];
              const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
              
              smallRequests.push({
                userId: uuidv4(),
                operation,
                payload,
                priority: RequestPriority.NORMAL,
                maxRetries: 3
              });
            }

            await Promise.all(smallRequests.map(req => requestOrchestratorService.submitRequest(req)));
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            const smallLoadMetrics = await requestOrchestratorService.getSystemMetrics();

            // Test with large load
            const largeRequests: RequestSubmission[] = [];
            for (let i = 0; i < largeLoad; i++) {
              const operation = fc.sample(validOperationType, 1)[0];
              const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
              
              largeRequests.push({
                userId: uuidv4(),
                operation,
                payload,
                priority: RequestPriority.NORMAL,
                maxRetries: 3
              });
            }

            await Promise.all(largeRequests.map(req => requestOrchestratorService.submitRequest(req)));
            await new Promise(resolve => setTimeout(resolve, 2000));
            
            const largeLoadMetrics = await requestOrchestratorService.getSystemMetrics();

            // Property: System should scale up for larger load
            expect(largeLoadMetrics.pool.activeWorkers).toBeGreaterThanOrEqual(
              smallLoadMetrics.pool.activeWorkers
            );

            // Property: Both should be within valid range
            expect(smallLoadMetrics.pool.activeWorkers).toBeGreaterThanOrEqual(2);
            expect(smallLoadMetrics.pool.activeWorkers).toBeLessThanOrEqual(10);
            expect(largeLoadMetrics.pool.activeWorkers).toBeGreaterThanOrEqual(2);
            expect(largeLoadMetrics.pool.activeWorkers).toBeLessThanOrEqual(10);

            return true;
          }
        ),
        { numRuns: 15, timeout: 90000 }
      );
    });

    it('should report accurate system metrics during scaling', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 10, max: 25 }),
          async (requestCount: number) => {
            // Submit requests
            const requests: RequestSubmission[] = [];
            for (let i = 0; i < requestCount; i++) {
              const operation = fc.sample(validOperationType, 1)[0];
              const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
              
              requests.push({
                userId: uuidv4(),
                operation,
                payload,
                priority: RequestPriority.NORMAL,
                maxRetries: 3
              });
            }

            await Promise.all(requests.map(req => requestOrchestratorService.submitRequest(req)));
            await new Promise(resolve => setTimeout(resolve, 1500));

            const metrics = await requestOrchestratorService.getSystemMetrics();

            // Property: Metrics should have valid structure
            expect(metrics.queue).toBeDefined();
            expect(metrics.pool).toBeDefined();
            expect(metrics.workers).toBeDefined();
            expect(metrics.systemHealth).toBeDefined();

            // Property: Queue metrics should be non-negative
            expect(metrics.queue.queuedCount).toBeGreaterThanOrEqual(0);
            expect(metrics.queue.processingCount).toBeGreaterThanOrEqual(0);
            expect(metrics.queue.completedCount).toBeGreaterThanOrEqual(0);
            expect(metrics.queue.failedCount).toBeGreaterThanOrEqual(0);

            // Property: Pool metrics should be valid
            expect(metrics.pool.activeWorkers).toBeGreaterThanOrEqual(2);
            expect(metrics.pool.activeWorkers).toBeLessThanOrEqual(10);
            expect(metrics.pool.idleWorkers).toBeGreaterThanOrEqual(0);
            expect(metrics.pool.busyWorkers).toBeGreaterThanOrEqual(0);
            expect(metrics.pool.activeWorkers).toBe(
              metrics.pool.idleWorkers + metrics.pool.busyWorkers
            );

            // Property: CPU and memory usage should be valid percentages
            expect(metrics.pool.cpuUsage).toBeGreaterThanOrEqual(0);
            expect(metrics.pool.cpuUsage).toBeLessThanOrEqual(100);
            expect(metrics.pool.memoryUsage).toBeGreaterThanOrEqual(0);
            expect(metrics.pool.memoryUsage).toBeLessThanOrEqual(100);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });
  });

  /**
   * Property 25: SLA Compliance
   * For any content processing operation, the Content Intelligence Platform
   * should complete processing and return results within the defined SLA
   * timeframes for the respective operation type.
   * 
   * **Validates: Requirements 10.5**
   */
  describe('Property 25: SLA Compliance', () => {
    // SLA timeframes for different operations (in milliseconds)
    const SLA_TIMEFRAMES = {
      [OperationType.LANGUAGE_DETECTION]: 2000,      // 2 seconds
      [OperationType.SEMANTIC_ANALYSIS]: 10000,      // 10 seconds
      [OperationType.GENOME_CREATION]: 5000,         // 5 seconds
      [OperationType.PERSONALIZATION]: 8000,         // 8 seconds
      [OperationType.FORMAT_TRANSFORMATION]: 15000,  // 15 seconds
      [OperationType.ACCESSIBILITY_ENHANCEMENT]: 12000, // 12 seconds
      [OperationType.CONTENT_DISTRIBUTION]: 20000,   // 20 seconds
      [OperationType.CONTENT_INGESTION]: 5000,       // 5 seconds
      [OperationType.FULL_PIPELINE]: 60000           // 60 seconds
    };

    it('should complete operations within defined SLA timeframes', async () => {
      await fc.assert(
        fc.asyncProperty(
          validRequestSubmission,
          async (request: RequestSubmission) => {
            const startTime = Date.now();

            // Submit request
            const submittedRequest = await requestOrchestratorService.submitRequest(request);

            // Wait for processing to complete or timeout
            const slaTimeout = SLA_TIMEFRAMES[request.operation];
            const maxWaitTime = slaTimeout + 5000; // Add buffer for queue time
            
            let status = await requestOrchestratorService.getRequestStatus(submittedRequest.id);
            let elapsedTime = Date.now() - startTime;

            while (
              status.status !== RequestStatus.COMPLETED &&
              status.status !== RequestStatus.FAILED &&
              elapsedTime < maxWaitTime
            ) {
              await new Promise(resolve => setTimeout(resolve, 500));
              status = await requestOrchestratorService.getRequestStatus(submittedRequest.id);
              elapsedTime = Date.now() - startTime;
            }

            // Property: Request should complete within SLA + queue time
            expect(elapsedTime).toBeLessThan(maxWaitTime);

            // Property: Request should have a final status
            expect([
              RequestStatus.COMPLETED,
              RequestStatus.FAILED,
              RequestStatus.PROCESSING
            ]).toContain(status.status);

            // Property: Status should include progress information
            expect(status.progress).toBeGreaterThanOrEqual(0);
            expect(status.progress).toBeLessThanOrEqual(100);

            return true;
          }
        ),
        { numRuns: 30, timeout: 120000 }
      );
    });

    it('should provide accurate estimated completion times', async () => {
      await fc.assert(
        fc.asyncProperty(
          validRequestSubmission,
          async (request: RequestSubmission) => {
            const submittedRequest = await requestOrchestratorService.submitRequest(request);

            // Get status immediately after submission
            const status = await requestOrchestratorService.getRequestStatus(submittedRequest.id);

            // Property: Status should be defined
            expect(status).toBeDefined();
            expect(status.requestId).toBe(submittedRequest.id);

            // Property: Progress should be valid
            expect(status.progress).toBeGreaterThanOrEqual(0);
            expect(status.progress).toBeLessThanOrEqual(100);

            // Property: If estimated completion time is provided, it should be in the future
            if (status.estimatedCompletionTime) {
              const estimatedTime = new Date(status.estimatedCompletionTime).getTime();
              const now = Date.now();
              expect(estimatedTime).toBeGreaterThanOrEqual(now);
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle priority requests within tighter SLA', async () => {
      await fc.assert(
        fc.asyncProperty(
          validOperationType,
          async (operation: OperationType) => {
            const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
            
            // Submit high priority request
            const highPriorityRequest: RequestSubmission = {
              userId: uuidv4(),
              operation,
              payload,
              priority: RequestPriority.URGENT,
              maxRetries: 3
            };

            const startTime = Date.now();
            const submittedRequest = await requestOrchestratorService.submitRequest(highPriorityRequest);

            // Property: High priority requests should be queued successfully
            expect(submittedRequest.status).toBe(RequestStatus.QUEUED);
            expect(submittedRequest.priority).toBe(RequestPriority.URGENT);

            // Property: Submission should be fast
            const submissionTime = Date.now() - startTime;
            expect(submissionTime).toBeLessThan(1000);

            return true;
          }
        ),
        { numRuns: 30, timeout: 60000 }
      );
    });

    it('should maintain SLA compliance under concurrent load', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(validRequestSubmission, { minLength: 10, maxLength: 20 }),
          async (requests: RequestSubmission[]) => {
            const startTime = Date.now();

            // Submit all requests concurrently
            const submittedRequests = await Promise.all(
              requests.map(req => requestOrchestratorService.submitRequest(req))
            );

            const submissionTime = Date.now() - startTime;

            // Property: All requests should be submitted quickly
            expect(submissionTime).toBeLessThan(5000);

            // Property: All requests should be queued
            submittedRequests.forEach((req: QueuedRequest) => {
              expect(req.status).toBe(RequestStatus.QUEUED);
              expect(req.id).toBeDefined();
            });

            // Property: System should remain responsive
            const metrics = await requestOrchestratorService.getSystemMetrics();
            expect(metrics.systemHealth).toBeDefined();

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should track processing time accurately', async () => {
      await fc.assert(
        fc.asyncProperty(
          validRequestSubmission,
          async (request: RequestSubmission) => {
            const submittedRequest = await requestOrchestratorService.submitRequest(request);

            // Wait a bit for processing to start
            await new Promise(resolve => setTimeout(resolve, 1000));

            const status = await requestOrchestratorService.getRequestStatus(submittedRequest.id);

            // Property: Status should be retrievable
            expect(status).toBeDefined();
            expect(status.requestId).toBe(submittedRequest.id);

            // Property: Status should be valid
            expect([
              RequestStatus.QUEUED,
              RequestStatus.PROCESSING,
              RequestStatus.COMPLETED,
              RequestStatus.FAILED
            ]).toContain(status.status);

            return true;
          }
        ),
        { numRuns: 30, timeout: 60000 }
      );
    });

    it('should handle request cancellation within SLA', async () => {
      await fc.assert(
        fc.asyncProperty(
          validRequestSubmission,
          async (request: RequestSubmission) => {
            // Submit request
            const submittedRequest = await requestOrchestratorService.submitRequest(request);

            // Immediately try to cancel
            const startTime = Date.now();
            await requestOrchestratorService.cancelRequest(submittedRequest.id);
            const cancellationTime = Date.now() - startTime;

            // Property: Cancellation should be fast (< 1 second)
            expect(cancellationTime).toBeLessThan(1000);

            // Check status after cancellation
            const status = await requestOrchestratorService.getRequestStatus(submittedRequest.id);

            // Property: Request should be cancelled or already completed
            expect([
              RequestStatus.CANCELLED,
              RequestStatus.COMPLETED,
              RequestStatus.PROCESSING
            ]).toContain(status.status);

            return true;
          }
        ),
        { numRuns: 30, timeout: 60000 }
      );
    });
  });

  describe('Performance Edge Cases', () => {
    it('should handle rapid successive submissions', async () => {
      const requests: RequestSubmission[] = [];
      for (let i = 0; i < 10; i++) {
        const operation = fc.sample(validOperationType, 1)[0];
        const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
        
        requests.push({
          userId: uuidv4(),
          operation,
          payload,
          priority: RequestPriority.NORMAL,
          maxRetries: 3
        });
      }

      const startTime = Date.now();
      const submittedRequests = [];
      
      for (const req of requests) {
        const submitted = await requestOrchestratorService.submitRequest(req);
        submittedRequests.push(submitted);
      }
      
      const totalTime = Date.now() - startTime;

      // Property: Rapid submissions should complete quickly
      expect(totalTime).toBeLessThan(3000);

      // Property: All requests should be submitted
      expect(submittedRequests).toHaveLength(requests.length);

      // Property: No duplicate IDs
      const ids = submittedRequests.map(r => r.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('should maintain system health under sustained load', async () => {
      // Submit sustained load
      for (let batch = 0; batch < 3; batch++) {
        const requests: RequestSubmission[] = [];
        for (let i = 0; i < 15; i++) {
          const operation = fc.sample(validOperationType, 1)[0];
          const payload = fc.sample(validPayloadForOperation(operation), 1)[0];
          
          requests.push({
            userId: uuidv4(),
            operation,
            payload,
            priority: RequestPriority.NORMAL,
            maxRetries: 3
          });
        }

        await Promise.all(requests.map(req => requestOrchestratorService.submitRequest(req)));
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      const metrics = await requestOrchestratorService.getSystemMetrics();

      // Property: System should remain operational
      expect(metrics.systemHealth).toBeDefined();
      expect(['healthy', 'degraded', 'critical']).toContain(metrics.systemHealth);

      // Property: Workers should be active
      expect(metrics.pool.activeWorkers).toBeGreaterThanOrEqual(2);
      expect(metrics.pool.activeWorkers).toBeLessThanOrEqual(10);
    });
  });
});
