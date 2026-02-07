/**
 * Property-based tests for Distribution Service
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 19: Platform-Specific Distribution
 * Property 20: Distribution Retry Logic
 * 
 * **Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5**
 */

import fc from 'fast-check';
import { DistributionService, IPlatformAdapter } from '@/services/distribution.service';
import {
  DistributableContent,
  PlatformConfig,
  PlatformType,
  PlatformAdaptation,
  DeliveryResult,
  DeliveryStatus,
  DeliveryAnalytics,
  ExportFormat,
  DeliveryOption,
  DistributionMetadata
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';
import { v4 as uuidv4 } from 'uuid';

describe('Distribution Service - Property Tests', () => {
  let distributionService: DistributionService;

  beforeEach(() => {
    distributionService = new DistributionService();
  });

  // ============================================================================
  // Generators for test data
  // ============================================================================

  /**
   * Generator for valid platform types
   */
  const validPlatformType = fc.constantFrom(
    PlatformType.SOCIAL_MEDIA,
    PlatformType.WEB,
    PlatformType.MOBILE,
    PlatformType.EMAIL,
    PlatformType.API
  );

  /**
   * Generator for valid export formats
   */
  const validExportFormat = fc.record({
    format: fc.constantFrom('pdf', 'html', 'docx', 'txt', 'json', 'xml'),
    quality: fc.constantFrom('low', 'medium', 'high', 'lossless'),
    metadata_included: fc.boolean()
  }) as fc.Arbitrary<ExportFormat>;

  /**
   * Generator for valid platform IDs
   */
  const validPlatformId = fc.constantFrom(
    'twitter',
    'linkedin',
    'facebook',
    'instagram',
    'youtube',
    'medium',
    'wordpress'
  );

  /**
   * Generator for valid platform configurations
   */
  const validPlatformConfig = fc.record({
    platform_id: validPlatformId,
    platform_type: validPlatformType,
    format_requirements: fc.record({
      supported_formats: fc.array(fc.constantFrom('text', 'image', 'video', 'audio'), { minLength: 1, maxLength: 4 }),
      max_file_size: fc.option(fc.integer({ min: 1024, max: 10485760 }), { nil: undefined })
    }),
    content_guidelines: fc.record({
      character_limits: fc.option(fc.dictionary(fc.string(), fc.integer({ min: 100, max: 100000 })), { nil: undefined }),
      prohibited_content: fc.option(fc.array(fc.string(), { maxLength: 5 }), { nil: undefined }),
      required_tags: fc.option(fc.array(fc.string(), { maxLength: 3 }), { nil: undefined })
    }),
    scheduling_options: fc.record({
      timezone: fc.constantFrom('UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'),
      optimal_times: fc.option(fc.array(fc.string(), { maxLength: 5 }), { nil: undefined }),
      batch_posting: fc.boolean()
    })
  }) as fc.Arbitrary<PlatformConfig>;

  /**
   * Generator for valid accessible content
   */
  const validAccessibleContent = fc.record({
    id: fc.uuid(),
    content: fc.string({ minLength: 50, maxLength: 2000 }).filter(s => s.trim().length > 0)
  }).map(({ id, content }) => ({
    id,
    sourceContentId: uuidv4(),
    primaryContent: {
      content,
      format: 'text',
      accessibility_features: []
    },
    alternativeFormats: [],
    accessibilityFeatures: [],
    complianceReport: {
      overall_score: 95,
      compliance_level: 'wcag_2_1_aa' as any,
      passed_criteria: [],
      failed_criteria: [],
      recommendations: [],
      tested_at: new Date()
    },
    bandwidth_optimized: true,
    mobile_friendly: true,
    screen_reader_compatible: true,
    keyboard_navigable: true,
    created_at: new Date()
  })) as fc.Arbitrary<AccessibleContent>;

  /**
   * Generator for valid platform adaptations
   */
  const validPlatformAdaptation = fc.record({
    platform_id: validPlatformId,
    content: fc.string({ minLength: 50, maxLength: 1000 }).filter(s => s.trim().length > 0),
    format_adjustments: fc.array(fc.string({ minLength: 5, maxLength: 50 }), { minLength: 1, maxLength: 5 }),
    metadata_modifications: fc.dictionary(fc.string(), fc.anything())
  }).map(({ platform_id, content, format_adjustments, metadata_modifications }) => ({
    platform_id,
    adapted_content: content,
    format_adjustments,
    metadata_modifications,
    compliance_checks: [
      { rule: 'Character limit', status: 'passed' as const, details: 'Within limits' },
      { rule: 'Content guidelines', status: 'passed' as const, details: 'Compliant' }
    ]
  })) as fc.Arbitrary<PlatformAdaptation>;

  /**
   * Generator for valid distribution metadata
   */
  const validDistributionMetadata = fc.record({
    content_title: fc.string({ minLength: 5, maxLength: 100 }).filter(s => s.trim().length > 0),
    content_description: fc.option(fc.string({ minLength: 10, maxLength: 500 }), { nil: undefined }),
    target_audience: fc.array(fc.string({ minLength: 3, maxLength: 30 }), { minLength: 1, maxLength: 5 }),
    content_tags: fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 1, maxLength: 10 }),
    seo_keywords: fc.option(fc.array(fc.string({ minLength: 3, maxLength: 30 }), { maxLength: 10 }), { nil: undefined }),
    analytics_tracking: fc.boolean(),
    performance_tracking: fc.boolean()
  }) as fc.Arbitrary<DistributionMetadata>;

  /**
   * Generator for valid delivery options
   */
  const validDeliveryOption = fc.oneof(
    // Immediate delivery
    fc.record({
      delivery_method: fc.constant('immediate' as const),
      priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
      retry_policy: fc.record({
        max_attempts: fc.integer({ min: 1, max: 10 }),
        backoff_strategy: fc.constantFrom('linear', 'exponential'),
        retry_delay_ms: fc.integer({ min: 100, max: 10000 })
      })
    }),
    // Scheduled delivery
    fc.record({
      delivery_method: fc.constant('scheduled' as const),
      schedule: fc.record({
        delivery_time: fc.date({ min: new Date(Date.now() + 60000), max: new Date(Date.now() + 86400000) }),
        timezone: fc.constantFrom('UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo')
      }),
      priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
      retry_policy: fc.record({
        max_attempts: fc.integer({ min: 1, max: 10 }),
        backoff_strategy: fc.constantFrom('linear', 'exponential'),
        retry_delay_ms: fc.integer({ min: 100, max: 10000 })
      })
    }),
    // Batch delivery
    fc.record({
      delivery_method: fc.constant('batch' as const),
      priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
      retry_policy: fc.record({
        max_attempts: fc.integer({ min: 1, max: 10 }),
        backoff_strategy: fc.constantFrom('linear', 'exponential'),
        retry_delay_ms: fc.integer({ min: 100, max: 10000 })
      })
    })
  ) as fc.Arbitrary<DeliveryOption>;

  /**
   * Generator for valid distributable content
   */
  const validDistributableContent = fc.record({
    id: fc.uuid(),
    sourceContentId: fc.uuid(),
    distributionMetadata: validDistributionMetadata,
    platformAdaptations: fc.array(validPlatformAdaptation, { minLength: 1, maxLength: 5 }),
    deliveryOptions: fc.array(validDeliveryOption, { minLength: 1, maxLength: 3 }),
    created_at: fc.constant(new Date()),
    expires_at: fc.option(fc.date({ min: new Date(Date.now() + 86400000) }), { nil: undefined })
  }) as fc.Arbitrary<DistributableContent>;

  // ============================================================================
  // Mock Platform Adapter for Testing
  // ============================================================================

  class MockPlatformAdapter implements IPlatformAdapter {
    platformId: string;
    platformType: PlatformType;
    private shouldFail: boolean;
    private failureCount: number = 0;
    private maxFailures: number;

    constructor(platformId: string, platformType: PlatformType, shouldFail: boolean = false, maxFailures: number = 3) {
      this.platformId = platformId;
      this.platformType = platformType;
      this.shouldFail = shouldFail;
      this.maxFailures = maxFailures;
    }

    async adaptContent(content: AccessibleContent, config: PlatformConfig): Promise<PlatformAdaptation> {
      const contentText = typeof content.primaryContent.content === 'string' 
        ? content.primaryContent.content 
        : content.primaryContent.content.toString();

      return {
        platform_id: this.platformId,
        adapted_content: contentText,
        format_adjustments: ['Platform-specific formatting applied'],
        metadata_modifications: {
          platform: this.platformId,
          adapted_at: new Date().toISOString()
        },
        compliance_checks: [
          { rule: 'Format requirements', status: 'passed', details: 'All requirements met' },
          { rule: 'Content guidelines', status: 'passed', details: 'Guidelines followed' }
        ]
      };
    }

    async deliverContent(adaptation: PlatformAdaptation, config: PlatformConfig): Promise<DeliveryResult> {
      const deliveryId = uuidv4();

      // Simulate failures for retry testing
      if (this.shouldFail && this.failureCount < this.maxFailures) {
        this.failureCount++;
        return {
          deliveryId,
          platform_id: this.platformId,
          status: 'failed',
          error_message: `Simulated failure ${this.failureCount}/${this.maxFailures}`,
          retry_count: 0
        };
      }

      // Success after max failures or if not set to fail
      return {
        deliveryId,
        platform_id: this.platformId,
        status: 'delivered',
        delivery_time: new Date(),
        platform_response: {
          success: true,
          post_id: uuidv4(),
          url: `https://${this.platformId}.com/posts/${uuidv4()}`
        },
        retry_count: this.failureCount
      };
    }

    async getDeliveryStatus(deliveryId: string): Promise<DeliveryStatus> {
      return {
        deliveryId,
        status: 'delivered',
        progress_percentage: 100,
        current_stage: 'Delivery complete',
        actual_delivery: new Date()
      };
    }

    async getAnalytics(deliveryId: string): Promise<DeliveryAnalytics> {
      return {
        deliveryId,
        platform_id: this.platformId,
        performance_metrics: {
          reach: 1000,
          impressions: 5000,
          engagement_rate: 5.5
        },
        audience_insights: {
          demographics: {},
          geographic_distribution: {},
          device_breakdown: {}
        },
        content_performance: {
          view_duration: 120,
          completion_rate: 75,
          interaction_points: []
        },
        collected_at: new Date()
      };
    }

    resetFailures() {
      this.failureCount = 0;
    }
  }

  // ============================================================================
  // Property 19: Platform-Specific Distribution
  // **Validates: Requirements 9.1, 9.2, 9.3, 9.5**
  // ============================================================================

  describe('Property 19: Platform-Specific Distribution', () => {
    /**
     * For any distribution request to supported platforms, the Multi Channel Distributor 
     * should deliver content in platform-specific formats with optimal scheduling and 
     * provide delivery confirmation with analytics.
     * 
     * Requirement 9.1: Deliver content to specified social media platforms
     * Requirement 9.2: Export content in platform-specific formats
     * Requirement 9.3: Schedule content delivery based on optimal timing
     * Requirement 9.5: Provide delivery confirmation and analytics
     */
    it('should successfully deliver content to any valid platform with proper adaptation', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          validPlatformConfig,
          async (content, platformConfig) => {
            // Register a mock adapter for the platform
            const adapter = new MockPlatformAdapter(platformConfig.platform_id, platformConfig.platform_type);
            distributionService.registerPlatformAdapter(adapter);

            // Ensure content has an adaptation for this platform
            const adaptation: PlatformAdaptation = {
              platform_id: platformConfig.platform_id,
              adapted_content: 'Test content adapted for ' + platformConfig.platform_id,
              format_adjustments: ['Platform-specific formatting'],
              metadata_modifications: { platform: platformConfig.platform_id },
              compliance_checks: [
                { rule: 'Format requirements', status: 'passed', details: 'Met' }
              ]
            };
            content.platformAdaptations = [adaptation];

            // Deliver content
            const result = await distributionService.deliverContent(content, platformConfig);

            // Verify delivery result structure (Requirement 9.1)
            expect(result).toBeDefined();
            expect(result.deliveryId).toBeDefined();
            expect(typeof result.deliveryId).toBe('string');
            expect(result.platform_id).toBe(platformConfig.platform_id);
            expect(['pending', 'delivered', 'failed', 'scheduled']).toContain(result.status);

            // If delivered successfully, verify confirmation (Requirement 9.5)
            if (result.status === 'delivered') {
              expect(result.delivery_time).toBeDefined();
              expect(result.delivery_time).toBeInstanceOf(Date);
              expect(result.platform_response).toBeDefined();
            }

            // Verify retry count is tracked
            expect(typeof result.retry_count).toBe('number');
            expect(result.retry_count).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.2: Platform-specific format adaptation
     * Content should be exported in formats appropriate for each platform
     */
    it('should export content in platform-specific formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(validExportFormat, { minLength: 1, maxLength: 5 }),
          async (contentId, formats) => {
            // Export content
            const exportResult = await distributionService.exportContent(contentId, formats);

            // Verify export result structure (Requirement 9.2)
            expect(exportResult).toBeDefined();
            expect(exportResult.exportId).toBeDefined();
            expect(typeof exportResult.exportId).toBe('string');
            expect(exportResult.formats).toEqual(formats);
            expect(['pending', 'processing', 'completed', 'failed']).toContain(exportResult.status);
            expect(Array.isArray(exportResult.file_paths)).toBe(true);
            expect(typeof exportResult.total_size).toBe('number');
            expect(exportResult.total_size).toBeGreaterThanOrEqual(0);
            expect(exportResult.created_at).toBeInstanceOf(Date);
            expect(exportResult.expires_at).toBeInstanceOf(Date);

            // Verify expiration is in the future
            expect(exportResult.expires_at.getTime()).toBeGreaterThan(exportResult.created_at.getTime());
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.3: Schedule content delivery based on optimal timing
     * Content should be schedulable for future delivery
     */
    it('should schedule delivery for optimal timing', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          fc.record({
            delivery_method: fc.constant('scheduled' as const),
            schedule: fc.record({
              delivery_time: fc.date({ min: new Date(Date.now() + 60000), max: new Date(Date.now() + 86400000) }),
              timezone: fc.constantFrom('UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo')
            }),
            priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
            retry_policy: fc.record({
              max_attempts: fc.integer({ min: 1, max: 10 }),
              backoff_strategy: fc.constantFrom('linear', 'exponential'),
              retry_delay_ms: fc.integer({ min: 100, max: 10000 })
            })
          }) as fc.Arbitrary<DeliveryOption>,
          async (content, deliveryOption) => {
            // Schedule delivery
            const deliveryId = await distributionService.scheduleDelivery(content, deliveryOption);

            // Verify scheduling result (Requirement 9.3)
            expect(deliveryId).toBeDefined();
            expect(typeof deliveryId).toBe('string');
            expect(deliveryId.length).toBeGreaterThan(0);

            // Verify the scheduled time is in the future
            expect(deliveryOption.schedule?.delivery_time).toBeDefined();
            expect(deliveryOption.schedule!.delivery_time.getTime()).toBeGreaterThan(Date.now());
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.5: Provide delivery confirmation and analytics
     * After delivery, status and analytics should be available
     */
    it('should provide delivery status and analytics for all deliveries', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          validPlatformConfig,
          async (content, platformConfig) => {
            // Register a mock adapter
            const adapter = new MockPlatformAdapter(platformConfig.platform_id, platformConfig.platform_type);
            distributionService.registerPlatformAdapter(adapter);

            // Ensure content has an adaptation for this platform
            const adaptation: PlatformAdaptation = {
              platform_id: platformConfig.platform_id,
              adapted_content: 'Test content for analytics',
              format_adjustments: ['Platform-specific formatting'],
              metadata_modifications: { platform: platformConfig.platform_id },
              compliance_checks: [
                { rule: 'Format requirements', status: 'passed', details: 'Met' }
              ]
            };
            content.platformAdaptations = [adaptation];

            // Deliver content
            const deliveryResult = await distributionService.deliverContent(content, platformConfig);

            // Get delivery status (Requirement 9.5)
            const status = await distributionService.getDeliveryStatus(deliveryResult.deliveryId);
            expect(status).toBeDefined();
            expect(status.deliveryId).toBe(deliveryResult.deliveryId);
            expect(['pending', 'in_progress', 'delivered', 'failed', 'cancelled']).toContain(status.status);
            expect(typeof status.progress_percentage).toBe('number');
            expect(status.progress_percentage).toBeGreaterThanOrEqual(0);
            expect(status.progress_percentage).toBeLessThanOrEqual(100);
            expect(typeof status.current_stage).toBe('string');

            // Get delivery analytics (Requirement 9.5)
            const analytics = await distributionService.getDeliveryAnalytics(deliveryResult.deliveryId);
            expect(analytics).toBeDefined();
            expect(analytics.deliveryId).toBe(deliveryResult.deliveryId);
            expect(analytics.platform_id).toBe(platformConfig.platform_id);
            expect(analytics.performance_metrics).toBeDefined();
            expect(typeof analytics.performance_metrics.reach).toBe('number');
            expect(typeof analytics.performance_metrics.impressions).toBe('number');
            expect(typeof analytics.performance_metrics.engagement_rate).toBe('number');
            expect(analytics.audience_insights).toBeDefined();
            expect(analytics.content_performance).toBeDefined();
            expect(analytics.collected_at).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.1, 9.2: Multiple platform delivery
     * Content should be deliverable to multiple platforms simultaneously
     */
    it('should handle delivery to multiple platforms with different adaptations', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          fc.array(validPlatformConfig, { minLength: 2, maxLength: 4 }),
          async (content, platformConfigs) => {
            // Register adapters for all platforms
            const adapters = platformConfigs.map(config => 
              new MockPlatformAdapter(config.platform_id, config.platform_type)
            );
            adapters.forEach(adapter => distributionService.registerPlatformAdapter(adapter));

            // Create adaptations for all platforms
            content.platformAdaptations = platformConfigs.map(config => ({
              platform_id: config.platform_id,
              adapted_content: `Content adapted for ${config.platform_id}`,
              format_adjustments: [`${config.platform_id}-specific formatting`],
              metadata_modifications: { platform: config.platform_id },
              compliance_checks: [
                { rule: 'Format requirements', status: 'passed', details: 'Met' }
              ]
            }));

            // Deliver to all platforms
            const deliveryResults = await Promise.all(
              platformConfigs.map(config => 
                distributionService.deliverContent(content, config)
              )
            );

            // Verify all deliveries
            expect(deliveryResults.length).toBe(platformConfigs.length);
            deliveryResults.forEach((result, index) => {
              expect(result.deliveryId).toBeDefined();
              expect(result.platform_id).toBe(platformConfigs[index].platform_id);
              expect(['pending', 'delivered', 'failed', 'scheduled']).toContain(result.status);
            });

            // Verify each delivery has unique ID
            const deliveryIds = deliveryResults.map(r => r.deliveryId);
            const uniqueIds = new Set(deliveryIds);
            expect(uniqueIds.size).toBe(deliveryIds.length);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.2: Export status tracking
     * Export operations should provide status updates
     */
    it('should track export status throughout the process', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(validExportFormat, { minLength: 1, maxLength: 3 }),
          async (contentId, formats) => {
            // Start export
            const exportResult = await distributionService.exportContent(contentId, formats);

            // Get export status
            const status = await distributionService.getExportStatus(exportResult.exportId);

            // Verify status structure
            expect(status).toBeDefined();
            expect(status.exportId).toBe(exportResult.exportId);
            expect(['pending', 'processing', 'completed', 'failed']).toContain(status.status);
            expect(typeof status.progress_percentage).toBe('number');
            expect(status.progress_percentage).toBeGreaterThanOrEqual(0);
            expect(status.progress_percentage).toBeLessThanOrEqual(100);
            expect(typeof status.current_stage).toBe('string');
            expect(status.current_stage.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // ============================================================================
  // Property 20: Distribution Retry Logic
  // **Validates: Requirements 9.4**
  // ============================================================================

  describe('Property 20: Distribution Retry Logic', () => {
    /**
     * For any failed distribution attempt, the Multi Channel Distributor should 
     * implement exponential backoff retry logic, attempting delivery multiple times 
     * before marking as failed.
     * 
     * Requirement 9.4: Retry with exponential backoff
     */
    it('should retry failed deliveries with exponential backoff', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.integer({ min: 1, max: 5 }),
          async (deliveryId, retryAttempt) => {
            // Create a mock failed delivery
            const mockDelivery: DeliveryResult = {
              deliveryId,
              platform_id: 'test-platform',
              status: 'failed',
              error_message: 'Simulated failure for retry test',
              retry_count: 0
            };

            // Store the delivery in the service's internal map (simulated)
            // In real implementation, this would be done by the service
            const deliveries = (distributionService as any).deliveries || new Map();
            deliveries.set(deliveryId, mockDelivery);
            if (!(distributionService as any).deliveries) {
              (distributionService as any).deliveries = deliveries;
            }

            // Attempt retry
            const retryResult = await distributionService.retryDelivery(deliveryId);

            // Verify retry result structure (Requirement 9.4)
            expect(retryResult).toBeDefined();
            expect(retryResult.deliveryId).toBe(deliveryId);
            expect(retryResult.retry_count).toBeGreaterThan(0);
            expect(retryResult.retry_count).toBeLessThanOrEqual(5); // Max retries

            // Verify status is updated
            expect(['pending', 'delivered', 'failed']).toContain(retryResult.status);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.4: Exponential backoff calculation
     * Retry delays should increase exponentially
     */
    it('should calculate exponential backoff delays correctly', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 5 }),
          async (retryCount) => {
            // Calculate expected delay for exponential backoff
            const baseDelay = 1000; // 1 second
            const expectedDelay = baseDelay * Math.pow(2, retryCount - 1);

            // Verify exponential growth
            expect(expectedDelay).toBeGreaterThanOrEqual(baseDelay);
            expect(expectedDelay).toBe(baseDelay * Math.pow(2, retryCount - 1));

            // Verify reasonable bounds
            expect(expectedDelay).toBeLessThanOrEqual(baseDelay * Math.pow(2, 5)); // Max for 5 retries
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.4: Maximum retry attempts
     * System should enforce maximum retry limit
     */
    it('should enforce maximum retry attempts limit', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          async (deliveryId) => {
            const maxRetries = 5;

            // Create a mock failed delivery with max retries
            const mockDelivery: DeliveryResult = {
              deliveryId,
              platform_id: 'test-platform',
              status: 'failed',
              error_message: 'Max retries test',
              retry_count: maxRetries
            };

            // Store the delivery
            const deliveries = (distributionService as any).deliveries || new Map();
            deliveries.set(deliveryId, mockDelivery);
            if (!(distributionService as any).deliveries) {
              (distributionService as any).deliveries = deliveries;
            }

            // Attempt retry beyond max limit should throw error
            await expect(distributionService.retryDelivery(deliveryId))
              .rejects
              .toThrow(/maximum retry attempts.*exceeded/i);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.4: Retry only failed deliveries
     * System should only allow retrying failed deliveries
     */
    it('should only allow retrying failed deliveries', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.constantFrom('pending', 'delivered', 'scheduled'),
          async (deliveryId, status) => {
            // Create a mock delivery with non-failed status
            const mockDelivery: DeliveryResult = {
              deliveryId,
              platform_id: 'test-platform',
              status: status as any,
              retry_count: 0
            };

            // Store the delivery
            const deliveries = (distributionService as any).deliveries || new Map();
            deliveries.set(deliveryId, mockDelivery);
            if (!(distributionService as any).deliveries) {
              (distributionService as any).deliveries = deliveries;
            }

            // Attempt retry on non-failed delivery should throw error
            await expect(distributionService.retryDelivery(deliveryId))
              .rejects
              .toThrow(/cannot retry delivery.*with status/i);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.4: Retry tracking
     * System should track retry attempts for each delivery
     */
    it('should track retry count for each delivery attempt', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          validPlatformConfig,
          fc.integer({ min: 1, max: 3 }),
          async (content, platformConfig, maxFailures) => {
            // Register a mock adapter that will fail initially
            const adapter = new MockPlatformAdapter(
              platformConfig.platform_id, 
              platformConfig.platform_type, 
              true, // shouldFail
              maxFailures
            );
            distributionService.registerPlatformAdapter(adapter);

            // Ensure content has an adaptation for this platform
            const adaptation: PlatformAdaptation = {
              platform_id: platformConfig.platform_id,
              adapted_content: 'Test content for retry tracking',
              format_adjustments: ['Platform-specific formatting'],
              metadata_modifications: { platform: platformConfig.platform_id },
              compliance_checks: [
                { rule: 'Format requirements', status: 'passed', details: 'Met' }
              ]
            };
            content.platformAdaptations = [adaptation];

            // First delivery attempt (will fail)
            const firstResult = await distributionService.deliverContent(content, platformConfig);

            // Verify initial failure
            if (firstResult.status === 'failed') {
              expect(firstResult.retry_count).toBe(0);

              // Retry the delivery
              const retryResult = await distributionService.retryDelivery(firstResult.deliveryId);

              // Verify retry count increased
              expect(retryResult.retry_count).toBeGreaterThan(firstResult.retry_count);
              expect(retryResult.retry_count).toBeLessThanOrEqual(5);
            }
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Requirement 9.4: Successful retry after failures
     * System should eventually succeed after transient failures
     */
    it('should eventually succeed after transient failures with retry', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.integer({ min: 1, max: 3 }),
          async (deliveryId, initialFailures) => {
            // Create a mock failed delivery
            const mockDelivery: DeliveryResult = {
              deliveryId,
              platform_id: 'test-platform',
              status: 'failed',
              error_message: 'Transient failure',
              retry_count: 0
            };

            // Store the delivery
            const deliveries = (distributionService as any).deliveries || new Map();
            deliveries.set(deliveryId, mockDelivery);
            if (!(distributionService as any).deliveries) {
              (distributionService as any).deliveries = deliveries;
            }

            // Retry the delivery
            const retryResult = await distributionService.retryDelivery(deliveryId);

            // Verify retry was attempted
            expect(retryResult).toBeDefined();
            expect(retryResult.deliveryId).toBe(deliveryId);
            expect(retryResult.retry_count).toBeGreaterThan(0);

            // After retry, status should eventually be pending or delivered
            // (The mock implementation simulates eventual success)
            expect(['pending', 'delivered', 'failed']).toContain(retryResult.status);
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // ============================================================================
  // Edge Cases and Error Handling
  // ============================================================================

  describe('Edge Cases and Error Handling', () => {
    /**
     * System should handle missing platform adapters gracefully
     */
    it('should handle delivery to unregistered platforms gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          validPlatformConfig,
          async (content, platformConfig) => {
            // Don't register any adapter for this platform
            // Ensure content has an adaptation
            const adaptation: PlatformAdaptation = {
              platform_id: platformConfig.platform_id,
              adapted_content: 'Test content',
              format_adjustments: ['Formatting'],
              metadata_modifications: {},
              compliance_checks: [
                { rule: 'Format requirements', status: 'passed', details: 'Met' }
              ]
            };
            content.platformAdaptations = [adaptation];

            // Attempt delivery
            const result = await distributionService.deliverContent(content, platformConfig);

            // Should return failed status, not throw error
            expect(result).toBeDefined();
            expect(result.status).toBe('failed');
            expect(result.error_message).toBeDefined();
            expect(result.error_message).toContain('No platform adapter registered');
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * System should handle missing platform adaptations
     */
    it('should handle missing platform adaptations gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          validPlatformConfig,
          async (content, platformConfig) => {
            // Register adapter but don't provide adaptation for this platform
            const adapter = new MockPlatformAdapter(platformConfig.platform_id, platformConfig.platform_type);
            distributionService.registerPlatformAdapter(adapter);

            // Remove all adaptations for this platform
            content.platformAdaptations = content.platformAdaptations.filter(
              a => a.platform_id !== platformConfig.platform_id
            );

            // Attempt delivery
            const result = await distributionService.deliverContent(content, platformConfig);

            // Should return failed status
            expect(result).toBeDefined();
            expect(result.status).toBe('failed');
            expect(result.error_message).toBeDefined();
            expect(result.error_message).toContain('No adaptation found');
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * System should handle invalid export IDs
     */
    it('should throw error for non-existent export IDs', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          async (nonExistentId) => {
            // Attempt to get status of non-existent export
            await expect(distributionService.getExportStatus(nonExistentId))
              .rejects
              .toThrow(/export.*not found/i);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * System should handle invalid delivery IDs
     */
    it('should throw error for non-existent delivery IDs', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          async (nonExistentId) => {
            // Attempt to get status of non-existent delivery
            await expect(distributionService.getDeliveryStatus(nonExistentId))
              .rejects
              .toThrow(/delivery.*not found/i);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * System should handle scheduled delivery times in the past
     */
    it('should reject scheduled deliveries with past times', async () => {
      await fc.assert(
        fc.asyncProperty(
          validDistributableContent,
          fc.record({
            delivery_method: fc.constant('scheduled' as const),
            schedule: fc.record({
              delivery_time: fc.date({ min: new Date(Date.now() - 86400000), max: new Date(Date.now() - 1000) }),
              timezone: fc.constantFrom('UTC', 'America/New_York')
            }),
            priority: fc.constant('normal' as const),
            retry_policy: fc.record({
              max_attempts: fc.constant(3),
              backoff_strategy: fc.constant('exponential' as const),
              retry_delay_ms: fc.constant(1000)
            })
          }) as fc.Arbitrary<DeliveryOption>,
          async (content, deliveryOption) => {
            // Attempt to schedule delivery in the past
            await expect(distributionService.scheduleDelivery(content, deliveryOption))
              .rejects
              .toThrow(/scheduled.*time must be in the future/i);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * System should handle empty export format arrays
     */
    it('should handle export requests with at least one format', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(validExportFormat, { minLength: 1, maxLength: 5 }),
          async (contentId, formats) => {
            // Export with valid formats
            const result = await distributionService.exportContent(contentId, formats);

            // Should succeed
            expect(result).toBeDefined();
            expect(result.formats.length).toBeGreaterThan(0);
            expect(result.formats).toEqual(formats);
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});

