/**
 * Language Detection Cache Service
 * Provides caching functionality for frequently detected languages
 */

import { createHash } from 'crypto';
import { databaseManager } from '@/config/database';
import { LanguageDetectionResult, MultiLanguageResult, LanguageCode } from '@/types/content-processing';
import { logger } from '@/utils/logger';
import { config } from '@/config/environment';

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalRequests: number;
}

export class LanguageDetectionCacheService {
  private readonly keyPrefix: string;
  private readonly defaultTTL: number = 3600; // 1 hour in seconds
  private readonly maxContentLength: number = 1000; // Only cache short content
  private readonly minConfidence: number = 0.7; // Only cache high-confidence results

  constructor() {
    this.keyPrefix = `${config.redis.keyPrefix}lang_detect:`;
  }

  /**
   * Generate cache key for content
   * @param content - Text content to generate key for
   * @returns Cache key string
   */
  private generateCacheKey(content: string): string {
    // Create hash of content for consistent key generation
    const contentHash = createHash('sha256')
      .update(content.trim().toLowerCase())
      .digest('hex')
      .substring(0, 16); // Use first 16 characters for shorter keys
    
    return `${this.keyPrefix}single:${contentHash}`;
  }

  /**
   * Generate cache key for multi-language detection
   * @param content - Text content to generate key for
   * @returns Cache key string
   */
  private generateMultiCacheKey(content: string): string {
    const contentHash = createHash('sha256')
      .update(content.trim().toLowerCase())
      .digest('hex')
      .substring(0, 16);
    
    return `${this.keyPrefix}multi:${contentHash}`;
  }

  /**
   * Generate cache key for confidence calculation
   * @param content - Text content
   * @param language - Language code
   * @returns Cache key string
   */
  private generateConfidenceCacheKey(content: string, language: LanguageCode): string {
    const contentHash = createHash('sha256')
      .update(content.trim().toLowerCase())
      .digest('hex')
      .substring(0, 12);
    
    return `${this.keyPrefix}conf:${language}:${contentHash}`;
  }

  /**
   * Check if content should be cached
   * @param content - Text content
   * @param result - Detection result (optional, for storing)
   * @returns Whether content should be cached
   */
  private shouldCache(content: string, result?: LanguageDetectionResult): boolean {
    // Don't cache very long content
    if (content.length > this.maxContentLength) {
      return false;
    }

    // Don't cache very short content
    if (content.length < 10) {
      return false;
    }

    // If result is provided, only cache high-confidence results
    if (result && result.confidence < this.minConfidence) {
      return false;
    }

    return true;
  }

  /**
   * Get cached language detection result
   * @param content - Text content to check
   * @returns Cached result or null if not found
   */
  async getCachedDetection(content: string): Promise<LanguageDetectionResult | null> {
    try {
      if (!this.shouldCache(content)) {
        return null;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateCacheKey(content);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const result = JSON.parse(cachedData) as LanguageDetectionResult;
        
        // Update detectedAt to current time for cache hits
        result.detectedAt = new Date();
        
        logger.debug('Cache hit for language detection', {
          cacheKey,
          primaryLanguage: result.primaryLanguage,
          confidence: result.confidence
        });

        // Increment hit counter
        await this.incrementCacheStats('hits');
        
        return result;
      }

      // Increment miss counter
      await this.incrementCacheStats('misses');
      
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached detection result', { error: errorMessage });
      return null;
    }
  }

