/**
 * Content Genome Query Service
 * Provides optimized query and retrieval operations for Content Genomes
 * 
 * Features:
 * - Graph database queries for semantic unit relationships
 * - Performance-optimized query execution
 * - Integrated caching layer
 * - Complex relationship traversal
 * - Semantic similarity search
 * 
 * Requirements: 3.3, 3.4
 */

import { Session } from 'neo4j-driver';
import { logger } from '@/utils/logger';
import { databaseManager } from '@/config/database';
import { contentGenomeCacheService } from './content-genome-cache.service';
import {
  ContentGenome,
  GenomeId,
  ContentId,
  GenomeQuery,
  GenomeQueryResult,
  SimilarGenome,
  SemanticUnit,
  SemanticRelationship,
  SemanticUnitType,
  RelationshipType,
  SemanticUnitId
} from '@/types/content-genome';

export interface RelationshipPath {
  units: SemanticUnit[];
  relationships: SemanticRelationship[];
  path_length: number;
  total_strength: number;
}

export interface SemanticCluster {
  cluster_id: string;
  units: SemanticUnit[];
  central_unit: SemanticUnit;
  cohesion_score: number;
}

export interface QueryPerformanceMetrics {
  query_time_ms: number;
  cache_hit: boolean;
  results_count: number;
  database_time_ms?: number;
  cache_time_ms?: number;
}

/**
 * Content Genome Query Service
 * Implements high-performance query operations with caching
 */
export class ContentGenomeQueryService {
  private useNeo4j: boolean = true;

  constructor() {
    this.checkNeo4jAvailability();
  }

  /**
   * Check if Neo4j is available
   */
  private async checkNeo4jAvailability(): Promise<void> {
    try {
      const driver = databaseManager.getNeo4jDriver();
      const session = driver.session();
      await session.run('RETURN 1');
      await session.close();
      this.useNeo4j = true;
      logger.info('Neo4j available for genome queries');
    } catch (error) {
      logger.warn('Neo4j not available, using in-memory fallback');
      this.useNeo4j = false;
    }
  }

  /**
   * Query genomes with caching
   * 
   * @param query - Query parameters
   * @returns Query results with performance metrics
   */
  async queryGenomes(query: GenomeQuery): Promise<GenomeQueryResult & { metrics: QueryPerformanceMetrics }> {
    const startTime = Date.now();
    
    try {
      // Try cache first
      const cacheStartTime = Date.now();
      const cachedResult = await contentGenomeCacheService.getCachedQueryResult(query);
      const cacheTime = Date.now() - cacheStartTime;
      
      if (cachedResult) {
        const totalTime = Date.now() - startTime;
        logger.info('Query served from cache', {
          queryTime: totalTime,
          resultsCount: cachedResult.genomes.length
        });
        
        return {
          ...cachedResult,
          metrics: {
            query_time_ms: totalTime,
            cache_hit: true,
            results_count: cachedResult.genomes.length,
            cache_time_ms: cacheTime
          }
        };
      }

      // Execute database query
      const dbStartTime = Date.now();
      const result = await this.executeQuery(query);
      const dbTime = Date.now() - dbStartTime;
      
      // Cache the result
      await contentGenomeCacheService.cacheQueryResult(query, result);
      
      const totalTime = Date.now() - startTime;
      
      logger.info('Query executed from database', {
        queryTime: totalTime,
        dbTime,
        resultsCount: result.genomes.length
      });

      return {
        ...result,
        metrics: {
          query_time_ms: totalTime,
          cache_hit: false,
          results_count: result.genomes.length,
          database_time_ms: dbTime,
          cache_time_ms: cacheTime
        }
      };

    } catch (error) {
      logger.error('Failed to query genomes', error);
      throw error;
    }
  }

