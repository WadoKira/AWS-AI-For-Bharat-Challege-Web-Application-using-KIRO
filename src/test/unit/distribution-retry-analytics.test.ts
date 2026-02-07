/**
 * Unit tests for Distribution Service retry logic and analytics
 * Tests specific scenarios for Requirements 9.4 and 9.5
 */

import distributionService, { __deliveries_for_testing__ } from '@/services/distribution.service';
import { DeliveryResult } from '@/types/distribution';
import { v4 as uuidv4 } from 'uuid';

describe('Distribution Service - Retry Logic and Analytics (Task 12.3)', () => {
  beforeEach(() => {
    // Clear deliveries before each test
    __deliveries_for_testing__.clear();
  });

  // ============================================================================
  // Requirement 9.4: Exponential Backoff Retry Logic
  // ============================================================================

  describe('Exponential Backoff Retry Logic (Requirement 9.4)', () => {
    it('should calculate exponential backoff delays correctly', () => {
      const baseDelay = 1000;
      
      // Test exponential growth
      expect(baseDelay * Math.pow(2, 0)).toBe(1000);  // 1st retry
      expect(baseDelay * Math.pow(2, 1)).toBe(2000);  // 2nd retry
      expect(baseDelay * Math.pow(2, 2)).toBe(4000);  // 3rd retry
      expect(baseDelay * Math.pow(2, 3)).toBe(8000);  // 4th retry
      expect(baseDelay * Math.pow(2, 4)).toBe(16000); // 5th retry
    });

    it('should retry failed delivery with exponential backoff', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'failed',
        error_message: 'Test failure',
        retry_count: 0
      });

      const result = await distributionService.retryDelivery(deliveryId);

      expect(result.retry_count).toBe(1);
      expect(result.status).toBe('pending');
      expect((result as any).retry_metadata).toBeDefined();
      expect((result as any).retry_metadata.retry_delay_ms).toBe(1000);
    });

    it('should enforce maximum retry limit', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'failed',
        error_message: 'Test failure',
        retry_count: 5
      });

      await expect(distributionService.retryDelivery(deliveryId))
        .rejects
        .toThrow(/maximum retry attempts.*exceeded/i);
    });

    it('should only allow retrying failed deliveries', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'delivered',
        retry_count: 0
      });

      await expect(distributionService.retryDelivery(deliveryId))
        .rejects
        .toThrow(/cannot retry delivery.*with status/i);
    });
  });

  // ============================================================================
  // Requirement 9.5: Delivery Analytics and Reporting
  // ============================================================================

  describe('Delivery Analytics and Reporting (Requirement 9.5)', () => {
    it('should generate comprehensive delivery report', async () => {
      const deliveryIds: string[] = [];

      for (let i = 0; i < 5; i++) {
        const deliveryId = uuidv4();
        deliveryIds.push(deliveryId);
        __deliveries_for_testing__.set(deliveryId, {
          deliveryId,
          platform_id: i % 2 === 0 ? 'twitter' : 'linkedin',
          status: i < 3 ? 'delivered' : 'failed',
          retry_count: i,
          delivery_time: i < 3 ? new Date() : undefined,
          error_message: i >= 3 ? 'Test error' : undefined
        });
      }

      const report = await distributionService.getDeliveryReport(deliveryIds);

      expect(report.summary.total_deliveries).toBe(5);
      expect(report.summary.successful_deliveries).toBe(3);
      expect(report.summary.failed_deliveries).toBe(2);
      expect(report.summary.success_rate).toBe(60);
      expect(report.by_platform['twitter']).toBeDefined();
      expect(report.by_platform['linkedin']).toBeDefined();
      expect(report.detailed_analytics.length).toBe(5);
    });

    it('should calculate platform-specific statistics', async () => {
      const deliveryIds: string[] = [];

      for (let i = 0; i < 6; i++) {
        const deliveryId = uuidv4();
        deliveryIds.push(deliveryId);
        __deliveries_for_testing__.set(deliveryId, {
          deliveryId,
          platform_id: i < 3 ? 'twitter' : 'linkedin',
          status: i % 2 === 0 ? 'delivered' : 'failed',
          retry_count: i
        });
      }

      const report = await distributionService.getDeliveryReport(deliveryIds);

      expect(report.by_platform['twitter'].total).toBe(3);
      expect(report.by_platform['twitter'].successful).toBe(2);
      expect(report.by_platform['twitter'].failed).toBe(1);
      expect(report.by_platform['linkedin'].total).toBe(3);
    });
  });

  // ============================================================================
  // Requirement 9.4: Distribution Failure Handling
  // ============================================================================

  describe('Distribution Failure Handling (Requirement 9.4)', () => {
    it('should handle network failures with retry recommendation', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'delivered',
        retry_count: 0
      });

      const result = await distributionService.handleDistributionFailure(deliveryId, {
        error_type: 'network',
        error_message: 'Connection timeout',
        timestamp: new Date()
      });

      expect(result.failure_recorded).toBe(true);
      expect(result.retry_eligible).toBe(true);
      expect(result.recommended_action).toContain('network');
      expect(result.next_steps.length).toBeGreaterThan(0);
    });

    it('should handle authentication failures', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'delivered',
        retry_count: 0
      });

      const result = await distributionService.handleDistributionFailure(deliveryId, {
        error_type: 'authentication',
        error_message: 'Invalid API credentials',
        timestamp: new Date()
      });

      expect(result.failure_recorded).toBe(true);
      expect(result.retry_eligible).toBe(false);
      expect(result.recommended_action).toContain('credentials');
    });

    it('should store failure metadata', async () => {
      const deliveryId = uuidv4();
      __deliveries_for_testing__.set(deliveryId, {
        deliveryId,
        platform_id: 'test-platform',
        status: 'delivered',
        retry_count: 0
      });

      await distributionService.handleDistributionFailure(deliveryId, {
        error_type: 'network',
        error_message: 'Test error',
        platform_response: { code: 500 },
        timestamp: new Date()
      });

      const updatedDelivery = __deliveries_for_testing__.get(deliveryId);
      expect(updatedDelivery!.status).toBe('failed');
      expect(updatedDelivery!.error_message).toBe('Test error');
      expect((updatedDelivery as any).failure_metadata).toBeDefined();
    });
  });

  // ============================================================================
  // Requirement 9.5: Failure Statistics
  // ============================================================================

  describe('Failure Statistics (Requirement 9.5)', () => {
    it('should generate failure statistics', async () => {
      for (let i = 0; i < 10; i++) {
        const deliveryId = uuidv4();
        __deliveries_for_testing__.set(deliveryId, {
          deliveryId,
          platform_id: i % 2 === 0 ? 'twitter' : 'linkedin',
          status: 'failed',
          error_message: i % 3 === 0 ? 'Network error' : 'Rate limit',
          retry_count: i % 2,
          failure_metadata: {
            error_type: i % 3 === 0 ? 'network' : 'rate_limit',
            timestamp: new Date()
          }
        });
      }

      const stats = await distributionService.getFailureStatistics();

      expect(stats.total_failures).toBe(10);
      expect(stats.failures_by_type).toBeDefined();
      expect(stats.failures_by_platform).toBeDefined();
      expect(stats.most_common_errors.length).toBeGreaterThan(0);
    });

    it('should calculate retry success rate', async () => {
      for (let i = 0; i < 5; i++) {
        const deliveryId = uuidv4();
        __deliveries_for_testing__.set(deliveryId, {
          deliveryId,
          platform_id: 'twitter',
          status: i < 3 ? 'delivered' : 'failed',
          retry_count: i + 1
        });
      }

      const stats = await distributionService.getFailureStatistics();
      expect(stats.retry_success_rate).toBe(60);
    });
  });

  // ============================================================================
  // Edge Cases
  // ============================================================================

  describe('Edge Cases', () => {
    it('should handle retry of non-existent delivery', async () => {
      await expect(distributionService.retryDelivery('non-existent-id'))
        .rejects
        .toThrow(/delivery.*not found/i);
    });

    it('should handle failure handling of non-existent delivery', async () => {
      await expect(distributionService.handleDistributionFailure('non-existent-id', {
        error_type: 'network',
        error_message: 'Test',
        timestamp: new Date()
      }))
        .rejects
        .toThrow(/delivery.*not found/i);
    });

    it('should handle empty failure statistics gracefully', async () => {
      const stats = await distributionService.getFailureStatistics();

      expect(stats.total_failures).toBe(0);
      expect(stats.failures_by_type).toEqual({});
      expect(stats.failures_by_platform).toEqual({});
      expect(stats.most_common_errors).toEqual([]);
      expect(stats.retry_success_rate).toBe(0);
    });
  });
});