  /**
   * Cache language detection result
   * @param content - Text content
   * @param result - Detection result to cache
   */
  async cacheDetection(content: string, result: LanguageDetectionResult): Promise<void> {
    try {
      if (!this.shouldCache(content, result)) {
        return;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateCacheKey(content);
      
      // Store result with TTL
      await redis.setEx(cacheKey, this.defaultTTL, JSON.stringify(result));
      
      logger.debug('Cached language detection result', {
        cacheKey,
        primaryLanguage: result.primaryLanguage,
        confidence: result.confidence,
        ttl: this.defaultTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache detection result', { error: errorMessage });
    }
  }

  /**
   * Get cached multi-language detection result
   * @param content - Text content to check
   * @returns Cached result or null if not found
   */
  async getCachedMultiDetection(content: string): Promise<MultiLanguageResult | null> {
    try {
      if (!this.shouldCache(content)) {
        return null;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateMultiCacheKey(content);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const result = JSON.parse(cachedData) as MultiLanguageResult;
        
        logger.debug('Cache hit for multi-language detection', {
          cacheKey,
          languagesCount: result.languages.length,
          dominantLanguage: result.dominantLanguage
        });

        await this.incrementCacheStats('hits');
        return result;
      }

      await this.incrementCacheStats('misses');
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached multi-detection result', { error: errorMessage });
      return null;
    }
  }

  /**
   * Cache multi-language detection result
   * @param content - Text content
   * @param result - Multi-language detection result to cache
   */
  async cacheMultiDetection(content: string, result: MultiLanguageResult): Promise<void> {
    try {
      if (!this.shouldCache(content)) {
        return;
      }

      // Only cache if we have high-confidence results
      const hasHighConfidence = result.languages.some(lang => lang.confidence >= this.minConfidence);
      if (!hasHighConfidence) {
        return;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateMultiCacheKey(content);
      
      await redis.setEx(cacheKey, this.defaultTTL, JSON.stringify(result));
      
      logger.debug('Cached multi-language detection result', {
        cacheKey,
        languagesCount: result.languages.length,
        dominantLanguage: result.dominantLanguage,
        ttl: this.defaultTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache multi-detection result', { error: errorMessage });
    }
  }

  /**
   * Get cached confidence score
   * @param content - Text content
   * @param language - Language code
   * @returns Cached confidence score or null if not found
   */
  async getCachedConfidence(content: string, language: LanguageCode): Promise<number | null> {
    try {
      if (!this.shouldCache(content)) {
        return null;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateConfidenceCacheKey(content, language);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const confidence = parseFloat(cachedData);
        
        logger.debug('Cache hit for confidence calculation', {
          cacheKey,
          language,
          confidence
        });

        await this.incrementCacheStats('hits');
        return confidence;
      }

      await this.incrementCacheStats('misses');
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached confidence score', { error: errorMessage });
      return null;
    }
  }

  /**
   * Cache confidence score
   * @param content - Text content
   * @param language - Language code
   * @param confidence - Confidence score to cache
   */
  async cacheConfidence(content: string, language: LanguageCode, confidence: number): Promise<void> {
    try {
      if (!this.shouldCache(content)) {
        return;
      }

      // Only cache high-confidence scores
      if (confidence < this.minConfidence) {
        return;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateConfidenceCacheKey(content, language);
      
      await redis.setEx(cacheKey, this.defaultTTL, confidence.toString());
      
      logger.debug('Cached confidence score', {
        cacheKey,
        language,
        confidence,
        ttl: this.defaultTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache confidence score', { error: errorMessage });
    }
  }

  /**
   * Increment cache statistics
   * @param stat - Statistic to increment ('hits' or 'misses')
   */
  private async incrementCacheStats(stat: 'hits' | 'misses'): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      const statsKey = `${this.keyPrefix}stats:${stat}`;
      
      await redis.incr(statsKey);
      
      // Set expiry for stats (24 hours)
      await redis.expire(statsKey, 86400);

    } catch (error) {
      // Don't log stats errors to avoid noise
    }
  }

  /**
   * Get cache statistics
   * @returns Cache performance statistics
   */
  async getCacheStats(): Promise<CacheStats> {
    try {
      const redis = databaseManager.getRedisClient();
      const hitsKey = `${this.keyPrefix}stats:hits`;
      const missesKey = `${this.keyPrefix}stats:misses`;
      
      const [hitsStr, missesStr] = await Promise.all([
        redis.get(hitsKey),
        redis.get(missesKey)
      ]);
      
      const hits = parseInt(hitsStr || '0', 10);
      const misses = parseInt(missesStr || '0', 10);
      const totalRequests = hits + misses;
      const hitRate = totalRequests > 0 ? hits / totalRequests : 0;
      
      return {
        hits,
        misses,
        hitRate,
        totalRequests
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cache stats', { error: errorMessage });
      
      return {
        hits: 0,
        misses: 0,
        hitRate: 0,
        totalRequests: 0
      };
    }
  }

  /**
   * Clear all cached language detection data
   */
  async clearCache(): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      
      // Get all keys with our prefix
      const keys = await redis.keys(`${this.keyPrefix}*`);
      
      if (keys.length > 0) {
        await redis.del(keys);
        logger.info('Cleared language detection cache', { keysDeleted: keys.length });
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to clear cache', { error: errorMessage });
      throw error;
    }
  }

  /**
   * Get cache information
   * @returns Cache configuration and status
   */
  getCacheInfo(): {
    keyPrefix: string;
    defaultTTL: number;
    maxContentLength: number;
    minConfidence: number;
  } {
    return {
      keyPrefix: this.keyPrefix,
      defaultTTL: this.defaultTTL,
      maxContentLength: this.maxContentLength,
      minConfidence: this.minConfidence
    };
  }
}

// Export singleton instance
export const languageDetectionCacheService = new LanguageDetectionCacheService();