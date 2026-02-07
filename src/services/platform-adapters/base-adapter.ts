/**
 * Base Platform Adapter
 * Provides common functionality for all platform adapters
 */

import {
  PlatformConfig,
  PlatformAdaptation,
  DeliveryResult,
  DeliveryStatus,
  DeliveryAnalytics,
  PlatformType
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';
import { IPlatformAdapter } from '../distribution.service';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '@/utils/logger';

export abstract class BasePlatformAdapter implements IPlatformAdapter {
  abstract platformId: string;
  abstract platformType: PlatformType;

  /**
   * Adapt content for the specific platform
   * Must be implemented by each platform adapter
   */
  abstract adaptContent(
    content: AccessibleContent, 
    config: PlatformConfig
  ): Promise<PlatformAdaptation>;

  /**
   * Deliver content to the platform
   * Can be overridden by specific platform adapters
   */
  async deliverContent(
    adaptation: PlatformAdaptation, 
    config: PlatformConfig
  ): Promise<DeliveryResult> {
    const deliveryId = uuidv4();
    
    try {
      logger.info(`Delivering content to ${this.platformId}`);

      // Validate adaptation against platform requirements
      this.validateAdaptation(adaptation, config);

      // Simulate API call to platform
      await this.callPlatformAPI(adaptation, config);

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
        retry_count: 0
      };
    } catch (error) {
      logger.error(`Delivery to ${this.platformId} failed:`, error);
      return {
        deliveryId,
        platform_id: this.platformId,
        status: 'failed',
        error_message: error instanceof Error ? error.message : 'Unknown error',
        retry_count: 0
      };
    }
  }

  /**
   * Get delivery status from platform
   */
  async getDeliveryStatus(deliveryId: string): Promise<DeliveryStatus> {
    // Default implementation - can be overridden
    return {
      deliveryId,
      status: 'delivered',
      progress_percentage: 100,
      current_stage: 'Delivery complete',
      actual_delivery: new Date()
    };
  }

  /**
   * Get analytics from platform
   */
  async getAnalytics(deliveryId: string): Promise<DeliveryAnalytics> {
    // Default implementation - can be overridden
    return {
      deliveryId,
      platform_id: this.platformId,
      performance_metrics: {
        reach: Math.floor(Math.random() * 10000),
        impressions: Math.floor(Math.random() * 50000),
        engagement_rate: Math.random() * 10,
        click_through_rate: Math.random() * 5,
        conversion_rate: Math.random() * 2
      },
      audience_insights: {
        demographics: {
          '18-24': 25,
          '25-34': 35,
          '35-44': 20,
          '45-54': 15,
          '55+': 5
        },
        geographic_distribution: {
          'North America': 40,
          'Europe': 30,
          'Asia': 20,
          'Other': 10
        },
        device_breakdown: {
          'Mobile': 60,
          'Desktop': 30,
          'Tablet': 10
        }
      },
      content_performance: {
        view_duration: Math.floor(Math.random() * 300),
        completion_rate: Math.random() * 100,
        interaction_points: []
      },
      collected_at: new Date()
    };
  }

  /**
   * Validate adaptation against platform requirements
   */
  protected validateAdaptation(
    adaptation: PlatformAdaptation, 
    config: PlatformConfig
  ): void {
    // Check format requirements
    const content = adaptation.adapted_content;
    const contentSize = typeof content === 'string' ? 
      Buffer.byteLength(content, 'utf8') : content.length;

    if (config.format_requirements.max_file_size && 
        contentSize > config.format_requirements.max_file_size) {
      throw new Error(
        `Content size (${contentSize} bytes) exceeds platform limit (${config.format_requirements.max_file_size} bytes)`
      );
    }

    // Check compliance
    const failedChecks = adaptation.compliance_checks.filter(c => c.status === 'failed');
    if (failedChecks.length > 0) {
      throw new Error(
        `Content failed compliance checks: ${failedChecks.map(c => c.rule).join(', ')}`
      );
    }
  }

  /**
   * Simulate API call to platform
   * Can be overridden by specific platform adapters
   */
  protected async callPlatformAPI(
    adaptation: PlatformAdaptation, 
    config: PlatformConfig
  ): Promise<void> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Simulate random failures (5% chance)
    if (Math.random() < 0.05) {
      throw new Error('Platform API error: Rate limit exceeded');
    }
  }

  /**
   * Format content for character limits
   */
  protected truncateContent(content: string, maxLength: number): string {
    if (content.length <= maxLength) {
      return content;
    }
    return content.substring(0, maxLength - 3) + '...';
  }

  /**
   * Extract text from content
   */
  protected extractText(content: string | Buffer): string {
    if (typeof content === 'string') {
      return content;
    }
    return content.toString('utf8');
  }
}
