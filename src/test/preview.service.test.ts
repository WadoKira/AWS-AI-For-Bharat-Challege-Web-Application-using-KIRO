/**
 * Unit tests for Preview Service
 * Tests preview generation, semantic metrics, and personalization scores
 */

import { PreviewService } from '../services/preview.service';
import { ContentFormat } from '../types/content-processing';
import { ContentGenome, SemanticUnit, SemanticUnitType, IntentType, EmotionType, RelationshipType } from '../types/content-genome';
import { PersonalizedContent, PersonalizationProfile } from '../types/personalization';
import { LanguageCode } from '../types/content-processing';
import { v4 as uuidv4 } from 'uuid';

describe('PreviewService', () => {
  let previewService: PreviewService;

  beforeEach(() => {
    previewService = new PreviewService();
  });

  // Helper function to create a valid semantic unit
  const createSemanticUnit = (content: string): SemanticUnit => ({
    id: uuidv4(),
    type: SemanticUnitType.MEANING,
    content,
    meaning: {
      concepts: [{ name: 'test', confidence: 0.9, category: 'general' }],
      intent: {
        primary: IntentType.INFORM,
        secondary: undefined,
        confidence: 0.9,
        indicators: ['test']
      },
      emotion: {
        sentiment: EmotionType.NEUTRAL,
        intensity: 0.5,
        tone: 'neutral',
        urgency: 'low'
      },
      context: {
        domain: 'general',
        audience: 'general',
        formality: 'formal'
      }
    },
    confidence: 0.9,
    position: { start: 0, end: content.length },
    relationships: []
  });

  // Helper function to create a valid genome
  const createGenome = (contentId: string, units: SemanticUnit[]): ContentGenome => ({
    id: uuidv4(),
    contentId,
    semanticUnits: units,
    relationships: [],
    metadata: {
      language: 'en',
      word_count: 100,
      complexity_score: 0.5,
      quality_score: 0.8,
      processing_time_ms: 1000
    },
    version: 1,
    created_at: new Date(),
    updated_at: new Date()
  });

  describe('getContentPreview', () => {
    it('should generate text preview with quality indicators', async () => {
      const contentId = uuidv4();
      const content = 'This is a sample text content for preview generation. It contains multiple sentences.';
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.TEXT,
        content
      );

      expect(preview).toBeDefined();
      expect(preview.content_id).toBe(contentId);
      expect(preview.format).toBe(ContentFormat.TEXT);
      expect(preview.preview_content).toBeDefined();
      expect(preview.full_length).toBe(content.length);
      expect(preview.quality_indicators).toBeDefined();
      expect(preview.quality_indicators.readability_score).toBeGreaterThanOrEqual(0);
      expect(preview.quality_indicators.readability_score).toBeLessThanOrEqual(1);
    });

    it('should handle short text content without truncation', async () => {
      const contentId = uuidv4();
      const content = 'Short text.';
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.TEXT,
        content
      );

      expect(preview.preview_content).toBe(content);
      expect(preview.full_length).toBe(content.length);
    });

    it('should truncate long text at sentence boundary', async () => {
      const contentId = uuidv4();
      const longContent = 'First sentence. '.repeat(50);
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.TEXT,
        longContent
      );

      expect(preview.preview_length).toBeLessThan(preview.full_length);
      expect(preview.preview_content.endsWith('.')).toBe(true);
    });

    it('should handle binary content (audio format)', async () => {
      const contentId = uuidv4();
      const binaryContent = Buffer.from('audio data');
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.AUDIO,
        binaryContent
      );

      expect(preview).toBeDefined();
      expect(preview.format).toBe(ContentFormat.AUDIO);
    });
  });

  describe('getSemanticMetrics', () => {
    it('should calculate semantic metrics for content genome', async () => {
      const contentId = uuidv4();
      const units = [
        createSemanticUnit('AI transforms business processes'),
        createSemanticUnit('Companies adopting digital solutions')
      ];
      const genome = createGenome(contentId, units);

      const metrics = await previewService.getSemanticMetrics(contentId, genome);

      expect(metrics).toBeDefined();
      expect(metrics.content_id).toBe(contentId);
      expect(metrics.genome_id).toBe(genome.id);
      expect(metrics.semantic_units_count).toBe(2);
      expect(metrics.complexity_score).toBeGreaterThanOrEqual(0);
      expect(metrics.complexity_score).toBeLessThanOrEqual(1);
      expect(metrics.coherence_score).toBeGreaterThanOrEqual(0);
      expect(metrics.coherence_score).toBeLessThanOrEqual(1);
      expect(metrics.completeness_score).toBeGreaterThanOrEqual(0);
      expect(metrics.completeness_score).toBeLessThanOrEqual(1);
    });

    it('should handle genome with no semantic units', async () => {
      const contentId = uuidv4();
      const genome = createGenome(contentId, []);

      const metrics = await previewService.getSemanticMetrics(contentId, genome);

      expect(metrics.semantic_units_count).toBe(0);
      expect(metrics.processing_confidence).toBe(0);
    });
  });

  describe('getPersonalizationScores', () => {
    it('should calculate personalization effectiveness scores', async () => {
      const contentId = uuidv4();
      const unit = createSemanticUnit('Original content');
      const originalGenome = createGenome(contentId, [unit]);

      const profile: PersonalizationProfile = {
        id: uuidv4(),
        name: 'Test Profile',
        demographics: {
          education_level: 'undergraduate'
        },
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'moderate',
        tone_preference: 'professional',
        created_at: new Date(),
        updated_at: new Date()
      };

      const personalizedContent: PersonalizedContent = {
        id: uuidv4(),
        baseGenomeId: originalGenome.id,
        personalizationProfile: profile,
        adaptedUnits: [
          {
            ...unit,
            original_unit_id: unit.id,
            adaptations: {
              complexity_adjusted: true,
              tone_modified: true,
              language_adapted: false,
              platform_optimized: true
            },
            adaptation_confidence: 0.85
          }
        ],
        personalizedMetadata: {
          profile_id: profile.id,
          adaptation_score: 0.8,
          semantic_preservation_score: 0.9,
          readability_improvement: 0.15,
          engagement_prediction: 0.75,
          accessibility_score: 0.85,
          personalized_at: new Date()
        },
        generated_text: 'Adapted content',
        quality_metrics: {
          coherence_score: 0.88,
          fluency_score: 0.90,
          relevance_score: 0.85,
          engagement_score: 0.75
        }
      };

      const scores = await previewService.getPersonalizationScores(
        contentId,
        personalizedContent,
        originalGenome
      );

      expect(scores).toBeDefined();
      expect(scores.personalization_id).toBe(personalizedContent.id);
      expect(scores.adaptation_effectiveness).toBeGreaterThanOrEqual(0);
      expect(scores.adaptation_effectiveness).toBeLessThanOrEqual(1);
      expect(scores.semantic_preservation).toBeGreaterThanOrEqual(0);
      expect(scores.semantic_preservation).toBeLessThanOrEqual(1);
      expect(scores.overall_quality).toBeGreaterThanOrEqual(0);
      expect(scores.overall_quality).toBeLessThanOrEqual(1);
      expect(scores.improvement_suggestions).toBeInstanceOf(Array);
    });
  });

  describe('compareVersions', () => {
    it('should compare multiple content versions', async () => {
      const contentIds = [uuidv4(), uuidv4()];
      
      const contents = contentIds.map(id => ({
        id,
        genome: createGenome(id, [createSemanticUnit('Test content')])
      }));

      const comparison = await previewService.compareVersions(contentIds, contents);

      expect(comparison).toBeDefined();
      expect(comparison.comparison_id).toBeDefined();
      expect(comparison.content_ids).toEqual(contentIds);
      expect(comparison.comparison_metrics).toBeInstanceOf(Array);
      expect(comparison.recommendations).toBeInstanceOf(Array);
      expect(comparison.recommendations.length).toBe(contentIds.length);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty content gracefully', async () => {
      const contentId = uuidv4();
      const content = '';
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.TEXT,
        content
      );

      expect(preview).toBeDefined();
      expect(preview.preview_content).toBe('');
      expect(preview.full_length).toBe(0);
    });

    it('should handle content with special characters', async () => {
      const contentId = uuidv4();
      const content = 'Content with special chars: @#$%^&*()';
      
      const preview = await previewService.getContentPreview(
        contentId,
        ContentFormat.TEXT,
        content
      );

      expect(preview).toBeDefined();
      expect(preview.preview_content).toContain('@#$%^&*()');
    });
  });
});
