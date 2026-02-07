/**
 * Content Genome Storage Service
 * Handles persistence and retrieval of Content Genome data
 * 
 * Features:
 * - Store and retrieve Content Genomes
 * - Support complex graph queries
 * - High-performance semantic search
 * - Maintain data consistency and integrity
 * - Query performance optimization
 * 
 * Requirements: 3.2, 3.3, 3.4
 */

import neo4j, { Driver, Session } from 'neo4j-driver';
import { logger } from '@/utils/logger';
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
  RelationshipType
} from '@/types/content-genome';

export class ContentGenomeStorageService {
  private driver: Driver | null = null;
  private useInMemory: boolean = false;
  
  // In-memory fallback storage
  private inMemoryGenomes: Map<GenomeId, ContentGenome> = new Map();
  private inMemoryContentIndex: Map<ContentId, GenomeId[]> = new Map();

  constructor() {
    this.initializeDriver();
  }

  /**
   * Initialize Neo4j driver
   */
  private initializeDriver(): void {
    try {
      const neo4jUri = process.env.NEO4J_URI || 'bolt://localhost:7687';
      const neo4jUser = process.env.NEO4J_USER || 'neo4j';
      const neo4jPassword = process.env.NEO4J_PASSWORD || 'password';

      this.driver = neo4j.driver(
        neo4jUri,
        neo4j.auth.basic(neo4jUser, neo4jPassword)
      );

      logger.info('Neo4j driver initialized', { uri: neo4jUri });
      
      // Test the connection
      this.testConnection();
    } catch (error) {
      logger.warn('Failed to initialize Neo4j driver, using in-memory storage', error);
      this.useInMemory = true;
    }
  }

  /**
   * Test Neo4j connection and fall back to in-memory if unavailable
   */
  private async testConnection(): Promise<void> {
    if (!this.driver) {
      this.useInMemory = true;
      return;
    }

    try {
      const session = this.driver.session();
      await session.run('RETURN 1');
      await session.close();
      logger.info('Neo4j connection verified');
    } catch (error) {
      logger.warn('Neo4j connection failed, falling back to in-memory storage', error);
      this.useInMemory = true;
      if (this.driver) {
        await this.driver.close();
        this.driver = null;
      }
    }
  }

  /**
   * Store a Content Genome
   * 
   * @param genome - The Content Genome to store
   * @returns The stored genome ID
   */
  async storeGenome(genome: ContentGenome): Promise<GenomeId> {
    const startTime = Date.now();

    try {
      if (this.useInMemory || !this.driver) {
        return await this.storeGenomeInMemory(genome);
      }

      let session: Session | null = null;
      try {
        session = this.driver.session();
        await this.storeGenomeInNeo4j(session, genome);
        
        // Cache the genome for fast retrieval
        await contentGenomeCacheService.cacheGenome(genome);
        
        logger.info(`Content Genome stored in Neo4j`, {
          genomeId: genome.id,
          queryTime: Date.now() - startTime
        });
        return genome.id;
      } catch (error: any) {
        // If Neo4j fails, fall back to in-memory
        if (error.name === 'Neo4jError' || (error.code && (error.code.startsWith('Neo') || error.code === 'ServiceUnavailable'))) {
          logger.warn('Neo4j operation failed, falling back to in-memory storage', error);
          this.useInMemory = true;
          return await this.storeGenomeInMemory(genome);
        }
        throw error;
      } finally {
        if (session) {
          await session.close();
        }
      }
    } catch (error) {
      logger.error(`Failed to store Content Genome ${genome.id}`, error);
      throw error;
    }
  }

  /**
   * Query Content Genomes
   * 
   * @param query - The query parameters
   * @returns Query results with matching genomes
   */
  async queryGenome(query: GenomeQuery): Promise<GenomeQueryResult> {
    const startTime = Date.now();

    try {
      // Try cache first for better performance
      const cachedResult = await contentGenomeCacheService.getCachedQueryResult(query);
      if (cachedResult) {
        const queryTime = Date.now() - startTime;
        logger.info('Query served from cache', {
          resultsCount: cachedResult.genomes.length,
          queryTime
        });
        return {
          ...cachedResult,
          query_time_ms: queryTime
        };
      }

      if (this.useInMemory || !this.driver) {
        const result = await this.queryGenomeInMemory(query);
        // Cache the result for future queries
        await contentGenomeCacheService.cacheQueryResult(query, result);
        return result;
      }

      let session: Session | null = null;
      try {
        session = this.driver.session();
        const result = await this.queryGenomeInNeo4j(session, query);
        const queryTime = Date.now() - startTime;
        
        // Cache the result for future queries
        await contentGenomeCacheService.cacheQueryResult(query, result);
        
        logger.info(`Content Genome query completed`, {
          resultsCount: result.genomes.length,
          queryTime
        });

        return {
          ...result,
          query_time_ms: queryTime
        };
      } catch (error: any) {
        // If Neo4j fails, fall back to in-memory
        if (error.name === 'Neo4jError' || (error.code && (error.code.startsWith('Neo') || error.code === 'ServiceUnavailable'))) {
          logger.warn('Neo4j query failed, falling back to in-memory storage', error);
          this.useInMemory = true;
          const result = await this.queryGenomeInMemory(query);
          // Cache the result for future queries
          await contentGenomeCacheService.cacheQueryResult(query, result);
          return result;
        }
        throw error;
      } finally {
        if (session) {
          await session.close();
        }
      }
    } catch (error) {
      logger.error('Failed to query Content Genome', error);
      throw error;
    }
  }

