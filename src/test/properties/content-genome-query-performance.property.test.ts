/**
 * Property-based tests for Content Genome Query Performance
 * Tests that standard queries return results within 200ms
 * 
 * Feature: bharatcontent-ai
 * Property 6: Query Performance Guarantee
 * 
 * **Validates: Requirements 3.4**
 */

import fc from 'fast-check';
import { ContentGenomeBuilderService } from '@/services/content-genome-builder.service';
import { ContentGenomeStorageService } from '@/services/content-genome-storage.service';
import {
  SemanticAnalysis,
  ContentGenome,
  SemanticUnit,
  SemanticRelationship,
  SemanticUnitType,
  IntentType,
  EmotionType,
  RelationshipType,
  GenomeQuery
} from '@/types/content-genome';
import { v4 as uuidv4 } from 'uuid';

describe('Content Genome Query Performance - Property Tests', () => {
  let builderService: ContentGenomeBuilderService;
  let storageService: ContentGenomeStorageService;

  beforeEach(() => {
    builderService = new ContentGenomeBuilderService();
    storageService = new ContentGenomeStorageService();
  });

  afterEach(async () => {
    await storageService.close();
  });

  // Generators for test data

  /**
   * Generator for valid semantic units
   */
  const validSemanticUnit = fc.record({
    type: fc.constantFrom(...Object.values(SemanticUnitType)),
    content: fc.string({ minLength: 5, maxLength: 200 }).filter(s => s.trim().length > 0),
    confidence: fc.double({ min: 0.1, max: 1.0 }),
    position: fc.record({
      start: fc.nat({ max: 1000 }),
      end: fc.nat({ max: 2000 })
    }).filter(pos => pos.end > pos.start),
    conceptCount: fc.integer({ min: 1, max: 5 }),
    uniqueId: fc.uuid()
  }).map(({ type, content, confidence, position, conceptCount, uniqueId }) => {
    const unit: SemanticUnit = {
      id: uniqueId,
      type,
      content,
      confidence,
      position,
      relationships: [],
      meaning: {
        concepts: Array.from({ length: conceptCount }, (_, i) => ({
          name: `concept-${i}`,
          confidence: Math.random() * 0.5 + 0.5,
          category: 'general'
        })),
        intent: {
          primary: IntentType.INFORM,
          confidence: Math.random() * 0.5 + 0.5,
          indicators: ['indicator1', 'indicator2']
        },
        emotion: {
          sentiment: EmotionType.NEUTRAL,
          intensity: Math.random() * 0.5 + 0.3,
          tone: 'neutral',
          urgency: 'medium' as const
        },
        context: {
          domain: 'general',
          audience: 'general',
          formality: 'formal' as const
        }
      }
    };
    return unit;
  });

  /**
   * Generator for valid semantic relationships
   */
  const validSemanticRelationship = (unitIds: string[]) => {
    if (unitIds.length < 2) {
      return fc.constant(null);
    }
    
    return fc.record({
      sourceIndex: fc.integer({ min: 0, max: unitIds.length - 1 }),
      targetIndex: fc.integer({ min: 0, max: unitIds.length - 1 }),
      relationshipType: fc.constantFrom(...Object.values(RelationshipType)),
      strength: fc.double({ min: 0.1, max: 1.0 }),
      confidence: fc.double({ min: 0.1, max: 1.0 })
    }).filter(({ sourceIndex, targetIndex }) => sourceIndex !== targetIndex)
      .map(({ sourceIndex, targetIndex, relationshipType, strength, confidence }) => {
        const relationship: SemanticRelationship = {
          id: uuidv4(),
          sourceUnitId: unitIds[sourceIndex],
          targetUnitId: unitIds[targetIndex],
          relationshipType,
          strength,
          metadata: {
            confidence,
            created_at: new Date(),
            validated: true
          }
        };
        return relationship;
      });
  };

  /**
   * Generator for valid semantic analysis
   */
  const validSemanticAnalysis = fc.array(validSemanticUnit, { minLength: 2, maxLength: 10 })
    .chain(units => {
      const unitIds = units.map(u => u.id);
      
      const relationshipCount = Math.min(units.length - 1, Math.floor(Math.random() * units.length));
      const relationshipGenerators = Array.from({ length: relationshipCount }, () => 
        validSemanticRelationship(unitIds)
      );
      
      return fc.tuple(
        fc.constant(units),
        fc.tuple(...relationshipGenerators)
      );
    })
    .map(([units, relationships]) => {
      const validRelationships = relationships.filter(r => r !== null) as SemanticRelationship[];
      
      const analysis: SemanticAnalysis = {
        contentId: uuidv4(),
        semanticUnits: units,
        relationships: validRelationships,
        metadata: {
          analyzed_at: new Date(),
          confidence_score: Math.random() * 0.3 + 0.7,
          processing_time_ms: Math.floor(Math.random() * 5000) + 100
        }
      };
      
      return analysis;
    });

  /**
   * Generator for standard genome queries
   * Standard queries are typical queries that users would perform:
   * - Query by contentId
   * - Query by semantic unit types
   * - Query by relationship types
   * - Query with confidence threshold
   * - Query with pagination
   */
  const standardGenomeQuery = fc.oneof(
    // Query by contentId only
    fc.record({
      contentId: fc.uuid()
    }),
    // Query by semantic unit types
    fc.record({
      semanticUnitTypes: fc.array(
        fc.constantFrom(...Object.values(SemanticUnitType)),
        { minLength: 1, maxLength: 3 }
      )
    }),
    // Query by relationship types
    fc.record({
      relationshipTypes: fc.array(
        fc.constantFrom(...Object.values(RelationshipType)),
        { minLength: 1, maxLength: 3 }
      )
    }),
    // Query with confidence threshold
    fc.record({
      confidenceThreshold: fc.double({ min: 0.5, max: 0.9 })
    }),
    // Query with pagination
    fc.record({
      limit: fc.integer({ min: 5, max: 50 }),
      offset: fc.integer({ min: 0, max: 20 })
    }),
    // Combined query (contentId + filters)
    fc.record({
      contentId: fc.uuid(),
      semanticUnitTypes: fc.array(
        fc.constantFrom(...Object.values(SemanticUnitType)),
        { minLength: 1, maxLength: 2 }
      ),
      limit: fc.integer({ min: 5, max: 20 })
    })
  );

  /**
   * Property 6: Query Performance Guarantee
   * For any standard Content Genome query, the Content Intelligence Platform should 
   * return results within 200ms, ensuring consistent performance across different query types.
   * 
   * **Validates: Requirements 3.4**
   */
  describe('Property 6: Query Performance Guarantee', () => {
    it('should return query results within 200ms for any standard query', async () => {
      await fc.assert(
        fc.asyncProperty(
          standardGenomeQuery,
          async (query: GenomeQuery) => {
            const startTime = Date.now();
            
            // Execute the query
            const result = await storageService.queryGenome(query);
            
            const queryTime = Date.now() - startTime;

            // Property: Query should complete within 200ms
            expect(queryTime).toBeLessThanOrEqual(200);

            // Property: Result should have valid structure
            expect(result).toBeDefined();
            expect(result.genomes).toBeDefined();
            expect(Array.isArray(result.genomes)).toBe(true);
            expect(result.total_count).toBeGreaterThanOrEqual(0);
            expect(result.query_time_ms).toBeGreaterThanOrEqual(0);

            // Property: Reported query time should be consistent with measured time
            // Allow some tolerance for measurement differences
            expect(Math.abs(result.query_time_ms - queryTime)).toBeLessThanOrEqual(50);

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should maintain performance with stored genomes', async () => {
      // Pre-populate storage with some genomes
      const setupGenomes: ContentGenome[] = [];
      
      await fc.assert(
        fc.asyncProperty(
          fc.array(validSemanticAnalysis, { minLength: 3, maxLength: 10 }),
          standardGenomeQuery,
          async (analyses, query) => {
            // Store genomes if not already stored
            if (setupGenomes.length === 0) {
              for (const analysis of analyses) {
                const genome = await builderService.buildGenome(analysis);
                await storageService.storeGenome(genome);
                setupGenomes.push(genome);
              }
            }

            // Update query to use one of the stored contentIds for better testing
            if (setupGenomes.length > 0 && Math.random() > 0.5) {
              const randomGenome = setupGenomes[Math.floor(Math.random() * setupGenomes.length)];
              query = { ...query, contentId: randomGenome.contentId };
            }

            const startTime = Date.now();
            
            // Execute the query
            const result = await storageService.queryGenome(query);
            
            const queryTime = Date.now() - startTime;

            // Property: Query should complete within 200ms even with stored data
            expect(queryTime).toBeLessThanOrEqual(200);

            // Property: Result should be valid
            expect(result).toBeDefined();
            expect(result.genomes).toBeDefined();
            expect(Array.isArray(result.genomes)).toBe(true);

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle queries with multiple filters efficiently', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            contentId: fc.uuid(),
            semanticUnitTypes: fc.array(
              fc.constantFrom(...Object.values(SemanticUnitType)),
              { minLength: 1, maxLength: 3 }
            ),
            relationshipTypes: fc.array(
              fc.constantFrom(...Object.values(RelationshipType)),
              { minLength: 1, maxLength: 2 }
            ),
            confidenceThreshold: fc.double({ min: 0.5, max: 0.9 }),
            limit: fc.integer({ min: 5, max: 20 })
          }),
          async (complexQuery: GenomeQuery) => {
            const startTime = Date.now();
            
            // Execute the complex query
            const result = await storageService.queryGenome(complexQuery);
            
            const queryTime = Date.now() - startTime;

            // Property: Even complex queries should complete within 200ms
            expect(queryTime).toBeLessThanOrEqual(200);

            // Property: Result should respect all filters
            expect(result).toBeDefined();
            expect(result.genomes).toBeDefined();
            
            // Verify filters are applied correctly
            if (complexQuery.limit) {
              expect(result.genomes.length).toBeLessThanOrEqual(complexQuery.limit);
            }

            if (complexQuery.semanticUnitTypes && result.genomes.length > 0) {
              result.genomes.forEach(genome => {
                const hasMatchingType = genome.semanticUnits.some(unit =>
                  complexQuery.semanticUnitTypes!.includes(unit.type)
                );
                expect(hasMatchingType).toBe(true);
              });
            }

            if (complexQuery.confidenceThreshold && result.genomes.length > 0) {
              result.genomes.forEach(genome => {
                const hasHighConfidenceUnit = genome.semanticUnits.some(unit =>
                  unit.confidence >= complexQuery.confidenceThreshold!
                );
                expect(hasHighConfidenceUnit).toBe(true);
              });
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should maintain consistent performance across repeated queries', async () => {
      await fc.assert(
        fc.asyncProperty(
          standardGenomeQuery,
          async (query: GenomeQuery) => {
            const queryTimes: number[] = [];

            // Execute the same query multiple times
            for (let i = 0; i < 5; i++) {
              const startTime = Date.now();
              await storageService.queryGenome(query);
              const queryTime = Date.now() - startTime;
              queryTimes.push(queryTime);
            }

            // Property: All queries should complete within 200ms
            queryTimes.forEach(time => {
              expect(time).toBeLessThanOrEqual(200);
            });

            // Property: Performance should be consistent (no significant degradation)
            const avgTime = queryTimes.reduce((a, b) => a + b, 0) / queryTimes.length;
            const maxTime = Math.max(...queryTimes);
            
            // For very fast queries (< 10ms), allow more variance due to timing precision
            // For slower queries, max should not be more than 4x the average
            // This accounts for system variability and cold start effects
            if (avgTime >= 10) {
              expect(maxTime).toBeLessThanOrEqual(avgTime * 4);
            }

            return true;
          }
        ),
        { numRuns: 30, timeout: 30000 }
      );
    });

    it('should handle pagination queries efficiently', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            limit: fc.integer({ min: 1, max: 100 }),
            offset: fc.integer({ min: 0, max: 100 })
          }),
          async (paginationQuery: GenomeQuery) => {
            const startTime = Date.now();
            
            // Execute pagination query
            const result = await storageService.queryGenome(paginationQuery);
            
            const queryTime = Date.now() - startTime;

            // Property: Pagination queries should complete within 200ms
            expect(queryTime).toBeLessThanOrEqual(200);

            // Property: Result should respect pagination parameters
            expect(result.genomes.length).toBeLessThanOrEqual(paginationQuery.limit!);
            expect(result.total_count).toBeGreaterThanOrEqual(0);

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should handle empty result queries efficiently', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            contentId: fc.uuid(), // Random UUID unlikely to exist
            confidenceThreshold: fc.constant(0.99) // Very high threshold
          }),
          async (query: GenomeQuery) => {
            const startTime = Date.now();
            
            // Execute query that likely returns no results
            const result = await storageService.queryGenome(query);
            
            const queryTime = Date.now() - startTime;

            // Property: Empty result queries should also complete within 200ms
            expect(queryTime).toBeLessThanOrEqual(200);

            // Property: Result should be valid even when empty
            expect(result).toBeDefined();
            expect(result.genomes).toBeDefined();
            expect(Array.isArray(result.genomes)).toBe(true);
            expect(result.total_count).toBe(0);

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should report accurate query execution time', async () => {
      await fc.assert(
        fc.asyncProperty(
          standardGenomeQuery,
          async (query: GenomeQuery) => {
            const startTime = Date.now();
            
            // Execute the query
            const result = await storageService.queryGenome(query);
            
            const measuredTime = Date.now() - startTime;

            // Property: Reported query time should be non-negative
            expect(result.query_time_ms).toBeGreaterThanOrEqual(0);
            
            // Property: Reported time should be reasonable compared to measured time
            // Note: Date.now() has millisecond precision, so very fast queries (< 1ms)
            // can be reported as 0ms, which is acceptable
            expect(result.query_time_ms).toBeLessThanOrEqual(measuredTime + 10); // Small tolerance
            
            // Property: Reported time should also be within 200ms
            expect(result.query_time_ms).toBeLessThanOrEqual(200);

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });
  });

  describe('Performance Edge Cases', () => {
    it('should handle queries with no filters efficiently', async () => {
      const emptyQuery: GenomeQuery = {};
      
      const startTime = Date.now();
      const result = await storageService.queryGenome(emptyQuery);
      const queryTime = Date.now() - startTime;

      // Property: Even queries with no filters should complete within 200ms
      expect(queryTime).toBeLessThanOrEqual(200);
      expect(result).toBeDefined();
      expect(result.genomes).toBeDefined();
    });

    it('should handle queries with extreme pagination values', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            limit: fc.integer({ min: 1, max: 1000 }),
            offset: fc.integer({ min: 0, max: 10000 })
          }),
          async (extremeQuery: GenomeQuery) => {
            const startTime = Date.now();
            
            const result = await storageService.queryGenome(extremeQuery);
            
            const queryTime = Date.now() - startTime;

            // Property: Should handle extreme values within 200ms
            expect(queryTime).toBeLessThanOrEqual(200);
            expect(result).toBeDefined();

            return true;
          }
        ),
        { numRuns: 50, timeout: 30000 }
      );
    });

    it('should maintain performance with cache hits', async () => {
      const query: GenomeQuery = { contentId: uuidv4() };

      // First query (cache miss)
      const startTime1 = Date.now();
      await storageService.queryGenome(query);
      const queryTime1 = Date.now() - startTime1;

      // Second query (cache hit)
      const startTime2 = Date.now();
      await storageService.queryGenome(query);
      const queryTime2 = Date.now() - startTime2;

      // Property: Both queries should be within 200ms
      expect(queryTime1).toBeLessThanOrEqual(200);
      expect(queryTime2).toBeLessThanOrEqual(200);

      // Property: Cache hit should be faster or equal
      expect(queryTime2).toBeLessThanOrEqual(queryTime1);
    });
  });
});

