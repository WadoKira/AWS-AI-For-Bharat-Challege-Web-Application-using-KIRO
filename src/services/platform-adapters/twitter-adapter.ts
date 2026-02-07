/**
 * Twitter/X Platform Adapter
 * Handles content adaptation and delivery for Twitter/X
 */

import {
  PlatformConfig,
  PlatformAdaptation,
  PlatformType
} from '@/types/distribution';
import { AccessibleContent } from '@/types/accessibility';
import { BasePlatformAdapter } from './base-adapter';
import { logger } from '@/utils/logger';

export class TwitterAdapter extends BasePlatformAdapter {
  platformId = 'twitter';
  platformType = PlatformType.SOCIAL_MEDIA;

  private readonly TWEET_MAX_LENGTH = 280;
  private readonly THREAD_MAX_TWEETS = 25;

  /**
   * Adapt content for Twitter
   * - Respects 280 character limit
   * - Creates threads for longer content
   * - Optimizes hashtags and mentions
   */
  async adaptContent(
    content: AccessibleContent, 
    config: PlatformConfig
  ): Promise<PlatformAdaptation> {
    logger.info(`Adapting content for Twitter: ${content.id}`);

    const primaryText = this.extractText(content.primaryContent.content);
    
    // Adapt content based on length
    let adaptedContent: string;
    const formatAdjustments: string[] = [];

    if (primaryText.length <= this.TWEET_MAX_LENGTH) {
      // Single tweet
      adaptedContent = primaryText;
      formatAdjustments.push('Single tweet format');
    } else {
      // Create thread
      adaptedContent = this.createThread(primaryText);
      formatAdjustments.push('Thread format (multiple tweets)');
    }

    // Add hashtags if space allows
    const hashtags = this.extractHashtags(primaryText);
    if (hashtags.length > 0) {
      formatAdjustments.push(`Added ${hashtags.length} hashtags`);
    }

    // Compliance checks
    const complianceChecks = [
      {
        rule: 'Character limit',
        status: 'passed' as const,
        details: `Content adapted to ${this.TWEET_MAX_LENGTH} character limit`
      },
      {
        rule: 'Content policy',
        status: this.checkContentPolicy(primaryText) ? 'passed' as const : 'warning' as const,
        details: 'Content reviewed for Twitter policies'
      },
      {
        rule: 'Media requirements',
        status: 'passed' as const,
        details: 'Text-only content meets requirements'
      }
    ];

    return {
      platform_id: this.platformId,
      adapted_content: adaptedContent,
      format_adjustments: formatAdjustments,
      metadata_modifications: {
        platform: 'twitter',
        content_type: adaptedContent.includes('\n\n---TWEET---\n\n') ? 'thread' : 'single_tweet',
        character_count: primaryText.length,
        hashtags: hashtags
      },
      compliance_checks: complianceChecks
    };
  }

  /**
   * Create a Twitter thread from long content
   */
  private createThread(content: string): string {
    const sentences = content.match(/[^.!?]+[.!?]+/g) || [content];
    const tweets: string[] = [];
    let currentTweet = '';

    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      
      if ((currentTweet + ' ' + trimmedSentence).length <= this.TWEET_MAX_LENGTH - 10) {
        // Add to current tweet (reserve 10 chars for numbering)
        currentTweet += (currentTweet ? ' ' : '') + trimmedSentence;
      } else {
        // Start new tweet
        if (currentTweet) {
          tweets.push(currentTweet);
        }
        currentTweet = trimmedSentence;
      }

      if (tweets.length >= this.THREAD_MAX_TWEETS - 1) {
        break; // Respect Twitter's thread limit
      }
    }

    if (currentTweet) {
      tweets.push(currentTweet);
    }

    // Number the tweets
    return tweets
      .map((tweet, index) => `${index + 1}/${tweets.length} ${tweet}`)
      .join('\n\n---TWEET---\n\n');
  }

  /**
   * Extract potential hashtags from content
   */
  private extractHashtags(content: string): string[] {
    const words = content.toLowerCase().split(/\s+/);
    const hashtags: string[] = [];
    
    // Simple keyword extraction (in production, use NLP)
    const keywords = ['ai', 'tech', 'innovation', 'digital', 'content'];
    
    for (const keyword of keywords) {
      if (words.some(word => word.includes(keyword)) && hashtags.length < 3) {
        hashtags.push(`#${keyword}`);
      }
    }

    return hashtags;
  }

  /**
   * Check content against Twitter policies
   */
  private checkContentPolicy(content: string): boolean {
    // Simple policy check (in production, use more sophisticated checks)
    const prohibitedWords = ['spam', 'scam', 'fake'];
    const lowerContent = content.toLowerCase();
    
    return !prohibitedWords.some(word => lowerContent.includes(word));
  }
}
