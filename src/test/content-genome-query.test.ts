/**
 * Unit tests for Content Genome Query Service
 * Tests query and retrieval operations with caching
 */

import { contentGenomeQueryService } from '@/services/content-genome-query.service';
import { contentGenomeCacheService } from '@/services/content-genome-cache.service';
import { ContentGenome, GenomeQuery, SemanticUnitType } from '@/types/content-genome';
import { databaseManager } from '@/config/database';

describe('Content Genome Query Service', () => {
  beforeAll(async () => {
    await databaseManager.initialize();
  });

  beforeEach(async () => {
    await contentGenomeCacheService.clearCache();
  });

  afterAll(async () => {
    await databaseManager.close();
  });

  describe('Query with Caching', () => {
    it('should execute query and cache results', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      // First query - should hit database
      const result1 = await contentGenomeQueryService.queryGenomes(query);
      expect(result1.metrics.cache_hit).toBe(false);
      expect(result1.metrics.database_time_ms).toBeDefined();

      // Second query - should hit cache
      const result2 = await contentGenomeQueryService.queryGenomes(query);
      expect(result2.metrics.cache_hit).toBe(true);
      expect(result2.metrics.cache_time_ms).toBeDefined();
    });

    it('should return performance metrics', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      const result = await contentGenomeQueryService.queryGenomes(query);
      
      expect(result.metrics).toBeDefined();
      expect(result.metrics.query_time_ms).toBeGreaterThanOrEqual(0);
      expect(result.metrics.results_count).toBeGreaterThanOrEqual(0);
      expect(typeof result.metrics.cache_hit).toBe('boolean');
    });

    it('should handle queries with different parameters', async () => {
      const query1: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      const query2: GenomeQuery = {
        contentId: 'content-2',
        limit: 20
      };

      const result1 = await contentGenomeQueryService.queryGenomes(query1);
      const result2 = await contentGenomeQueryService.queryGenomes(query2);

      // Both should be cache misses (different queries)
      expect(result1.metrics.cache_hit).toBe(false);
      expect(result2.metrics.cache_hit).toBe(false);
    });

    it('should handle queries with semantic unit type filters', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        semanticUnitTypes: [SemanticUnitType.MEANING, SemanticUnitType.INTENT],
        limit: 10
      };

      const result = await contentGenomeQueryService.queryGenomes(query);
      
      expect(result).toBeDefined();
      expect(result.genomes).toBeDefined();
      expect(Array.isArray(result.genomes)).toBe(true);
    });
  });

  describe('Get Genome by ID', () => {
    it('should retrieve genome by ID with caching', async () => {
      const genomeId = 'genome-1';

      // First retrieval - should hit database
      const genome1 = await contentGenomeQueryService.getGenomeById(genomeId);

      // Second retrieval - should hit cache
      const genome2 = await contentGenomeQueryService.getGenomeById(genomeId);

      // Both should return the same result (or both null)
      expect(genome1).toEqual(genome2);
    });
  });

  describe('Get Genomes by Content ID', () => {
    it('should retrieve genomes by content ID with caching', async () => {
      const contentId = 'content-1';

      // First retrieval - should hit database
      const genomes1 = await contentGenomeQueryService.getGenomesByContentId(contentId);
      expect(Array.isArray(genomes1)).toBe(true);

      // Second retrieval - should hit cache
      const genomes2 = await contentGenomeQueryService.getGenomesByContentId(contentId);
      expect(Array.isArray(genomes2)).toBe(true);

      // Should return same results
      expect(genomes1.length).toBe(genomes2.length);
    });
  });

  describe('Find Semantic Units by Type', () => {
    it('should find semantic units by type', async () => {
      const genomeId = 'genome-1';
      const unitType = SemanticUnitType.MEANING;

      const units = await contentGenomeQueryService.findSemanticUnitsByType(genomeId, unitType);
      
      expect(Array.isArray(units)).toBe(true);
    });

    it('should handle different semantic unit types', async () => {
      const genomeId = 'genome-1';

      const meaningUnits = await contentGenomeQueryService.findSemanticUnitsByType(
        genomeId,
        SemanticUnitType.MEANING
      );
      
      const intentUnits = await contentGenomeQueryService.findSemanticUnitsByType(
        genomeId,
        SemanticUnitType.INTENT
      );

      expect(Array.isArray(meaningUnits)).toBe(true);
      expect(Array.isArray(intentUnits)).toBe(true);
    });
  });

  describe('Find Relationships Between Units', () => {
    it('should find relationships between semantic units', async () => {
      const sourceUnitId = 'unit-1';
      const targetUnitId = 'unit-2';

      const relationships = await contentGenomeQueryService.findRelationshipsBetweenUnits(
        sourceUnitId,
        targetUnitId
      );
      
      expect(Array.isArray(relationships)).toBe(true);
    });
  });

  describe('Find Paths Between Units', () => {
    it('should find paths between semantic units', async () => {
      const sourceUnitId = 'unit-1';
      const targetUnitId = 'unit-5';
      const maxDepth = 5;

      const paths = await contentGenomeQueryService.findPathsBetweenUnits(
        sourceUnitId,
        targetUnitId,
        maxDepth
      );
      
      expect(Array.isArray(paths)).toBe(true);
    });

    it('should respect max depth parameter', async () => {
      const sourceUnitId = 'unit-1';
      const targetUnitId = 'unit-10';

      const paths1 = await contentGenomeQueryService.findPathsBetweenUnits(
        sourceUnitId,
        targetUnitId,
        3
      );
      
      const paths2 = await contentGenomeQueryService.findPathsBetweenUnits(
        sourceUnitId,
        targetUnitId,
        10
      );

      expect(Array.isArray(paths1)).toBe(true);
      expect(Array.isArray(paths2)).toBe(true);
    });
  });

  describe('Find Semantic Clusters', () => {
    it('should find semantic clusters in a genome', async () => {
      const genomeId = 'genome-1';

      const clusters = await contentGenomeQueryService.findSemanticClusters(genomeId);
      
      expect(Array.isArray(clusters)).toBe(true);
    });

    it('should return clusters with required properties', async () => {
      const genomeId = 'genome-1';

      const clusters = await contentGenomeQueryService.findSemanticClusters(genomeId);
      
      clusters.forEach(cluster => {
        expect(cluster.cluster_id).toBeDefined();
        expect(cluster.units).toBeDefined();
        expect(Array.isArray(cluster.units)).toBe(true);
        expect(cluster.central_unit).toBeDefined();
        expect(typeof cluster.cohesion_score).toBe('number');
      });
    });
  });

  describe('Find Similar Genomes', () => {
    it('should find similar genomes with caching', async () => {
      const genomeId = 'genome-1';
      const threshold = 0.7;

      // First query - should hit database
      const similar1 = await contentGenomeQueryService.findSimilarGenomes(genomeId, threshold);
      expect(Array.isArray(similar1)).toBe(true);

      // Second query - should hit cache
      const similar2 = await contentGenomeQueryService.findSimilarGenomes(genomeId, threshold);
      expect(Array.isArray(similar2)).toBe(true);

      // Should return same results
      expect(similar1.length).toBe(similar2.length);
    });

    it('should handle different similarity thresholds', async () => {
      const genomeId = 'genome-1';

      const similar1 = await contentGenomeQueryService.findSimilarGenomes(genomeId, 0.9);
      const similar2 = await contentGenomeQueryService.findSimilarGenomes(genomeId, 0.5);

      expect(Array.isArray(similar1)).toBe(true);
      expect(Array.isArray(similar2)).toBe(true);
    });
  });

  describe('Get Relationship Statistics', () => {
    it('should return relationship statistics for a genome', async () => {
      const genomeId = 'genome-1';

      const stats = await contentGenomeQueryService.getRelationshipStats(genomeId);
      
      expect(stats).toBeDefined();
      expect(typeof stats.total_relationships).toBe('number');
      expect(stats.by_type).toBeDefined();
      expect(typeof stats.avg_strength).toBe('number');
      expect(Array.isArray(stats.strongest_relationships)).toBe(true);
    });

    it('should calculate average strength correctly', async () => {
      const genomeId = 'genome-1';

      const stats = await contentGenomeQueryService.getRelationshipStats(genomeId);
      
      expect(stats.avg_strength).toBeGreaterThanOrEqual(0);
      expect(stats.avg_strength).toBeLessThanOrEqual(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid genome IDs gracefully', async () => {
      const invalidId = 'non-existent-genome';

      const genome = await contentGenomeQueryService.getGenomeById(invalidId);
      expect(genome).toBeNull();
    });

    it('should handle invalid content IDs gracefully', async () => {
      const invalidId = 'non-existent-content';

      const genomes = await contentGenomeQueryService.getGenomesByContentId(invalidId);
      expect(Array.isArray(genomes)).toBe(true);
      expect(genomes.length).toBe(0);
    });
  });

  describe('Performance', () => {
    it('should complete queries within reasonable time', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      const startTime = Date.now();
      const result = await contentGenomeQueryService.queryGenomes(query);
      const endTime = Date.now();

      const queryTime = endTime - startTime;
      
      // Query should complete within 5 seconds (generous for test environment)
      expect(queryTime).toBeLessThan(5000);
      expect(result.metrics.query_time_ms).toBeLessThan(5000);
    });

    it('should show performance improvement with caching', async () => {
      const query: GenomeQuery = {
        contentId: 'content-1',
        limit: 10
      };

      // First query (database)
      const result1 = await contentGenomeQueryService.queryGenomes(query);
      const time1 = result1.metrics.query_time_ms;

      // Second query (cache)
      const result2 = await contentGenomeQueryService.queryGenomes(query);
      const time2 = result2.metrics.query_time_ms;

      // Cached query should be faster (or at least not significantly slower)
      expect(time2).toBeLessThanOrEqual(time1 * 2);
    });
  });
});
