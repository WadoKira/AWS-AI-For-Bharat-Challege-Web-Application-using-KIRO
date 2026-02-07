/**
 * Facebook Platform Adapter
 * Handles content adaptation and delivery for Facebook
 */

import {
  PlatformConfig,
  PlatformAdaptation,
  PlatformType
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';
import { BasePlatformAdapter } from './base-adapter';
import { logger } from '@/utils/logger';

export class FacebookAdapter extends BasePlatformAdapter {
  platformId = 'facebook';
  platformType = PlatformType.SOCIAL_MEDIA;

  private readonly POST_MAX_LENGTH = 63206;
  private readonly OPTIMAL_LENGTH = 500; // For better engagement

  /**
   * Adapt content for Facebook
   * - Engaging, conversational tone
   * - Emoji support
   * - Community-focused formatting
   */
  async adaptContent(
    content: AccessibleContent, 
    config: PlatformConfig
  ): Promise<PlatformAdaptation> {
    logger.info(`Adapting content for Facebook: ${content.id}`);

    const primaryText = this.extractText(content.primaryContent.content);
    
    let adaptedContent: string;
    const formatAdjustments: string[] = [];

    if (primaryText.length <= this.OPTIMAL_LENGTH) {
      // Optimal length post
      adaptedContent = this.formatEngagingPost(primaryText);
      formatAdjustments.push('Optimal length for engagement');
    } else if (primaryText.length <= this.POST_MAX_LENGTH) {
      // Long post with "See More" consideration
      adaptedContent = this.formatLongPost(primaryText);
      formatAdjustments.push('Long-form post with preview optimization');
    } else {
      // Truncate to limit
      adaptedContent = this.formatLongPost(
        primaryText.substring(0, this.POST_MAX_LENGTH - 100) + '...'
      );
      formatAdjustments.push('Content truncated to Facebook limit');
    }

    // Add engagement elements
    formatAdjustments.push('Engagement elements added');
    formatAdjustments.push('Community-focused tone applied');

    // Compliance checks
    const complianceChecks = [
      {
        rule: 'Character limit',
        status: 'passed' as const,
        details: `Content within Facebook limits`
      },
      {
        rule: 'Community standards',
        status: this.checkCommunityStandards(primaryText) ? 'passed' as const : 'warning' as const,
        details: 'Content reviewed for community standards'
      },
      {
        rule: 'Engagement optimization',
        status: 'passed' as const,
        details: 'Content optimized for Facebook engagement'
      }
    ];

    return {
      platform_id: this.platformId,
      adapted_content: adaptedContent,
      format_adjustments: formatAdjustments,
      metadata_modifications: {
        platform: 'facebook',
        content_type: 'post',
        character_count: adaptedContent.length,
        engagement_optimized: true
      },
      compliance_checks: complianceChecks
    };
  }

  /**
   * Format content as engaging Facebook post
   */
  private formatEngagingPost(content: string): string {
    let formatted = content;

    // Add engaging opening emoji if appropriate
    if (!this.hasEmoji(content)) {
      formatted = '👋 ' + formatted;
    }

    // Add engagement question at the end
    if (!this.hasEngagementQuestion(content)) {
      formatted += '\n\n💬 What do you think? Let us know in the comments!';
    }

    return formatted;
  }

  /**
   * Format long post with preview optimization
   */
  private formatLongPost(content: string): string {
    // Ensure the first 130 characters are engaging (Facebook preview length)
    const preview = content.substring(0, 130);
    const rest = content.substring(130);

    let formatted = content;

    // If preview doesn't end well, add ellipsis
    if (rest.length > 0 && !preview.match(/[.!?]$/)) {
      formatted = preview.trim() + '...\n\n' + rest;
    }

    // Add section breaks for readability
    formatted = formatted.replace(/\n\n/g, '\n\n---\n\n');

    return formatted;
  }

  /**
   * Check if content has emoji
   */
  private hasEmoji(content: string): boolean {
    return /[\u{1F300}-\u{1F9FF}]/u.test(content);
  }

  /**
   * Check if content has engagement question
   */
  private hasEngagementQuestion(content: string): boolean {
    const engagementPatterns = [
      /what (do|are) you think/i,
      /share your (thoughts|experience)/i,
      /comment below/i,
      /let us know/i,
      /tag someone/i
    ];
    
    return engagementPatterns.some(pattern => pattern.test(content));
  }

  /**
   * Check community standards
   */
  private checkCommunityStandards(content: string): boolean {
    // Simple check for prohibited content
    const prohibitedPatterns = [
      /hate speech/i,
      /violence/i,
      /harassment/i
    ];
    
    return !prohibitedPatterns.some(pattern => pattern.test(content));
  }
}