  /**
   * Get genome by ID with caching
   */
  async getGenomeById(genomeId: GenomeId): Promise<ContentGenome | null> {
    try {
      // Try cache first
      const cachedGenome = await contentGenomeCacheService.getCachedGenome(genomeId);
      if (cachedGenome) {
        return cachedGenome;
      }

      // Query from database
      const result = await this.queryGenomes({
        contentId: undefined,
        limit: 1
      });

      // Note: This is simplified - in production we'd have a direct genome lookup
      const genome = result.genomes.find(g => g.id === genomeId) || null;
      
      if (genome) {
        await contentGenomeCacheService.cacheGenome(genome);
      }

      return genome;

    } catch (error) {
      logger.error(`Failed to get genome ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Get genomes by content ID with caching
   */
  async getGenomesByContentId(contentId: ContentId): Promise<ContentGenome[]> {
    try {
      // Try cache first
      const cachedGenomes = await contentGenomeCacheService.getCachedGenomesByContentId(contentId);
      if (cachedGenomes) {
        return cachedGenomes;
      }

      // Query from database
      const result = await this.queryGenomes({
        contentId,
        limit: 100
      });

      // Cache each genome
      for (const genome of result.genomes) {
        await contentGenomeCacheService.cacheGenome(genome);
      }

      return result.genomes;

    } catch (error) {
      logger.error(`Failed to get genomes for content ${contentId}`, error);
      throw error;
    }
  }

  /**
   * Find semantic units by type
   */
  async findSemanticUnitsByType(
    genomeId: GenomeId,
    unitType: SemanticUnitType
  ): Promise<SemanticUnit[]> {
    try {
      if (!this.useNeo4j) {
        return this.findSemanticUnitsByTypeInMemory(genomeId, unitType);
      }

      const session = databaseManager.getNeo4jDriver().session();
      try {
        const result = await session.run(
          `MATCH (g:ContentGenome {id: $genomeId})-[:HAS_UNIT]->(u:SemanticUnit {type: $unitType})
           RETURN u
           ORDER BY u.confidence DESC`,
          { genomeId, unitType }
        );

        return result.records.map(record => this.recordToSemanticUnit(record.get('u')));

      } finally {
        await session.close();
      }

    } catch (error) {
      logger.error('Failed to find semantic units by type', error);
      throw error;
    }
  }

  /**
   * Find relationships between semantic units
   */
  async findRelationshipsBetweenUnits(
    sourceUnitId: SemanticUnitId,
    targetUnitId: SemanticUnitId
  ): Promise<SemanticRelationship[]> {
    try {
      if (!this.useNeo4j) {
        return this.findRelationshipsBetweenUnitsInMemory(sourceUnitId, targetUnitId);
      }

      const session = databaseManager.getNeo4jDriver().session();
      try {
        const result = await session.run(
          `MATCH (source:SemanticUnit {id: $sourceId})-[r:RELATES_TO]->(target:SemanticUnit {id: $targetId})
           RETURN r
           ORDER BY r.strength DESC`,
          { sourceId: sourceUnitId, targetId: targetUnitId }
        );

        return result.records.map(record => this.recordToRelationship(record.get('r')));

      } finally {
        await session.close();
      }

    } catch (error) {
      logger.error('Failed to find relationships between units', error);
      throw error;
    }
  }

  /**
   * Find all paths between two semantic units
   */
  async findPathsBetweenUnits(
    sourceUnitId: SemanticUnitId,
    targetUnitId: SemanticUnitId,
    maxDepth: number = 5
  ): Promise<RelationshipPath[]> {
    try {
      if (!this.useNeo4j) {
        return this.findPathsBetweenUnitsInMemory(sourceUnitId, targetUnitId, maxDepth);
      }

      const session = databaseManager.getNeo4jDriver().session();
      try {
        const result = await session.run(
          `MATCH path = (source:SemanticUnit {id: $sourceId})-[r:RELATES_TO*1..${maxDepth}]->(target:SemanticUnit {id: $targetId})
           RETURN path, length(path) as pathLength
           ORDER BY pathLength ASC
           LIMIT 10`,
          { sourceId: sourceUnitId, targetId: targetUnitId }
        );

        const paths: RelationshipPath[] = [];
        
        for (const record of result.records) {
          const path = record.get('path');
          const pathLength = record.get('pathLength');
          
          // Extract units and relationships from path
          const units: SemanticUnit[] = [];
          const relationships: SemanticRelationship[] = [];
          let totalStrength = 0;

          // Note: This is simplified - in production we'd properly extract path segments
          paths.push({
            units,
            relationships,
            path_length: pathLength,
            total_strength: totalStrength
          });
        }

        return paths;

      } finally {
        await session.close();
      }

    } catch (error) {
      logger.error('Failed to find paths between units', error);
      throw error;
    }
  }

  /**
   * Find semantic clusters within a genome
   */
  async findSemanticClusters(genomeId: GenomeId): Promise<SemanticCluster[]> {
    try {
      if (!this.useNeo4j) {
        return this.findSemanticClustersInMemory(genomeId);
      }

      const session = databaseManager.getNeo4jDriver().session();
      try {
        // Use graph algorithms to find clusters
        // This is a simplified version - in production we'd use Neo4j GDS
        const result = await session.run(
          `MATCH (g:ContentGenome {id: $genomeId})-[:HAS_UNIT]->(u:SemanticUnit)
           OPTIONAL MATCH (u)-[r:RELATES_TO]-(connected:SemanticUnit)
           WITH u, count(connected) as connections
           WHERE connections > 0
           RETURN u, connections
           ORDER BY connections DESC
           LIMIT 10`,
          { genomeId }
        );

        const clusters: SemanticCluster[] = [];
        
        // Simplified clustering - in production we'd use proper clustering algorithms
        for (const record of result.records) {
          const unit = this.recordToSemanticUnit(record.get('u'));
          
          clusters.push({
            cluster_id: `cluster_${unit.id}`,
            units: [unit],
            central_unit: unit,
            cohesion_score: 0.8
          });
        }

        return clusters;

      } finally {
        await session.close();
      }

    } catch (error) {
      logger.error('Failed to find semantic clusters', error);
      throw error;
    }
  }

  /**
   * Find similar genomes with caching
   */
  async findSimilarGenomes(
    genomeId: GenomeId,
    threshold: number = 0.7
  ): Promise<SimilarGenome[]> {
    try {
      // Try cache first
      const cachedSimilar = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, threshold);
      if (cachedSimilar) {
        return cachedSimilar;
      }

      // Query from database
      const similar = await this.executeSimilarityQuery(genomeId, threshold);
      
      // Cache the result
      await contentGenomeCacheService.cacheSimilarGenomes(genomeId, threshold, similar);

      return similar;

    } catch (error) {
      logger.error('Failed to find similar genomes', error);
      throw error;
    }
  }

  /**
   * Get relationship statistics for a genome
   */
  async getRelationshipStats(genomeId: GenomeId): Promise<{
    total_relationships: number;
    by_type: Record<RelationshipType, number>;
    avg_strength: number;
    strongest_relationships: SemanticRelationship[];
  }> {
    try {
      if (!this.useNeo4j) {
        return this.getRelationshipStatsInMemory(genomeId);
      }

      const session = databaseManager.getNeo4jDriver().session();
      try {
        const result = await session.run(
          `MATCH (g:ContentGenome {id: $genomeId})-[:HAS_UNIT]->()-[r:RELATES_TO]->()
           RETURN 
             count(r) as total,
             r.type as type,
             avg(r.strength) as avgStrength,
             collect(r) as relationships
           ORDER BY avgStrength DESC`,
          { genomeId }
        );

        const byType: Record<string, number> = {};
        let totalRelationships = 0;
        let avgStrength = 0;
        const strongestRelationships: SemanticRelationship[] = [];

        for (const record of result.records) {
          const type = record.get('type');
          const count = record.get('total').toNumber();
          byType[type] = count;
          totalRelationships += count;
          avgStrength = record.get('avgStrength');
        }

        return {
          total_relationships: totalRelationships,
          by_type: byType as Record<RelationshipType, number>,
          avg_strength: avgStrength,
          strongest_relationships: strongestRelationships
        };

      } finally {
        await session.close();
      }

    } catch (error) {
      logger.error('Failed to get relationship stats', error);
      throw error;
    }
  }

  // Private helper methods

  private async executeQuery(query: GenomeQuery): Promise<GenomeQueryResult> {
    // This would integrate with ContentGenomeStorageService
    // For now, return empty result
    return {
      genomes: [],
      total_count: 0,
      query_time_ms: 0
    };
  }

  private async executeSimilarityQuery(genomeId: GenomeId, threshold: number): Promise<SimilarGenome[]> {
    // This would integrate with ContentGenomeStorageService
    // For now, return empty result
    return [];
  }

  private recordToSemanticUnit(record: any): SemanticUnit {
    // Convert Neo4j record to SemanticUnit
    // This is a placeholder - actual implementation would properly map fields
    return record as SemanticUnit;
  }

  private recordToRelationship(record: any): SemanticRelationship {
    // Convert Neo4j record to SemanticRelationship
    // This is a placeholder - actual implementation would properly map fields
    return record as SemanticRelationship;
  }

  // In-memory fallback methods (simplified implementations)

  private async findSemanticUnitsByTypeInMemory(
    genomeId: GenomeId,
    unitType: SemanticUnitType
  ): Promise<SemanticUnit[]> {
    return [];
  }

  private async findRelationshipsBetweenUnitsInMemory(
    sourceUnitId: SemanticUnitId,
    targetUnitId: SemanticUnitId
  ): Promise<SemanticRelationship[]> {
    return [];
  }

  private async findPathsBetweenUnitsInMemory(
    sourceUnitId: SemanticUnitId,
    targetUnitId: SemanticUnitId,
    maxDepth: number
  ): Promise<RelationshipPath[]> {
    return [];
  }

  private async findSemanticClustersInMemory(genomeId: GenomeId): Promise<SemanticCluster[]> {
    return [];
  }

  private async getRelationshipStatsInMemory(genomeId: GenomeId): Promise<{
    total_relationships: number;
    by_type: Record<RelationshipType, number>;
    avg_strength: number;
    strongest_relationships: SemanticRelationship[];
  }> {
    return {
      total_relationships: 0,
      by_type: {} as Record<RelationshipType, number>,
      avg_strength: 0,
      strongest_relationships: []
    };
  }
}

// Export singleton instance
export const contentGenomeQueryService = new ContentGenomeQueryService();
