/**
 * Content Genome Cache Service
 * Provides caching functionality for frequently accessed genomes
 * 
 * Features:
 * - Cache complete Content Genomes
 * - Cache query results
 * - Cache similarity search results
 * - Performance metrics and statistics
 * 
 * Requirements: 3.4
 */

import { createHash } from 'crypto';
import { databaseManager } from '@/config/database';
import { ContentGenome, GenomeId, ContentId, GenomeQuery, GenomeQueryResult, SimilarGenome } from '@/types/content-genome';
import { logger } from '@/utils/logger';
import { config } from '@/config/environment';

export interface GenomeCacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalRequests: number;
  cachedGenomes: number;
  cacheSize: string;
}

export class ContentGenomeCacheService {
  private readonly keyPrefix: string;
  private readonly genomeTTL: number = 3600; // 1 hour for complete genomes
  private readonly queryTTL: number = 600; // 10 minutes for query results
  private readonly similarityTTL: number = 1800; // 30 minutes for similarity results
  private readonly maxGenomeSize: number = 100000; // Max genome size to cache (100KB)

  constructor() {
    this.keyPrefix = `${config.redis.keyPrefix}genome:`;
  }

  /**
   * Generate cache key for a genome
   */
  private generateGenomeKey(genomeId: GenomeId): string {
    return `${this.keyPrefix}id:${genomeId}`;
  }

  /**
   * Generate cache key for content ID lookup
   */
  private generateContentKey(contentId: ContentId): string {
    return `${this.keyPrefix}content:${contentId}`;
  }

  /**
   * Generate cache key for query results
   */
  private generateQueryKey(query: GenomeQuery): string {
    const queryStr = JSON.stringify({
      contentId: query.contentId,
      semanticUnitTypes: query.semanticUnitTypes?.sort(),
      relationshipTypes: query.relationshipTypes?.sort(),
      confidenceThreshold: query.confidenceThreshold,
      limit: query.limit,
      offset: query.offset
    });
    
    const queryHash = createHash('sha256')
      .update(queryStr)
      .digest('hex')
      .substring(0, 16);
    
    return `${this.keyPrefix}query:${queryHash}`;
  }

  /**
   * Generate cache key for similarity results
   */
  private generateSimilarityKey(genomeId: GenomeId, threshold: number): string {
    return `${this.keyPrefix}similar:${genomeId}:${threshold}`;
  }

  /**
   * Check if genome should be cached based on size
   */
  private shouldCacheGenome(genome: ContentGenome): boolean {
    const genomeSize = JSON.stringify(genome).length;
    return genomeSize <= this.maxGenomeSize;
  }

