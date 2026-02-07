/**
 * Unit tests for Distribution Service
 * Tests core functionality of multi-channel distribution
 */

import { DistributionService } from '@/services/distribution.service';
import {
  TwitterAdapter,
  LinkedInAdapter,
  FacebookAdapter
} from '@/services/platform-adapters';
import {
  PlatformType,
  ExportFormat,
  DeliveryOption,
  DistributableContent,
  PlatformConfig
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';

describe('Distribution Service', () => {
  let distributionService: DistributionService;

  beforeEach(() => {
    distributionService = new DistributionService();
    // Register platform adapters
    distributionService.registerPlatformAdapter(new TwitterAdapter());
    distributionService.registerPlatformAdapter(new LinkedInAdapter());
    distributionService.registerPlatformAdapter(new FacebookAdapter());
  });

  describe('Export Content', () => {
    it('should export content in multiple formats', async () => {
      const contentId = 'test-content-123';
      const formats: ExportFormat[] = [
        { format: 'pdf', quality: 'high', metadata_included: true },
        { format: 'html', quality: 'high', metadata_included: true }
      ];

      const result = await distributionService.exportContent(contentId, formats);

      expect(result).toBeDefined();
      expect(result.exportId).toBeDefined();
      expect(result.status).toBe('processing');
      expect(result.formats).toEqual(formats);
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.expires_at).toBeInstanceOf(Date);
    });

    it('should handle single format export', async () => {
      const contentId = 'test-content-456';
      const formats: ExportFormat[] = [
        { format: 'json', quality: 'lossless', metadata_included: true }
      ];

      const result = await distributionService.exportContent(contentId, formats);

      expect(result.formats).toHaveLength(1);
      expect(result.formats[0].format).toBe('json');
    });

    it('should set appropriate expiration date', async () => {
      const contentId = 'test-content-789';
      const formats: ExportFormat[] = [
        { format: 'pdf', quality: 'medium', metadata_included: false }
      ];

      const result = await distributionService.exportContent(contentId, formats);

      const daysDiff = Math.floor(
        (result.expires_at.getTime() - result.created_at.getTime()) / (1000 * 60 * 60 * 24)
      );
      expect(daysDiff).toBe(7); // 7 days expiration
    });
  });

  describe('Export Status', () => {
    it('should get export status', async () => {
      const contentId = 'test-content-status';
      const formats: ExportFormat[] = [
        { format: 'pdf', quality: 'high', metadata_included: true }
      ];

      const exportResult = await distributionService.exportContent(contentId, formats);
      const status = await distributionService.getExportStatus(exportResult.exportId);

      expect(status).toBeDefined();
      expect(status.exportId).toBe(exportResult.exportId);
      expect(status.status).toBeDefined();
      expect(status.progress_percentage).toBeGreaterThanOrEqual(0);
      expect(status.progress_percentage).toBeLessThanOrEqual(100);
    });

    it('should throw error for non-existent export', async () => {
      await expect(
        distributionService.getExportStatus('non-existent-id')
      ).rejects.toThrow('Export non-existent-id not found');
    });
  });

  describe('Download Export', () => {
    it('should download completed export', async () => {
      const contentId = 'test-content-download';
      const formats: ExportFormat[] = [
        { format: 'pdf', quality: 'high', metadata_included: true },
        { format: 'docx', quality: 'high', metadata_included: true }
      ];

      const exportResult = await distributionService.exportContent(contentId, formats);

      // Wait for export to complete
      await new Promise(resolve => setTimeout(resolve, 1500));

      const exportPackage = await distributionService.downloadExport(exportResult.exportId);

      expect(exportPackage).toBeDefined();
      expect(exportPackage.package_id).toBe(exportResult.exportId);
      expect(exportPackage.files).toHaveLength(2);
      expect(exportPackage.manifest.total_files).toBe(2);
      expect(exportPackage.manifest.formats_included).toContain('pdf');
      expect(exportPackage.manifest.formats_included).toContain('docx');
    });

    it('should throw error for non-existent export', async () => {
      await expect(
        distributionService.downloadExport('non-existent-id')
      ).rejects.toThrow('Export non-existent-id not found');
    });
  });

  describe('Schedule Export', () => {
    it('should schedule export for future time', async () => {
      const contentId = 'test-content-schedule';
      const futureTime = new Date(Date.now() + 5000); // 5 seconds from now

      const scheduleId = await distributionService.scheduleExport(contentId, {
        deliveryTime: futureTime,
        timezone: 'UTC'
      });

      expect(scheduleId).toBeDefined();
      expect(typeof scheduleId).toBe('string');
    });

    it('should throw error for past time', async () => {
      const contentId = 'test-content-past';
      const pastTime = new Date(Date.now() - 5000); // 5 seconds ago

      await expect(
        distributionService.scheduleExport(contentId, {
          deliveryTime: pastTime,
          timezone: 'UTC'
        })
      ).rejects.toThrow('Scheduled time must be in the future');
    });
  });

  describe('Content Delivery', () => {
    it('should deliver content to platform', async () => {
      const content: DistributableContent = {
        id: 'dist-123',
        sourceContentId: 'acc-123',
        distributionMetadata: {
          content_title: 'Test Content',
          target_audience: ['general'],
          content_tags: ['test'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [
          {
            platform_id: 'twitter',
            adapted_content: 'Test tweet content',
            format_adjustments: ['Single tweet format'],
            metadata_modifications: {},
            compliance_checks: [
              { rule: 'Character limit', status: 'passed' }
            ]
          }
        ],
        deliveryOptions: [],
        created_at: new Date()
      };

      const platform: PlatformConfig = {
        platform_id: 'twitter',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text'],
          max_file_size: 280
        },
        content_guidelines: {
          character_limits: { tweet: 280 }
        },
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };

      const result = await distributionService.deliverContent(content, platform);

      expect(result).toBeDefined();
      expect(result.deliveryId).toBeDefined();
      expect(result.platform_id).toBe('twitter');
      expect(result.status).toBeDefined();
    });

    it('should handle delivery to unregistered platform', async () => {
      const content: DistributableContent = {
        id: 'dist-456',
        sourceContentId: 'acc-456',
        distributionMetadata: {
          content_title: 'Test Content',
          target_audience: ['general'],
          content_tags: ['test'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [
          {
            platform_id: 'unknown-platform',
            adapted_content: 'Test content',
            format_adjustments: [],
            metadata_modifications: {},
            compliance_checks: []
          }
        ],
        deliveryOptions: [],
        created_at: new Date()
      };

      const platform: PlatformConfig = {
        platform_id: 'unknown-platform',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text']
        },
        content_guidelines: {},
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };

      const result = await distributionService.deliverContent(content, platform);

      expect(result.status).toBe('failed');
      expect(result.error_message).toContain('No platform adapter registered');
    });
  });

  describe('Schedule Delivery', () => {
    it('should schedule delivery for future time', async () => {
      const content: DistributableContent = {
        id: 'dist-schedule-123',
        sourceContentId: 'acc-schedule-123',
        distributionMetadata: {
          content_title: 'Scheduled Content',
          target_audience: ['general'],
          content_tags: ['scheduled'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [],
        deliveryOptions: [],
        created_at: new Date()
      };

      const schedule: DeliveryOption = {
        delivery_method: 'scheduled',
        schedule: {
          delivery_time: new Date(Date.now() + 5000),
          timezone: 'UTC'
        },
        priority: 'normal',
        retry_policy: {
          max_attempts: 3,
          backoff_strategy: 'exponential',
          retry_delay_ms: 1000
        }
      };

      const deliveryId = await distributionService.scheduleDelivery(content, schedule);

      expect(deliveryId).toBeDefined();
      expect(typeof deliveryId).toBe('string');
    });

    it('should handle immediate delivery', async () => {
      const content: DistributableContent = {
        id: 'dist-immediate-123',
        sourceContentId: 'acc-immediate-123',
        distributionMetadata: {
          content_title: 'Immediate Content',
          target_audience: ['general'],
          content_tags: ['immediate'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [],
        deliveryOptions: [],
        created_at: new Date()
      };

      const schedule: DeliveryOption = {
        delivery_method: 'immediate',
        priority: 'high',
        retry_policy: {
          max_attempts: 3,
          backoff_strategy: 'exponential',
          retry_delay_ms: 1000
        }
      };

      const deliveryId = await distributionService.scheduleDelivery(content, schedule);

      expect(deliveryId).toBeDefined();
    });
  });

  describe('Delivery Status', () => {
    it('should get delivery status', async () => {
      const content: DistributableContent = {
        id: 'dist-status-123',
        sourceContentId: 'acc-status-123',
        distributionMetadata: {
          content_title: 'Status Test Content',
          target_audience: ['general'],
          content_tags: ['status'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [
          {
            platform_id: 'twitter',
            adapted_content: 'Status test tweet',
            format_adjustments: [],
            metadata_modifications: {},
            compliance_checks: [
              { rule: 'Character limit', status: 'passed' }
            ]
          }
        ],
        deliveryOptions: [],
        created_at: new Date()
      };

      const platform: PlatformConfig = {
        platform_id: 'twitter',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text']
        },
        content_guidelines: {},
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };

      const deliveryResult = await distributionService.deliverContent(content, platform);
      const status = await distributionService.getDeliveryStatus(deliveryResult.deliveryId);

      expect(status).toBeDefined();
      expect(status.deliveryId).toBe(deliveryResult.deliveryId);
      expect(status.status).toBeDefined();
      expect(status.progress_percentage).toBeGreaterThanOrEqual(0);
      expect(status.progress_percentage).toBeLessThanOrEqual(100);
    });
  });

  describe('Delivery Analytics', () => {
    it('should get delivery analytics', async () => {
      const content: DistributableContent = {
        id: 'dist-analytics-123',
        sourceContentId: 'acc-analytics-123',
        distributionMetadata: {
          content_title: 'Analytics Test Content',
          target_audience: ['general'],
          content_tags: ['analytics'],
          analytics_tracking: true,
          performance_tracking: true
        },
        platformAdaptations: [
          {
            platform_id: 'linkedin',
            adapted_content: 'Analytics test post',
            format_adjustments: [],
            metadata_modifications: {},
            compliance_checks: [
              { rule: 'Character limit', status: 'passed' }
            ]
          }
        ],
        deliveryOptions: [],
        created_at: new Date()
      };

      const platform: PlatformConfig = {
        platform_id: 'linkedin',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text']
        },
        content_guidelines: {},
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };

      const deliveryResult = await distributionService.deliverContent(content, platform);
      const analytics = await distributionService.getDeliveryAnalytics(deliveryResult.deliveryId);

      expect(analytics).toBeDefined();
      expect(analytics.deliveryId).toBe(deliveryResult.deliveryId);
      expect(analytics.platform_id).toBe('linkedin');
      expect(analytics.performance_metrics).toBeDefined();
      expect(analytics.audience_insights).toBeDefined();
      expect(analytics.content_performance).toBeDefined();
      expect(analytics.collected_at).toBeInstanceOf(Date);
    });
  });
});
