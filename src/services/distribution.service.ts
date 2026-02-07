/**
 * Multi-Channel Distribution Service
 * Handles content distribution across multiple platforms with platform-specific adaptations,
 * optimal scheduling, and delivery confirmation.
 * 
 * Requirements: 9.1, 9.2, 9.3, 9.5
 */

import {
  DistributableContent,
  ExportResult,
  ExportStatus,
  ExportPackage,
  DeliveryResult,
  DeliveryStatus,
  DeliveryAnalytics,
  PlatformConfig,
  ExportFormat,
  DeliveryOption,
  PlatformAdaptation,
  DistributionMetadata,
  PlatformType
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';
import { IDistributionService } from './interfaces';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '@/utils/logger';

// Platform adapter interface
export interface IPlatformAdapter {
  platformId: string;
  platformType: PlatformType;
  adaptContent(content: AccessibleContent, config: PlatformConfig): Promise<PlatformAdaptation>;
  deliverContent(adaptation: PlatformAdaptation, config: PlatformConfig): Promise<DeliveryResult>;
  getDeliveryStatus(deliveryId: string): Promise<DeliveryStatus>;
  getAnalytics(deliveryId: string): Promise<DeliveryAnalytics>;
}

// In-memory storage for demo purposes
const exportResults = new Map<string, ExportResult>();
const deliveries = new Map<string, DeliveryResult>();
const distributionContent = new Map<string, DistributableContent>();

// Export for testing purposes
export { deliveries as __deliveries_for_testing__ };

export class DistributionService implements IDistributionService {
  private platformAdapters: Map<string, IPlatformAdapter> = new Map();
  private scheduledDeliveries: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    logger.info('Distribution Service initialized');
  }

  /**
   * Register a platform adapter for a specific platform
   */
  registerPlatformAdapter(adapter: IPlatformAdapter): void {
    this.platformAdapters.set(adapter.platformId, adapter);
    logger.info(`Platform adapter registered: ${adapter.platformId} (${adapter.platformType})`);
  }

  /**
   * Export content in multiple formats
   * Requirement 9.2: Platform-specific format adaptation
   */
  async exportContent(contentId: string, formats: ExportFormat[]): Promise<ExportResult> {
    logger.info(`Exporting content ${contentId} in ${formats.length} formats`);

    const exportId = uuidv4();
    const exportResult: ExportResult = {
      exportId,
      status: 'processing',
      formats,
      file_paths: [],
      total_size: 0,
      created_at: new Date(),
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    };

    exportResults.set(exportId, exportResult);

    // Simulate async export processing
    setTimeout(async () => {
      try {
        const filePaths: string[] = [];
        let totalSize = 0;

        for (const format of formats) {
          const filePath = `/exports/${exportId}/${contentId}.${format.format}`;
          filePaths.push(filePath);
          // Simulate file size based on quality
          const sizeMultiplier = format.quality === 'lossless' ? 10 : 
                                 format.quality === 'high' ? 5 : 
                                 format.quality === 'medium' ? 2 : 1;
          totalSize += 1024 * 1024 * sizeMultiplier; // Base 1MB per format
        }

        exportResult.status = 'completed';
        exportResult.file_paths = filePaths;
        exportResult.total_size = totalSize;
        exportResult.completed_at = new Date();
        exportResult.download_url = `/api/distribution/exports/${exportId}/download`;

        exportResults.set(exportId, exportResult);
        logger.info(`Export ${exportId} completed successfully`);
      } catch (error) {
        exportResult.status = 'failed';
        exportResults.set(exportId, exportResult);
        logger.error(`Export ${exportId} failed:`, error);
      }
    }, 1000);

    return exportResult;
  }

  /**
   * Get export status
   */
  async getExportStatus(exportId: string): Promise<ExportStatus> {
    const exportResult = exportResults.get(exportId);
    
    if (!exportResult) {
      throw new Error(`Export ${exportId} not found`);
    }

    const progressPercentage = exportResult.status === 'completed' ? 100 :
                               exportResult.status === 'processing' ? 50 :
                               exportResult.status === 'failed' ? 0 : 0;

    return {
      exportId,
      status: exportResult.status,
      progress_percentage: progressPercentage,
      current_stage: exportResult.status === 'processing' ? 'Generating export files' : 
                     exportResult.status === 'completed' ? 'Export complete' : 'Export pending',
      estimated_completion: exportResult.status === 'processing' ? 
        new Date(Date.now() + 5000) : undefined,
      error_message: exportResult.status === 'failed' ? 'Export processing failed' : undefined
    };
  }

  /**
   * Download export package
   */
  async downloadExport(exportId: string): Promise<ExportPackage> {
    const exportResult = exportResults.get(exportId);
    
    if (!exportResult) {
      throw new Error(`Export ${exportId} not found`);
    }

    if (exportResult.status !== 'completed') {
      throw new Error(`Export ${exportId} is not ready for download (status: ${exportResult.status})`);
    }

    // Create export package
    const files = exportResult.formats.map((format, index) => ({
      filename: `content_${index + 1}.${format.format}`,
      format: format.format,
      size: Math.floor(exportResult.total_size / exportResult.formats.length),
      checksum: `sha256-${uuidv4()}`,
      content: Buffer.from(`Exported content in ${format.format} format`)
    }));

    return {
      package_id: exportId,
      files,
      manifest: {
        created_at: exportResult.created_at,
        total_files: files.length,
        total_size: exportResult.total_size,
        formats_included: exportResult.formats.map(f => f.format)
      }
    };
  }

  /**
   * Schedule export for later
   */
  async scheduleExport(
    contentId: string, 
    schedule: { deliveryTime: Date; timezone: string }
  ): Promise<string> {
    const scheduleId = uuidv4();
    const delay = schedule.deliveryTime.getTime() - Date.now();

    if (delay < 0) {
      throw new Error('Scheduled time must be in the future');
    }

    logger.info(`Scheduling export for content ${contentId} at ${schedule.deliveryTime}`);

    const timeout = setTimeout(async () => {
      logger.info(`Executing scheduled export ${scheduleId}`);
      // Default export formats
      const formats: ExportFormat[] = [
        { format: 'pdf', quality: 'high', metadata_included: true },
        { format: 'html', quality: 'high', metadata_included: true }
      ];
      await this.exportContent(contentId, formats);
      this.scheduledDeliveries.delete(scheduleId);
    }, delay);

    this.scheduledDeliveries.set(scheduleId, timeout);

    return scheduleId;
  }

  /**
   * Deliver content to a specific platform
   * Requirements 9.1, 9.2, 9.3: Platform integration, format adaptation, optimal scheduling
   */
  async deliverContent(
    content: DistributableContent, 
    platform: PlatformConfig
  ): Promise<DeliveryResult> {
    logger.info(`Delivering content ${content.id} to platform ${platform.platform_id}`);

    const adapter = this.platformAdapters.get(platform.platform_id);
    
    if (!adapter) {
      // If no adapter registered, create a default delivery result
      return this.createDefaultDeliveryResult(content.id, platform.platform_id, 'failed', 
        'No platform adapter registered for this platform');
    }

    try {
      // Find platform-specific adaptation
      const adaptation = content.platformAdaptations.find(
        a => a.platform_id === platform.platform_id
      );

      if (!adaptation) {
        throw new Error(`No adaptation found for platform ${platform.platform_id}`);
      }

      // Deliver using platform adapter
      const result = await adapter.deliverContent(adaptation, platform);
      deliveries.set(result.deliveryId, result);
      
      logger.info(`Content delivered successfully to ${platform.platform_id}: ${result.deliveryId}`);
      return result;
    } catch (error) {
      logger.error(`Delivery to ${platform.platform_id} failed:`, error);
      return this.createDefaultDeliveryResult(
        content.id, 
        platform.platform_id, 
        'failed',
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  /**
   * Schedule delivery for optimal timing
   * Requirement 9.3: Optimal scheduling
   */
  async scheduleDelivery(
    content: DistributableContent, 
    schedule: DeliveryOption
  ): Promise<string> {
    const deliveryId = uuidv4();

    if (schedule.delivery_method === 'immediate') {
      // Deliver immediately to all platforms
      logger.info(`Immediate delivery requested for content ${content.id}`);
      // This would trigger actual delivery, but for now we just create a scheduled entry
      return deliveryId;
    }

    if (!schedule.schedule?.delivery_time) {
      throw new Error('Scheduled delivery requires a delivery_time');
    }

    const delay = schedule.schedule.delivery_time.getTime() - Date.now();

    if (delay < 0) {
      throw new Error('Scheduled delivery time must be in the future');
    }

    logger.info(`Scheduling delivery ${deliveryId} for ${schedule.schedule.delivery_time}`);

    const timeout = setTimeout(async () => {
      logger.info(`Executing scheduled delivery ${deliveryId}`);
      // Store the content for later delivery
      distributionContent.set(content.id, content);
      this.scheduledDeliveries.delete(deliveryId);
    }, delay);

    this.scheduledDeliveries.set(deliveryId, timeout);

    return deliveryId;
  }

  /**
   * Get delivery status
   * Requirement 9.5: Delivery confirmation
   */
  async getDeliveryStatus(deliveryId: string): Promise<DeliveryStatus> {
    const delivery = deliveries.get(deliveryId);
    
    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    const progressPercentage = delivery.status === 'delivered' ? 100 :
                               delivery.status === 'pending' ? 25 :
                               delivery.status === 'scheduled' ? 10 :
                               delivery.status === 'failed' ? 0 : 50;

    return {
      deliveryId,
      status: delivery.status === 'delivered' ? 'delivered' :
              delivery.status === 'pending' ? 'pending' :
              delivery.status === 'scheduled' ? 'pending' :
              delivery.status === 'failed' ? 'failed' : 'in_progress',
      progress_percentage: progressPercentage,
      current_stage: delivery.status === 'delivered' ? 'Delivery complete' :
                     delivery.status === 'pending' ? 'Awaiting delivery' :
                     delivery.status === 'scheduled' ? 'Scheduled for delivery' :
                     delivery.status === 'failed' ? 'Delivery failed' : 'Delivering',
      estimated_delivery: delivery.status === 'pending' ? 
        new Date(Date.now() + 60000) : undefined,
      actual_delivery: delivery.delivery_time,
      error_details: delivery.error_message
    };
  }

  /**
   * Get delivery analytics
   * Requirement 9.5: Delivery confirmation and analytics
   */
  async getDeliveryAnalytics(deliveryId: string): Promise<DeliveryAnalytics> {
    const delivery = deliveries.get(deliveryId);
    
    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    const adapter = this.platformAdapters.get(delivery.platform_id);
    
    if (adapter) {
      try {
        return await adapter.getAnalytics(deliveryId);
      } catch (error) {
        logger.error(`Failed to get analytics from adapter:`, error);
      }
    }

    // Return default analytics if no adapter or adapter fails
    return this.createDefaultAnalytics(deliveryId, delivery.platform_id);
  }

  /**
   * Create default delivery result
   */
  private createDefaultDeliveryResult(
    contentId: string,
    platformId: string,
    status: 'pending' | 'delivered' | 'failed' | 'scheduled',
    errorMessage?: string
  ): DeliveryResult {
    const deliveryId = uuidv4();
    const result: DeliveryResult = {
      deliveryId,
      platform_id: platformId,
      status,
      delivery_time: status === 'delivered' ? new Date() : undefined,
      error_message: errorMessage,
      retry_count: 0
    };
    deliveries.set(deliveryId, result);
    return result;
  }

  /**
   * Create default analytics
   */
  private createDefaultAnalytics(deliveryId: string, platformId: string): DeliveryAnalytics {
    return {
      deliveryId,
      platform_id: platformId,
      performance_metrics: {
        reach: 0,
        impressions: 0,
        engagement_rate: 0,
        click_through_rate: 0,
        conversion_rate: 0
      },
      audience_insights: {
        demographics: {},
        geographic_distribution: {},
        device_breakdown: {}
      },
      content_performance: {
        view_duration: 0,
        completion_rate: 0,
        interaction_points: []
      },
      collected_at: new Date()
    };
  }

  /**
   * Retry failed delivery with exponential backoff
   * Requirement 9.4: Retry with exponential backoff
   */
  async retryDelivery(deliveryId: string): Promise<DeliveryResult> {
    const delivery = deliveries.get(deliveryId);
    
    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    if (delivery.status !== 'failed') {
      throw new Error(`Cannot retry delivery ${deliveryId} with status ${delivery.status}`);
    }

    const retryCount = delivery.retry_count + 1;
    const maxRetries = 5;

    if (retryCount > maxRetries) {
      throw new Error(`Maximum retry attempts (${maxRetries}) exceeded for delivery ${deliveryId}`);
    }

    // Calculate exponential backoff delay
    const baseDelay = 1000; // 1 second
    const delay = baseDelay * Math.pow(2, retryCount - 1);

    logger.info(`Retrying delivery ${deliveryId} (attempt ${retryCount}/${maxRetries}) after ${delay}ms`);

    // Update retry count and metadata
    delivery.retry_count = retryCount;
    delivery.status = 'pending';
    delivery.retry_metadata = {
      last_retry_at: new Date(),
      retry_delay_ms: delay,
      next_retry_at: new Date(Date.now() + delay)
    };
    deliveries.set(deliveryId, delivery);

    // Schedule retry
    setTimeout(async () => {
      try {
        // Simulate retry logic
        delivery.status = 'delivered';
        delivery.delivery_time = new Date();
        deliveries.set(deliveryId, delivery);
        logger.info(`Delivery ${deliveryId} succeeded on retry ${retryCount}`);
      } catch (error) {
        delivery.status = 'failed';
        deliveries.set(deliveryId, delivery);
        logger.error(`Delivery ${deliveryId} failed on retry ${retryCount}:`, error);
      }
    }, delay);

    return delivery;
  }

  /**
   * Automatically retry failed delivery with exponential backoff
   * Requirement 9.4: Automatic retry with exponential backoff
   */
  private async autoRetryDelivery(
    content: DistributableContent,
    platform: PlatformConfig,
    initialDeliveryId: string,
    retryCount: number = 0
  ): Promise<DeliveryResult> {
    const maxRetries = 5;
    const baseDelay = 1000; // 1 second

    if (retryCount >= maxRetries) {
      logger.error(`Maximum retry attempts (${maxRetries}) reached for delivery ${initialDeliveryId}`);
      return {
        deliveryId: initialDeliveryId,
        platform_id: platform.platform_id,
        status: 'failed',
        error_message: `Maximum retry attempts (${maxRetries}) exceeded`,
        retry_count: retryCount
      };
    }

    // Calculate exponential backoff delay
    const delay = baseDelay * Math.pow(2, retryCount);

    logger.info(`Auto-retry scheduled for delivery ${initialDeliveryId} (attempt ${retryCount + 1}/${maxRetries}) after ${delay}ms`);

    // Wait for backoff delay
    await new Promise(resolve => setTimeout(resolve, delay));

    try {
      const adapter = this.platformAdapters.get(platform.platform_id);
      
      if (!adapter) {
        throw new Error('No platform adapter registered');
      }

      const adaptation = content.platformAdaptations.find(
        a => a.platform_id === platform.platform_id
      );

      if (!adaptation) {
        throw new Error('No adaptation found');
      }

      // Attempt delivery
      const result = await adapter.deliverContent(adaptation, platform);
      result.retry_count = retryCount + 1;

      if (result.status === 'failed') {
        // Retry again
        return this.autoRetryDelivery(content, platform, initialDeliveryId, retryCount + 1);
      }

      deliveries.set(result.deliveryId, result);
      logger.info(`Auto-retry succeeded for delivery ${initialDeliveryId} on attempt ${retryCount + 1}`);
      return result;
    } catch (error) {
      logger.error(`Auto-retry attempt ${retryCount + 1} failed:`, error);
      // Retry again
      return this.autoRetryDelivery(content, platform, initialDeliveryId, retryCount + 1);
    }
  }

  /**
   * Get comprehensive delivery analytics report
   * Requirement 9.5: Delivery analytics and reporting
   */
  async getDeliveryReport(deliveryIds: string[]): Promise<{
    summary: {
      total_deliveries: number;
      successful_deliveries: number;
      failed_deliveries: number;
      pending_deliveries: number;
      average_retry_count: number;
      success_rate: number;
    };
    by_platform: Record<string, {
      total: number;
      successful: number;
      failed: number;
      average_retry_count: number;
    }>;
    detailed_analytics: DeliveryAnalytics[];
  }> {
    logger.info(`Generating delivery report for ${deliveryIds.length} deliveries`);

    const deliveryResults = deliveryIds
      .map(id => deliveries.get(id))
      .filter(d => d !== undefined) as DeliveryResult[];

    if (deliveryResults.length === 0) {
      throw new Error('No valid deliveries found for the provided IDs');
    }

    // Calculate summary statistics
    const successful = deliveryResults.filter(d => d.status === 'delivered').length;
    const failed = deliveryResults.filter(d => d.status === 'failed').length;
    const pending = deliveryResults.filter(d => d.status === 'pending' || d.status === 'scheduled').length;
    const totalRetries = deliveryResults.reduce((sum, d) => sum + d.retry_count, 0);

    // Calculate by-platform statistics
    const byPlatform: Record<string, {
      total: number;
      successful: number;
      failed: number;
      average_retry_count: number;
    }> = {};

    for (const delivery of deliveryResults) {
      if (!byPlatform[delivery.platform_id]) {
        byPlatform[delivery.platform_id] = {
          total: 0,
          successful: 0,
          failed: 0,
          average_retry_count: 0
        };
      }

      byPlatform[delivery.platform_id].total++;
      if (delivery.status === 'delivered') {
        byPlatform[delivery.platform_id].successful++;
      } else if (delivery.status === 'failed') {
        byPlatform[delivery.platform_id].failed++;
      }
    }

    // Calculate average retry counts per platform
    for (const platformId in byPlatform) {
      const platformDeliveries = deliveryResults.filter(d => d.platform_id === platformId);
      const platformRetries = platformDeliveries.reduce((sum, d) => sum + d.retry_count, 0);
      byPlatform[platformId].average_retry_count = platformRetries / platformDeliveries.length;
    }

    // Get detailed analytics for each delivery
    const detailedAnalytics = await Promise.all(
      deliveryIds.map(async id => {
        try {
          return await this.getDeliveryAnalytics(id);
        } catch (error) {
          // Return default analytics if not available
          return this.createDefaultAnalytics(id, deliveries.get(id)?.platform_id || 'unknown');
        }
      })
    );

    return {
      summary: {
        total_deliveries: deliveryResults.length,
        successful_deliveries: successful,
        failed_deliveries: failed,
        pending_deliveries: pending,
        average_retry_count: totalRetries / deliveryResults.length,
        success_rate: (successful / deliveryResults.length) * 100
      },
      by_platform: byPlatform,
      detailed_analytics: detailedAnalytics
    };
  }

  /**
   * Handle distribution failure with comprehensive error reporting
   * Requirement 9.4: Distribution failure handling
   */
  async handleDistributionFailure(
    deliveryId: string,
    errorDetails: {
      error_type: 'network' | 'authentication' | 'rate_limit' | 'content_policy' | 'unknown';
      error_message: string;
      platform_response?: any;
      timestamp: Date;
    }
  ): Promise<{
    deliveryId: string;
    failure_recorded: boolean;
    recommended_action: string;
    retry_eligible: boolean;
    next_steps: string[];
  }> {
    logger.error(`Handling distribution failure for delivery ${deliveryId}:`, errorDetails);

    const delivery = deliveries.get(deliveryId);
    
    if (!delivery) {
      throw new Error(`Delivery ${deliveryId} not found`);
    }

    // Update delivery with failure details
    delivery.status = 'failed';
    delivery.error_message = errorDetails.error_message;
    delivery.failure_metadata = {
      error_type: errorDetails.error_type,
      timestamp: errorDetails.timestamp,
      platform_response: errorDetails.platform_response
    };
    deliveries.set(deliveryId, delivery);

    // Determine if retry is eligible
    const retryEligible = delivery.retry_count < 5 && 
      ['network', 'rate_limit', 'unknown'].includes(errorDetails.error_type);

    // Generate recommended actions based on error type
    let recommendedAction: string;
    let nextSteps: string[];

    switch (errorDetails.error_type) {
      case 'network':
        recommendedAction = 'Retry delivery after network connectivity is restored';
        nextSteps = [
          'Check network connectivity',
          'Verify platform API endpoint availability',
          'Retry delivery using exponential backoff'
        ];
        break;
      case 'authentication':
        recommendedAction = 'Update platform credentials and retry';
        nextSteps = [
          'Verify API credentials are valid',
          'Check if access tokens need refresh',
          'Update platform configuration',
          'Retry delivery after credential update'
        ];
        break;
      case 'rate_limit':
        recommendedAction = 'Wait for rate limit reset and retry';
        nextSteps = [
          'Check platform rate limit reset time',
          'Implement rate limiting in application',
          'Schedule retry after rate limit window',
          'Consider distributing load across multiple accounts'
        ];
        break;
      case 'content_policy':
        recommendedAction = 'Review and modify content to comply with platform policies';
        nextSteps = [
          'Review platform content policies',
          'Modify content to meet requirements',
          'Re-run content compliance checks',
          'Submit modified content for delivery'
        ];
        break;
      default:
        recommendedAction = 'Investigate error and retry if appropriate';
        nextSteps = [
          'Review error logs for details',
          'Check platform status page',
          'Contact platform support if needed',
          'Retry delivery if error appears transient'
        ];
    }

    logger.info(`Failure handling complete for delivery ${deliveryId}. Retry eligible: ${retryEligible}`);

    return {
      deliveryId,
      failure_recorded: true,
      recommended_action: recommendedAction,
      retry_eligible: retryEligible,
      next_steps: nextSteps
    };
  }

  /**
   * Get delivery failure statistics
   * Requirement 9.5: Analytics and reporting
   */
  async getFailureStatistics(timeRange?: { start: Date; end: Date }): Promise<{
    total_failures: number;
    failures_by_type: Record<string, number>;
    failures_by_platform: Record<string, number>;
    most_common_errors: Array<{ error_message: string; count: number }>;
    retry_success_rate: number;
  }> {
    logger.info('Generating failure statistics');

    const allDeliveries = Array.from(deliveries.values());
    const failedDeliveries = allDeliveries.filter(d => d.status === 'failed');

    // Filter by time range if provided
    const filteredFailures = timeRange
      ? failedDeliveries.filter(d => {
          const failureTime = (d as any).failure_metadata?.timestamp;
          return failureTime && 
                 failureTime >= timeRange.start && 
                 failureTime <= timeRange.end;
        })
      : failedDeliveries;

    // Calculate failures by type
    const failuresByType: Record<string, number> = {};
    for (const delivery of filteredFailures) {
      const errorType = (delivery as any).failure_metadata?.error_type || 'unknown';
      failuresByType[errorType] = (failuresByType[errorType] || 0) + 1;
    }

    // Calculate failures by platform
    const failuresByPlatform: Record<string, number> = {};
    for (const delivery of filteredFailures) {
      failuresByPlatform[delivery.platform_id] = (failuresByPlatform[delivery.platform_id] || 0) + 1;
    }

    // Find most common error messages
    const errorCounts = new Map<string, number>();
    for (const delivery of filteredFailures) {
      if (delivery.error_message) {
        errorCounts.set(delivery.error_message, (errorCounts.get(delivery.error_message) || 0) + 1);
      }
    }
    const mostCommonErrors = Array.from(errorCounts.entries())
      .map(([error_message, count]) => ({ error_message, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate retry success rate
    const retriedDeliveries = allDeliveries.filter(d => d.retry_count > 0);
    const successfulRetries = retriedDeliveries.filter(d => d.status === 'delivered');
    const retrySuccessRate = retriedDeliveries.length > 0
      ? (successfulRetries.length / retriedDeliveries.length) * 100
      : 0;

    return {
      total_failures: filteredFailures.length,
      failures_by_type: failuresByType,
      failures_by_platform: failuresByPlatform,
      most_common_errors: mostCommonErrors,
      retry_success_rate: retrySuccessRate
    };
  }
}

export default new DistributionService();