  /**
   * Update a Content Genome
   * 
   * @param genomeId - The ID of the genome to update
   * @param updates - The updates to apply
   */
  async updateGenome(genomeId: GenomeId, genome: ContentGenome): Promise<void> {
    try {
      if (this.useInMemory || !this.driver) {
        this.inMemoryGenomes.set(genomeId, genome);
        // Invalidate cache after update
        await contentGenomeCacheService.invalidateGenome(genomeId);
        return;
      }

      const session = this.driver.session();
      try {
        await this.updateGenomeInNeo4j(session, genome);
        
        // Invalidate cache after update
        await contentGenomeCacheService.invalidateGenome(genomeId);
        
        logger.info(`Content Genome updated in Neo4j`, { genomeId });
      } finally {
        await session.close();
      }
    } catch (error) {
      logger.error(`Failed to update Content Genome ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Find similar genomes based on semantic similarity
   * 
   * @param genomeId - The reference genome ID
   * @param threshold - Similarity threshold (0-1)
   * @returns Array of similar genomes
   */
  async findSimilarGenomes(genomeId: GenomeId, threshold: number): Promise<SimilarGenome[]> {
    try {
      // Try cache first
      const cachedSimilar = await contentGenomeCacheService.getCachedSimilarGenomes(genomeId, threshold);
      if (cachedSimilar) {
        logger.info('Similar genomes served from cache', {
          genomeId,
          similarCount: cachedSimilar.length
        });
        return cachedSimilar;
      }

      if (this.useInMemory || !this.driver) {
        return await this.findSimilarGenomesInMemory(genomeId, threshold);
      }

      const session = this.driver.session();
      try {
        const similar = await this.findSimilarGenomesInNeo4j(session, genomeId, threshold);
        
        // Cache the result
        await contentGenomeCacheService.cacheSimilarGenomes(genomeId, threshold, similar);
        
        logger.info(`Found similar genomes`, {
          genomeId,
          similarCount: similar.length,
          threshold
        });
        return similar;
      } finally {
        await session.close();
      }
    } catch (error) {
      logger.error(`Failed to find similar genomes for ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Delete a Content Genome
   * 
   * @param genomeId - The ID of the genome to delete
   */
  async deleteGenome(genomeId: GenomeId): Promise<void> {
    try {
      // Invalidate cache first
      await contentGenomeCacheService.invalidateGenome(genomeId);

      if (this.useInMemory || !this.driver) {
        const genome = this.inMemoryGenomes.get(genomeId);
        if (genome) {
          this.inMemoryGenomes.delete(genomeId);
          
          // Update content index
          const genomeIds = this.inMemoryContentIndex.get(genome.contentId) || [];
          const updated = genomeIds.filter(id => id !== genomeId);
          if (updated.length > 0) {
            this.inMemoryContentIndex.set(genome.contentId, updated);
          } else {
            this.inMemoryContentIndex.delete(genome.contentId);
          }
        }
        return;
      }

      const session = this.driver.session();
      try {
        await session.run(
          'MATCH (g:ContentGenome {id: $genomeId}) DETACH DELETE g',
          { genomeId }
        );
        logger.info(`Content Genome deleted from Neo4j`, { genomeId });
      } finally {
        await session.close();
      }
    } catch (error) {
      logger.error(`Failed to delete Content Genome ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Close the database connection
   */
  async close(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      logger.info('Neo4j driver closed');
    }
  }

  // Private methods for Neo4j operations

  private async storeGenomeInNeo4j(session: Session, genome: ContentGenome): Promise<void> {
    // Create the genome node
    await session.run(
      `CREATE (g:ContentGenome {
        id: $id,
        contentId: $contentId,
        version: $version,
        created_at: datetime($created_at),
        updated_at: datetime($updated_at),
        language: $language,
        word_count: $word_count,
        complexity_score: $complexity_score,
        quality_score: $quality_score,
        processing_time_ms: $processing_time_ms
      })`,
      {
        id: genome.id,
        contentId: genome.contentId,
        version: genome.version,
        created_at: genome.created_at.toISOString(),
        updated_at: genome.updated_at.toISOString(),
        language: genome.metadata.language,
        word_count: genome.metadata.word_count,
        complexity_score: genome.metadata.complexity_score,
        quality_score: genome.metadata.quality_score,
        processing_time_ms: genome.metadata.processing_time_ms
      }
    );

    // Create semantic unit nodes
    for (const unit of genome.semanticUnits) {
      await session.run(
        `MATCH (g:ContentGenome {id: $genomeId})
         CREATE (u:SemanticUnit {
           id: $id,
           type: $type,
           content: $content,
           confidence: $confidence,
           position_start: $position_start,
           position_end: $position_end
         })
         CREATE (g)-[:HAS_UNIT]->(u)`,
        {
          genomeId: genome.id,
          id: unit.id,
          type: unit.type,
          content: unit.content,
          confidence: unit.confidence,
          position_start: unit.position.start,
          position_end: unit.position.end
        }
      );
    }

    // Create relationships between semantic units
    for (const relationship of genome.relationships) {
      await session.run(
        `MATCH (source:SemanticUnit {id: $sourceId})
         MATCH (target:SemanticUnit {id: $targetId})
         CREATE (source)-[r:RELATES_TO {
           id: $id,
           type: $type,
           strength: $strength,
           confidence: $confidence
         }]->(target)`,
        {
          sourceId: relationship.sourceUnitId,
          targetId: relationship.targetUnitId,
          id: relationship.id,
          type: relationship.relationshipType,
          strength: relationship.strength,
          confidence: relationship.metadata.confidence
        }
      );
    }
  }

  private async queryGenomeInNeo4j(session: Session, query: GenomeQuery): Promise<GenomeQueryResult> {
    let cypher = 'MATCH (g:ContentGenome)';
    const params: any = {};

    // Build WHERE clause
    const conditions: string[] = [];
    
    if (query.contentId) {
      conditions.push('g.contentId = $contentId');
      params.contentId = query.contentId;
    }

    if (conditions.length > 0) {
      cypher += ' WHERE ' + conditions.join(' AND ');
    }

    cypher += ' RETURN g';

    if (query.limit) {
      cypher += ' LIMIT $limit';
      params.limit = query.limit;
    }

    if (query.offset) {
      cypher += ' SKIP $offset';
      params.offset = query.offset;
    }

    const result = await session.run(cypher, params);
    
    // Note: This is a simplified implementation
    // In production, we would reconstruct full ContentGenome objects from Neo4j
    const genomes: ContentGenome[] = [];
    
    return {
      genomes,
      total_count: result.records.length,
      query_time_ms: 0 // Will be set by caller
    };
  }

  private async updateGenomeInNeo4j(session: Session, genome: ContentGenome): Promise<void> {
    await session.run(
      `MATCH (g:ContentGenome {id: $id})
       SET g.version = $version,
           g.updated_at = datetime($updated_at),
           g.complexity_score = $complexity_score,
           g.quality_score = $quality_score`,
      {
        id: genome.id,
        version: genome.version,
        updated_at: genome.updated_at.toISOString(),
        complexity_score: genome.metadata.complexity_score,
        quality_score: genome.metadata.quality_score
      }
    );
  }

  private async findSimilarGenomesInNeo4j(
    session: Session,
    genomeId: GenomeId,
    threshold: number
  ): Promise<SimilarGenome[]> {
    // Simplified similarity query
    // In production, this would use more sophisticated similarity algorithms
    const result = await session.run(
      `MATCH (g1:ContentGenome {id: $genomeId})-[:HAS_UNIT]->(u1:SemanticUnit)
       MATCH (g2:ContentGenome)-[:HAS_UNIT]->(u2:SemanticUnit)
       WHERE g1.id <> g2.id AND u1.type = u2.type
       WITH g2, count(DISTINCT u2) as commonUnits
       WHERE commonUnits > 0
       RETURN g2.id as genomeId, commonUnits
       ORDER BY commonUnits DESC
       LIMIT 10`,
      { genomeId }
    );

    return result.records.map(record => ({
      genomeId: record.get('genomeId'),
      similarity_score: 0.5, // Simplified
      matching_units: [],
      common_relationships: []
    }));
  }

  // Private methods for in-memory operations

  private async storeGenomeInMemory(genome: ContentGenome): Promise<GenomeId> {
    this.inMemoryGenomes.set(genome.id, genome);
    
    // Update content index
    const genomeIds = this.inMemoryContentIndex.get(genome.contentId) || [];
    genomeIds.push(genome.id);
    this.inMemoryContentIndex.set(genome.contentId, genomeIds);
    
    // Cache the genome
    await contentGenomeCacheService.cacheGenome(genome);
    
    logger.info(`Content Genome stored in memory`, { genomeId: genome.id });
    return genome.id;
  }

  private async queryGenomeInMemory(query: GenomeQuery): Promise<GenomeQueryResult> {
    const startTime = Date.now();
    
    let genomes = Array.from(this.inMemoryGenomes.values());

    // Apply filters
    if (query.contentId) {
      genomes = genomes.filter(g => g.contentId === query.contentId);
    }

    if (query.semanticUnitTypes && query.semanticUnitTypes.length > 0) {
      genomes = genomes.filter(g => 
        g.semanticUnits.some(u => query.semanticUnitTypes!.includes(u.type))
      );
    }

    if (query.relationshipTypes && query.relationshipTypes.length > 0) {
      genomes = genomes.filter(g =>
        g.relationships.some(r => query.relationshipTypes!.includes(r.relationshipType))
      );
    }

    if (query.confidenceThreshold !== undefined) {
      genomes = genomes.filter(g =>
        g.semanticUnits.some(u => u.confidence >= query.confidenceThreshold!)
      );
    }

    const totalCount = genomes.length;

    // Apply pagination
    const offset = query.offset || 0;
    const limit = query.limit || genomes.length;
    genomes = genomes.slice(offset, offset + limit);

    const queryTime = Date.now() - startTime;

    return {
      genomes,
      total_count: totalCount,
      query_time_ms: queryTime
    };
  }

  private async findSimilarGenomesInMemory(
    genomeId: GenomeId,
    threshold: number
  ): Promise<SimilarGenome[]> {
    const referenceGenome = this.inMemoryGenomes.get(genomeId);
    if (!referenceGenome) {
      return [];
    }

    const similar: SimilarGenome[] = [];

    for (const [id, genome] of this.inMemoryGenomes.entries()) {
      if (id === genomeId) continue;

      const similarity = this.calculateSimilarity(referenceGenome, genome);
      if (similarity >= threshold) {
        const matchingUnits = this.findMatchingUnits(referenceGenome, genome);
        const commonRelationships = this.findCommonRelationships(referenceGenome, genome);

        similar.push({
          genomeId: id,
          similarity_score: similarity,
          matching_units: matchingUnits,
          common_relationships: commonRelationships
        });
      }
    }

    // Sort by similarity score descending
    similar.sort((a, b) => b.similarity_score - a.similarity_score);

    return similar;
  }

  private calculateSimilarity(genome1: ContentGenome, genome2: ContentGenome): number {
    // Simple similarity based on semantic unit types and content overlap
    const types1 = new Set(genome1.semanticUnits.map(u => u.type));
    const types2 = new Set(genome2.semanticUnits.map(u => u.type));
    
    const typeIntersection = new Set([...types1].filter(t => types2.has(t)));
    const typeUnion = new Set([...types1, ...types2]);
    
    const typeSimilarity = typeIntersection.size / typeUnion.size;

    // Content similarity (simplified)
    const content1 = genome1.semanticUnits.map(u => u.content.toLowerCase()).join(' ');
    const content2 = genome2.semanticUnits.map(u => u.content.toLowerCase()).join(' ');
    
    const words1 = new Set(content1.split(/\s+/));
    const words2 = new Set(content2.split(/\s+/));
    
    const wordIntersection = new Set([...words1].filter(w => words2.has(w)));
    const wordUnion = new Set([...words1, ...words2]);
    
    const contentSimilarity = wordIntersection.size / wordUnion.size;

    // Combined similarity
    return (typeSimilarity * 0.3) + (contentSimilarity * 0.7);
  }

  private findMatchingUnits(genome1: ContentGenome, genome2: ContentGenome): string[] {
    const matching: string[] = [];
    
    for (const unit1 of genome1.semanticUnits) {
      for (const unit2 of genome2.semanticUnits) {
        if (unit1.type === unit2.type && 
            this.contentSimilarity(unit1.content, unit2.content) > 0.7) {
          matching.push(unit1.id);
          break;
        }
      }
    }
    
    return matching;
  }

  private findCommonRelationships(genome1: ContentGenome, genome2: ContentGenome): string[] {
    const common: string[] = [];
    
    for (const rel1 of genome1.relationships) {
      for (const rel2 of genome2.relationships) {
        if (rel1.relationshipType === rel2.relationshipType &&
            Math.abs(rel1.strength - rel2.strength) < 0.2) {
          common.push(rel1.id);
          break;
        }
      }
    }
    
    return common;
  }

  private contentSimilarity(content1: string, content2: string): number {
    const words1 = new Set(content1.toLowerCase().split(/\s+/));
    const words2 = new Set(content2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(w => words2.has(w)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }
}
