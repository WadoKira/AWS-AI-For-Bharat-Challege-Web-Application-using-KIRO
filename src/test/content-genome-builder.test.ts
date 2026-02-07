/**
 * Unit tests for Content Genome Builder Service
 * Tests genome creation, updates, optimization, and integrity validation
 */

import { ContentGenomeBuilderService } from '@/services/content-genome-builder.service';
import {
  SemanticAnalysis,
  SemanticUnit,
  SemanticRelationship,
  SemanticUnitType,
  IntentType,
  EmotionType,
  RelationshipType,
  GenomeUpdate
} from '@/types/content-genome';

describe('ContentGenomeBuilderService', () => {
  let service: ContentGenomeBuilderService;

  beforeEach(() => {
    service = new ContentGenomeBuilderService();
  });

  describe('buildGenome', () => {
    it('should create a Content Genome from semantic analysis', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-123',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'AI transforms business processes',
            meaning: {
              concepts: [{ name: 'AI', confidence: 0.9, category: 'technology' }],
              intent: { primary: IntentType.INFORM, confidence: 0.8, indicators: [] },
              emotion: { sentiment: EmotionType.POSITIVE, intensity: 0.6, tone: 'optimistic', urgency: 'medium' },
              context: { domain: 'technology', audience: 'professional', formality: 'formal' }
            },
            confidence: 0.85,
            position: { start: 0, end: 30 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.85,
          processing_time_ms: 100
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);

      expect(genome).toBeDefined();
      expect(genome.id).toBeDefined();
      expect(genome.contentId).toBe('content-123');
      expect(genome.semanticUnits).toHaveLength(1);
      expect(genome.version).toBe(1);
      expect(genome.metadata.word_count).toBeGreaterThan(0);
      expect(genome.metadata.complexity_score).toBeGreaterThanOrEqual(0);
      expect(genome.metadata.quality_score).toBeGreaterThanOrEqual(0);
    });

    it('should handle empty semantic analysis', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-empty',
        semanticUnits: [],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0,
          processing_time_ms: 10
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);

      expect(genome).toBeDefined();
      expect(genome.semanticUnits).toHaveLength(0);
      expect(genome.metadata.word_count).toBe(0);
    });

    it('should create version history on genome creation', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-456',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.TOPIC,
            content: 'technology',
            meaning: {
              concepts: [{ name: 'tech', confidence: 0.8, category: 'technology' }],
              intent: { primary: IntentType.INFORM, confidence: 0.7, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.3, tone: 'neutral', urgency: 'low' },
              context: { domain: 'technology', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.8,
            position: { start: 0, end: 10 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.8,
          processing_time_ms: 50
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const history = await service.getVersionHistory(genome.id);

      expect(history).toHaveLength(1);
      expect(history[0].version).toBe(1);
      expect(history[0].genomeId).toBe(genome.id);
      expect(history[0].changes).toBe('Initial genome creation');
    });
  });

  describe('updateGenome', () => {
    it('should update a genome and increment version', async () => {
      // Create initial genome
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-789',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Original content',
            meaning: {
              concepts: [{ name: 'original', confidence: 0.7, category: 'general' }],
              intent: { primary: IntentType.INFORM, confidence: 0.6, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.4, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.7,
            position: { start: 0, end: 16 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.7,
          processing_time_ms: 75
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      expect(genome.version).toBe(1);

      // Update the genome
      const updates: GenomeUpdate = {
        semanticUnits: [
          {
            id: 'unit-1',
            confidence: 0.9
          }
        ]
      };

      const updatedGenome = await service.updateGenome(genome.id, updates);

      expect(updatedGenome.version).toBe(2);
      expect(updatedGenome.semanticUnits[0].confidence).toBe(0.9);
      expect(updatedGenome.updated_at.getTime()).toBeGreaterThan(genome.created_at.getTime());
    });

    it('should preserve version history on update', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-history',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Test content',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.5, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.2, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.6,
            position: { start: 0, end: 12 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.6,
          processing_time_ms: 60
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      
      const updates: GenomeUpdate = {
        metadata: { quality_score: 0.95 }
      };
      
      await service.updateGenome(genome.id, updates);

      const history = await service.getVersionHistory(genome.id);

      expect(history).toHaveLength(2);
      expect(history[0].version).toBe(1);
      expect(history[1].version).toBe(2);
      expect(history[1].previous_version).toBe(1);
    });

    it('should throw error when updating non-existent genome', async () => {
      const updates: GenomeUpdate = {
        metadata: { quality_score: 0.8 }
      };

      await expect(service.updateGenome('non-existent-id', updates))
        .rejects.toThrow('Content Genome not found');
    });
  });

  describe('optimizeGenome', () => {
    it('should optimize genome by removing duplicates and weak relationships', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-optimize',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'High confidence unit',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.8, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.9,
            position: { start: 0, end: 19 },
            relationships: []
          },
          {
            id: 'unit-2',
            type: SemanticUnitType.MEANING,
            content: 'Low confidence unit',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.3, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.2, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.3, // Below threshold
            position: { start: 20, end: 39 },
            relationships: []
          }
        ],
        relationships: [
          {
            id: 'rel-1',
            sourceUnitId: 'unit-1',
            targetUnitId: 'unit-2',
            relationshipType: RelationshipType.SEMANTIC_SIMILARITY,
            strength: 0.8,
            metadata: { confidence: 0.8, created_at: new Date(), validated: false }
          },
          {
            id: 'rel-2',
            sourceUnitId: 'unit-1',
            targetUnitId: 'unit-2',
            relationshipType: RelationshipType.SEMANTIC_SIMILARITY,
            strength: 0.2, // Weak relationship
            metadata: { confidence: 0.2, created_at: new Date(), validated: false }
          }
        ],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.7,
          processing_time_ms: 80
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const initialUnitsCount = genome.semanticUnits.length;
      const initialRelationshipsCount = genome.relationships.length;

      const result = await service.optimizeGenome(genome.id);

      expect(result.optimizations_applied.length).toBeGreaterThan(0);
      expect(result.performance_improvement).toBeGreaterThan(0);
      
      const optimizedGenome = await service.getGenome(genome.id);
      expect(optimizedGenome).toBeDefined();
      
      // Low confidence units should be removed
      expect(optimizedGenome!.semanticUnits.length).toBeLessThanOrEqual(initialUnitsCount);
      
      // Weak relationships should be pruned
      expect(optimizedGenome!.relationships.length).toBeLessThanOrEqual(initialRelationshipsCount);
    });

    it('should throw error when optimizing non-existent genome', async () => {
      await expect(service.optimizeGenome('non-existent-id'))
        .rejects.toThrow('Content Genome not found');
    });
  });

  describe('validateGenomeIntegrity', () => {
    it('should validate a well-formed genome', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-valid',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Valid content',
            meaning: {
              concepts: [{ name: 'valid', confidence: 0.8, category: 'general' }],
              intent: { primary: IntentType.INFORM, confidence: 0.7, indicators: [] },
              emotion: { sentiment: EmotionType.POSITIVE, intensity: 0.6, tone: 'positive', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'formal' }
            },
            confidence: 0.8,
            position: { start: 0, end: 13 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.8,
          processing_time_ms: 90
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const report = await service.validateGenomeIntegrity(genome.id);

      expect(report.is_valid).toBe(true);
      expect(report.issues.filter(i => i.severity === 'error')).toHaveLength(0);
    });

    it('should detect broken relationships', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-broken',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Content',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.6, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.4, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.7,
            position: { start: 0, end: 7 },
            relationships: []
          }
        ],
        relationships: [
          {
            id: 'rel-1',
            sourceUnitId: 'unit-1',
            targetUnitId: 'non-existent-unit', // Broken reference
            relationshipType: RelationshipType.SEMANTIC_SIMILARITY,
            strength: 0.7,
            metadata: { confidence: 0.7, created_at: new Date(), validated: false }
          }
        ],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.7,
          processing_time_ms: 70
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const report = await service.validateGenomeIntegrity(genome.id);

      expect(report.is_valid).toBe(false);
      const errors = report.issues.filter(i => i.severity === 'error');
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(e => e.type === 'broken_relationship')).toBe(true);
    });

    it('should detect invalid confidence scores', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-invalid-confidence',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Content',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.6, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.4, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 1.5, // Invalid: > 1.0
            position: { start: 0, end: 7 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.7,
          processing_time_ms: 65
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const report = await service.validateGenomeIntegrity(genome.id);

      const warnings = report.issues.filter(i => i.severity === 'warning');
      expect(warnings.some(w => w.type === 'invalid_confidence')).toBe(true);
    });

    it('should throw error when validating non-existent genome', async () => {
      await expect(service.validateGenomeIntegrity('non-existent-id'))
        .rejects.toThrow('Content Genome not found');
    });
  });

  describe('getGenome', () => {
    it('should retrieve a stored genome', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-retrieve',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'Retrievable content',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.7, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.75,
            position: { start: 0, end: 19 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.75,
          processing_time_ms: 85
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const retrieved = await service.getGenome(genome.id);

      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe(genome.id);
      expect(retrieved!.contentId).toBe('content-retrieve');
    });

    it('should return null for non-existent genome', async () => {
      const retrieved = await service.getGenome('non-existent-id');
      expect(retrieved).toBeNull();
    });
  });

  describe('getGenomesByContentId', () => {
    it('should retrieve all genomes for a content ID', async () => {
      const contentId = 'content-multiple';
      
      // Create multiple genomes for the same content
      for (let i = 0; i < 3; i++) {
        const semanticAnalysis: SemanticAnalysis = {
          contentId,
          semanticUnits: [
            {
              id: `unit-${i}`,
              type: SemanticUnitType.MEANING,
              content: `Content version ${i}`,
              meaning: {
                concepts: [],
                intent: { primary: IntentType.INFORM, confidence: 0.7, indicators: [] },
                emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'low' },
                context: { domain: 'general', audience: 'general', formality: 'mixed' }
              },
              confidence: 0.7,
              position: { start: 0, end: 17 },
              relationships: []
            }
          ],
          relationships: [],
          metadata: {
            analyzed_at: new Date(),
            confidence_score: 0.7,
            processing_time_ms: 70
          }
        };
        
        await service.buildGenome(semanticAnalysis);
      }

      const genomes = await service.getGenomesByContentId(contentId);
      expect(genomes).toHaveLength(3);
      expect(genomes.every(g => g.contentId === contentId)).toBe(true);
    });

    it('should return empty array for non-existent content ID', async () => {
      const genomes = await service.getGenomesByContentId('non-existent-content');
      expect(genomes).toHaveLength(0);
    });
  });

  describe('deleteGenome', () => {
    it('should delete a genome', async () => {
      const semanticAnalysis: SemanticAnalysis = {
        contentId: 'content-delete',
        semanticUnits: [
          {
            id: 'unit-1',
            type: SemanticUnitType.MEANING,
            content: 'To be deleted',
            meaning: {
              concepts: [],
              intent: { primary: IntentType.INFORM, confidence: 0.6, indicators: [] },
              emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.4, tone: 'neutral', urgency: 'low' },
              context: { domain: 'general', audience: 'general', formality: 'mixed' }
            },
            confidence: 0.7,
            position: { start: 0, end: 13 },
            relationships: []
          }
        ],
        relationships: [],
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.7,
          processing_time_ms: 60
        }
      };

      const genome = await service.buildGenome(semanticAnalysis);
      const deleted = await service.deleteGenome(genome.id);

      expect(deleted).toBe(true);

      const retrieved = await service.getGenome(genome.id);
      expect(retrieved).toBeNull();
    });

    it('should return false when deleting non-existent genome', async () => {
      const deleted = await service.deleteGenome('non-existent-id');
      expect(deleted).toBe(false);
    });
  });
});