  /**
   * Get cached genome by ID
   */
  async getCachedGenome(genomeId: GenomeId): Promise<ContentGenome | null> {
    try {
      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateGenomeKey(genomeId);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const genome = JSON.parse(cachedData) as ContentGenome;
        
        // Convert date strings back to Date objects
        genome.created_at = new Date(genome.created_at);
        genome.updated_at = new Date(genome.updated_at);
        
        logger.debug('Cache hit for genome', {
          genomeId,
          cacheKey
        });

        await this.incrementCacheStats('hits');
        return genome;
      }

      await this.incrementCacheStats('misses');
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached genome', { genomeId, error: errorMessage });
      return null;
    }
  }

  /**
   * Cache a genome
   */
  async cacheGenome(genome: ContentGenome): Promise<void> {
    try {
      if (!this.shouldCacheGenome(genome)) {
        logger.debug('Genome too large to cache', {
          genomeId: genome.id,
          size: JSON.stringify(genome).length
        });
        return;
      }

      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateGenomeKey(genome.id);
      
      await redis.setEx(cacheKey, this.genomeTTL, JSON.stringify(genome));
      
      // Also cache the content ID mapping
      const contentKey = this.generateContentKey(genome.contentId);
      await redis.sAdd(contentKey, genome.id);
      await redis.expire(contentKey, this.genomeTTL);
      
      logger.debug('Cached genome', {
        genomeId: genome.id,
        contentId: genome.contentId,
        ttl: this.genomeTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache genome', { genomeId: genome.id, error: errorMessage });
    }
  }

  /**
   * Get cached genomes by content ID
   */
  async getCachedGenomesByContentId(contentId: ContentId): Promise<ContentGenome[] | null> {
    try {
      const redis = databaseManager.getRedisClient();
      const contentKey = this.generateContentKey(contentId);
      
      const genomeIds = await redis.sMembers(contentKey);
      
      if (genomeIds.length === 0) {
        await this.incrementCacheStats('misses');
        return null;
      }

      const genomes: ContentGenome[] = [];
      
      for (const genomeId of genomeIds) {
        const genome = await this.getCachedGenome(genomeId);
        if (genome) {
          genomes.push(genome);
        }
      }

      if (genomes.length > 0) {
        logger.debug('Cache hit for content genomes', {
          contentId,
          genomesCount: genomes.length
        });
        return genomes;
      }

      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached genomes by content ID', { contentId, error: errorMessage });
      return null;
    }
  }

  /**
   * Get cached query results
   */
  async getCachedQueryResult(query: GenomeQuery): Promise<GenomeQueryResult | null> {
    try {
      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateQueryKey(query);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const result = JSON.parse(cachedData) as GenomeQueryResult;
        
        // Convert date strings back to Date objects for each genome
        result.genomes = result.genomes.map(genome => ({
          ...genome,
          created_at: new Date(genome.created_at),
          updated_at: new Date(genome.updated_at)
        }));
        
        logger.debug('Cache hit for query result', {
          cacheKey,
          genomesCount: result.genomes.length
        });

        await this.incrementCacheStats('hits');
        return result;
      }

      await this.incrementCacheStats('misses');
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached query result', { error: errorMessage });
      return null;
    }
  }

  /**
   * Cache query results
   */
  async cacheQueryResult(query: GenomeQuery, result: GenomeQueryResult): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateQueryKey(query);
      
      await redis.setEx(cacheKey, this.queryTTL, JSON.stringify(result));
      
      logger.debug('Cached query result', {
        cacheKey,
        genomesCount: result.genomes.length,
        ttl: this.queryTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache query result', { error: errorMessage });
    }
  }

  /**
   * Get cached similarity results
   */
  async getCachedSimilarGenomes(genomeId: GenomeId, threshold: number): Promise<SimilarGenome[] | null> {
    try {
      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateSimilarityKey(genomeId, threshold);
      
      const cachedData = await redis.get(cacheKey);
      
      if (cachedData) {
        const similar = JSON.parse(cachedData) as SimilarGenome[];
        
        logger.debug('Cache hit for similarity results', {
          genomeId,
          threshold,
          similarCount: similar.length
        });

        await this.incrementCacheStats('hits');
        return similar;
      }

      await this.incrementCacheStats('misses');
      return null;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cached similarity results', { genomeId, error: errorMessage });
      return null;
    }
  }

  /**
   * Cache similarity results
   */
  async cacheSimilarGenomes(genomeId: GenomeId, threshold: number, similar: SimilarGenome[]): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      const cacheKey = this.generateSimilarityKey(genomeId, threshold);
      
      await redis.setEx(cacheKey, this.similarityTTL, JSON.stringify(similar));
      
      logger.debug('Cached similarity results', {
        genomeId,
        threshold,
        similarCount: similar.length,
        ttl: this.similarityTTL
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to cache similarity results', { genomeId, error: errorMessage });
    }
  }

  /**
   * Invalidate cache for a specific genome
   */
  async invalidateGenome(genomeId: GenomeId): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      
      // Delete the genome cache
      const genomeKey = this.generateGenomeKey(genomeId);
      await redis.del(genomeKey);
      
      // Delete all similarity caches involving this genome
      const similarityPattern = `${this.keyPrefix}similar:${genomeId}:*`;
      const similarityKeys = await redis.keys(similarityPattern);
      if (similarityKeys.length > 0) {
        await redis.del(similarityKeys);
      }
      
      logger.debug('Invalidated genome cache', {
        genomeId,
        similarityKeysDeleted: similarityKeys.length
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to invalidate genome cache', { genomeId, error: errorMessage });
    }
  }

  /**
   * Invalidate all query caches
   */
  async invalidateQueryCaches(): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      
      const queryPattern = `${this.keyPrefix}query:*`;
      const queryKeys = await redis.keys(queryPattern);
      
      if (queryKeys.length > 0) {
        await redis.del(queryKeys);
        logger.info('Invalidated query caches', { keysDeleted: queryKeys.length });
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to invalidate query caches', { error: errorMessage });
    }
  }

  /**
   * Increment cache statistics
   */
  private async incrementCacheStats(stat: 'hits' | 'misses'): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      const statsKey = `${this.keyPrefix}stats:${stat}`;
      
      await redis.incr(statsKey);
      await redis.expire(statsKey, 86400); // 24 hours

    } catch (error) {
      // Don't log stats errors to avoid noise
    }
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<GenomeCacheStats> {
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
      
      // Count cached genomes
      const genomePattern = `${this.keyPrefix}id:*`;
      const genomeKeys = await redis.keys(genomePattern);
      const cachedGenomes = genomeKeys.length;
      
      // Estimate cache size (rough approximation)
      const cacheSize = `~${Math.round(cachedGenomes * 10)}KB`;
      
      return {
        hits,
        misses,
        hitRate,
        totalRequests,
        cachedGenomes,
        cacheSize
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to get cache stats', { error: errorMessage });
      
      return {
        hits: 0,
        misses: 0,
        hitRate: 0,
        totalRequests: 0,
        cachedGenomes: 0,
        cacheSize: '0KB'
      };
    }
  }

  /**
   * Clear all genome caches
   */
  async clearCache(): Promise<void> {
    try {
      const redis = databaseManager.getRedisClient();
      
      const keys = await redis.keys(`${this.keyPrefix}*`);
      
      if (keys.length > 0) {
        await redis.del(keys);
        logger.info('Cleared genome cache', { keysDeleted: keys.length });
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to clear cache', { error: errorMessage });
      throw error;
    }
  }

  /**
   * Get cache configuration
   */
  getCacheInfo(): {
    keyPrefix: string;
    genomeTTL: number;
    queryTTL: number;
    similarityTTL: number;
    maxGenomeSize: number;
  } {
    return {
      keyPrefix: this.keyPrefix,
      genomeTTL: this.genomeTTL,
      queryTTL: this.queryTTL,
      similarityTTL: this.similarityTTL,
      maxGenomeSize: this.maxGenomeSize
    };
  }
}

// Export singleton instance
export const contentGenomeCacheService = new ContentGenomeCacheService();
