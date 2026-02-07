/**
 * Unit tests for Content Genome Cache Service
 * Tests caching functionality for genome query and retrieval
 */

import { contentGenomeCacheService } from '@/services/content-genome-cache.service';
import { ContentGenome, GenomeQuery, GenomeQueryResult, SimilarGenome, SemanticUnitType, RelationshipType } from '@/types/content-genome';
import { databaseManager } from '@/config/database';

describe('Content Genome Cache Service', () => {
  beforeAll(async () => {
    await databaseManager.initialize();
  });

  beforeEach(async () => {
    await contentGenomeCacheService.clearCache();
  });

  afterAll(async () => {
    await databaseManager.close();
  });

  describe('Genome Caching', () => {
    it('should cache and retrieve a genome', async () => {
      const genome: ContentGenome = {
        id: 'genome-1',
        contentId: 'content-1',
        semanticUnits: [],
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 100,
          complexity_score: 0.5,
          quality_score: 0.8,
          processing_time_ms: 100
        }
      };

      // Should return null for uncached genome
      const uncached = await contentGenomeCacheService.getCachedGenome('genome-1');
      expect(uncached).toBeNull();

      // Cache the genome
      await contentGenomeCacheService.cacheGenome(genome);

      // Should retrieve cached genome
      const cached = await contentGenomeCacheService.getCachedGenome('genome-1');
      expect(cached).not.toBeNull();
      expect(cached?.id).toBe('genome-1');
      expect(cached?.contentId).toBe('content-1');
      expect(cached?.metadata.word_count).toBe(100);
    });

    it('should not cache genomes that are too large', async () => {
      const largeGenome: ContentGenome = {
        id: 'genome-large',
        contentId: 'content-large',
        semanticUnits: Array(1000).fill(null).map((_, i) => ({
          id: `unit-${i}`,
          type: SemanticUnitType.MEANING,
          content: 'A'.repeat(1000), // Large content
          meaning: {
            concepts: [],
            intent: { primary: 'inform' as any, confidence: 0.8, indicators: [] },
            emotion: { sentiment: 'neutral' as any, intensity: 0.5, tone: 'neutral', urgency: 'low' as any },
            context: { domain: 'test', audience: 'general', formality: 'formal' as any }
          },
          confidence: 0.8,
          position: { start: 0, end: 100 },
          relationships: []
        })),
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 10000,
          complexity_score: 0.9,
          quality_score: 0.8,
          processing_time_ms: 1000
        }
      };

      await contentGenomeCacheService.cacheGenome(largeGenome);

      // Should not be cached due to size
      const cached = await contentGenomeCacheService.getCachedGenome('genome-large');
      expect(cached).toBeNull();
    });

    it('should cache genomes by content ID', async () => {
      const genome1: ContentGenome = {
        id: 'genome-1',
        contentId: 'content-shared',
        semanticUnits: [],
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 100,
          complexity_score: 0.5,
          quality_score: 0.8,
          processing_time_ms: 100
        }
      };

      const genome2: ContentGenome = {
        ...genome1,
        id: 'genome-2',
        version: 2
      };

      await contentGenomeCacheService.cacheGenome(genome1);
      await contentGenomeCacheService.cacheGenome(genome2);

      const genomes = await contentGenomeCacheService.getCachedGenomesByContentId('content-shared');
      expect(genomes).not.toBeNull();
      expect(genomes?.length).toBe(2);
    });
  });

  describe('Query Result Caching', () => {
    it('should cache and retrieve query results', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      const result: GenomeQueryResult = {
        genomes: [],
        total_count: 0,
        query_time_ms: 50
      };

      // Should return null for uncached query
      const uncached = await contentGenomeCacheService.getCachedQueryResult(query);
      expect(uncached).toBeNull();

      // Cache the result
      await contentGenomeCacheService.cacheQueryResult(query, result);

      // Should retrieve cached result
      const cached = await contentGenomeCacheService.getCachedQueryResult(query);
      expect(cached).not.toBeNull();
      expect(cached?.total_count).toBe(0);
    });

    it('should generate consistent cache keys for equivalent queries', async () => {
      const query1: GenomeQuery = {
        contentId: 'content-1',
        semanticUnitTypes: [SemanticUnitType.MEANING, SemanticUnitType.INTENT],
        limit: 10
      };

      const query2: GenomeQuery = {
        contentId: 'content-1',
        semanticUnitTypes: [SemanticUnitType.INTENT, SemanticUnitType.MEANING], // Different order
        limit: 10
      };

      const result: GenomeQueryResult = {
        genomes: [],
        total_count: 5,
        query_time_ms: 50
      };

      await contentGenomeCacheService.cacheQueryResult(query1, result);

      // Should retrieve with different order
      const cached = await contentGenomeCacheService.getCachedQueryResult(query2);
      expect(cached).not.toBeNull();
      expect(cached?.total_count).toBe(5);
    });
  });

  describe('Similarity Result Caching', () => {
    it('should cache and retrieve similarity results', async () => {
      const genomeId = 'genome-1';
      const threshold = 0.7;
      const similar: SimilarGenome[] = [
        {
          genomeId: 'genome-2',
          similarity_score: 0.85,
          matching_units: ['unit-1', 'unit-2'],
          common_relationships: ['rel-1']
        }
      ];

      // Should return null for uncached similarity
      const uncached = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, threshold);
      expect(uncached).toBeNull();

      // Cache the result
      await contentGenomeCacheService.cacheSimilarGenomes(genomeId, threshold, similar);

      // Should retrieve cached result
      const cached = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, threshold);
      expect(cached).not.toBeNull();
      expect(cached?.length).toBe(1);
      expect(cached?.[0].similarity_score).toBe(0.85);
    });

    it('should cache different thresholds separately', async () => {
      const genomeId = 'genome-1';
      
      const similar1: SimilarGenome[] = [
        { genomeId: 'genome-2', similarity_score: 0.85, matching_units: [], common_relationships: [] }
      ];
      
      const similar2: SimilarGenome[] = [
        { genomeId: 'genome-2', similarity_score: 0.85, matching_units: [], common_relationships: [] },
        { genomeId: 'genome-3', similarity_score: 0.65, matching_units: [], common_relationships: [] }
      ];

      await contentGenomeCacheService.cacheSimilarGenomes(genomeId, 0.8, similar1);
      await contentGenomeCacheService.cacheSimilarGenomes(genomeId, 0.6, similar2);

      const cached1 = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, 0.8);
      const cached2 = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, 0.6);

      expect(cached1?.length).toBe(1);
      expect(cached2?.length).toBe(2);
    });
  });

  describe('Cache Invalidation', () => {
    it('should invalidate genome cache', async () => {
      const genome: ContentGenome = {
        id: 'genome-1',
        contentId: 'content-1',
        semanticUnits: [],
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 100,
          complexity_score: 0.5,
          quality_score: 0.8,
          processing_time_ms: 100
        }
      };

      await contentGenomeCacheService.cacheGenome(genome);
      
      let cached = await contentGenomeCacheService.getCachedGenome('genome-1');
      expect(cached).not.toBeNull();

      await contentGenomeCacheService.invalidateGenome('genome-1');

      cached = await contentGenomeCacheService.getCachedGenome('genome-1');
      expect(cached).toBeNull();
    });

    it('should invalidate query caches', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      const result: GenomeQueryResult = {
        genomes: [],
        total_count: 0,
        query_time_ms: 50
      };

      await contentGenomeCacheService.cacheQueryResult(query, result);
      
      let cached = await contentGenomeCacheService.getCachedQueryResult(query);
      expect(cached).not.toBeNull();

      await contentGenomeCacheService.invalidateQueryCaches();

      cached = await contentGenomeCacheService.getCachedQueryResult(query);
      expect(cached).toBeNull();
    });
  });

  describe('Cache Statistics', () => {
    it('should track cache hits and misses', async () => {
      const genome: ContentGenome = {
        id: 'genome-1',
        contentId: 'content-1',
        semanticUnits: [],
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 100,
          complexity_score: 0.5,
          quality_score: 0.8,
          processing_time_ms: 100
        }
      };

      // Clear stats
      await contentGenomeCacheService.clearCache();

      // Miss
      await contentGenomeCacheService.getCachedGenome('genome-1');

      // Cache and hit
      await contentGenomeCacheService.cacheGenome(genome);
      await contentGenomeCacheService.getCachedGenome('genome-1');
      await contentGenomeCacheService.getCachedGenome('genome-1');

      const stats = await contentGenomeCacheService.getCacheStats();
      expect(stats.hits).toBeGreaterThan(0);
      expect(stats.misses).toBeGreaterThan(0);
      expect(stats.totalRequests).toBe(stats.hits + stats.misses);
    });

    it('should calculate hit rate correctly', async () => {
      await contentGenomeCacheService.clearCache();

      const genome: ContentGenome = {
        id: 'genome-1',
        contentId: 'content-1',
        semanticUnits: [],
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: 100,
          complexity_score: 0.5,
          quality_score: 0.8,
          processing_time_ms: 100
        }
      };

      await contentGenomeCacheService.cacheGenome(genome);

      // 3 hits
      await contentGenomeCacheService.getCachedGenome('genome-1');
      await contentGenomeCacheService.getCachedGenome('genome-1');
      await contentGenomeCacheService.getCachedGenome('genome-1');

      // 1 miss
      await contentGenomeCacheService.getCachedGenome('genome-2');

      const stats = await contentGenomeCacheService.getCacheStats();
      expect(stats.hitRate).toBeCloseTo(0.75, 2); // 3/4 = 0.75
    });
  });

  describe('Cache Configuration', () => {
    it('should return cache configuration', () => {
      const config = contentGenomeCacheService.getCacheInfo();
      
      expect(config.keyPrefix).toBeDefined();
      expect(config.genomeTTL).toBeGreaterThan(0);
      expect(config.queryTTL).toBeGreaterThan(0);
      expect(config.similarityTTL).toBeGreaterThan(0);
      expect(config.maxGenomeSize).toBeGreaterThan(0);
    });
  });
});
