/**
 * Property-based tests for Preview and Validation Services
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 17: Universal Content Preview
 * Property 18: Content Quality Validation
 * 
 * **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5**
 */

import fc from 'fast-check';
import { PreviewService } from '@/services/preview.service';
import {
  PreviewData,
  SemanticMetrics,
  PersonalizationScores
} from '@/types/api-contracts';
import {
  ContentGenome,
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType
} from '@/types/content-genome';
import {
  PersonalizedContent,
  PersonalizationProfile
} from '@/types/personalization';
import { ContentFormat, LanguageCode } from '@/types/content-processing';
import { v4 as uuidv4 } from 'uuid';

describe('Preview and Validation - Property Tests', () => {
  let previewService: PreviewService;

  beforeEach(() => {
    previewService = new PreviewService();
  });

  // ============================================================================
  // Generators for test data
  // ============================================================================

  /**
   * Generator for valid content formats
   */
  const validContentFormat = fc.constantFrom(
    ContentFormat.TEXT,
    ContentFormat.AUDIO,
    ContentFormat.VIDEO,
    ContentFormat.IMAGE,
    ContentFormat.INTERACTIVE
  );

  /**
   * Generator for valid text content
   */
  const validTextContent = fc.string({ minLength: 10, maxLength: 5000 })
    .filter(s => s.trim().length > 0);

  /**
   * Generator for valid binary content (for audio/video)
   */
  const validBinaryContent = fc.uint8Array({ minLength: 100, maxLength: 10000 })
    .map(arr => Buffer.from(arr));

  /**
   * Generator for valid semantic units
   */
  const validSemanticUnit = fc.record({
    content: fc.string({ minLength: 10, maxLength: 300 }).filter(s => s.trim().length > 0),
    confidence: fc.double({ min: 0.5, max: 1.0 }),
    position: fc.record({
      start: fc.nat({ max: 1000 }),
      end: fc.nat({ max: 2000 })
    }).filter(pos => pos.end > pos.start),
    uniqueId: fc.uuid()
  }).map(({ content, confidence, position, uniqueId }) => {
    const unit: SemanticUnit = {
      id: uniqueId,
      type: SemanticUnitType.MEANING,
      content,
      confidence,
      position,
      relationships: [],
      meaning: {
        concepts: [
          { name: 'concept-1', confidence: 0.8, category: 'general' },
          { name: 'concept-2', confidence: 0.7, category: 'general' }
        ],
        intent: {
          primary: IntentType.INFORM,
          confidence: 0.85,
          indicators: ['indicator1', 'indicator2']
        },
        emotion: {
          sentiment: EmotionType.NEUTRAL,
          intensity: 0.6,
          tone: 'professional',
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
   * Generator for valid content genomes
   */
  const validContentGenome = fc.array(validSemanticUnit, { minLength: 1, maxLength: 10 })
    .map(units => {
      const genome: ContentGenome = {
        id: uuidv4(),
        contentId: uuidv4(),
        semanticUnits: units,
        relationships: [],
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: 'en',
          word_count: units.reduce((sum, u) => sum + u.content.split(/\s+/).length, 0),
          complexity_score: Math.random() * 0.5 + 0.4,
          quality_score: Math.random() * 0.3 + 0.7,
          processing_time_ms: Math.floor(Math.random() * 1000) + 100
        }
      };
      return genome;
    });

  /**
   * Generator for valid personalization profiles
   */
  const validPersonalizationProfile = fc.record({
    complexity_preference: fc.constantFrom('simple' as const, 'moderate' as const, 'advanced' as const, 'expert' as const),
    tone_preference: fc.constantFrom('formal' as const, 'casual' as const, 'friendly' as const, 'professional' as const, 'academic' as const)
  }).map(({ complexity_preference, tone_preference }) => {
    const profile: PersonalizationProfile = {
      id: uuidv4(),
      name: 'Test Profile',
      demographics: {
        education_level: 'undergraduate'
      },
      language_preferences: {
        primary: LanguageCode.EN
      },
      complexity_preference,
      tone_preference,
      created_at: new Date(),
      updated_at: new Date()
    };
    return profile;
  });

  /**
   * Generator for valid personalized content
   */
  const validPersonalizedContent = fc.tuple(validContentGenome, validPersonalizationProfile)
    .map(([genome, profile]) => {
      const adaptedUnits = genome.semanticUnits.map(unit => ({
        ...unit,
        original_unit_id: unit.id,
        adaptations: {
          complexity_adjusted: Math.random() > 0.5,
          tone_modified: Math.random() > 0.5,
          language_adapted: Math.random() > 0.3,
          platform_optimized: Math.random() > 0.5
        },
        adaptation_confidence: Math.random() * 0.3 + 0.7
      }));

      const personalizedContent: PersonalizedContent = {
        id: uuidv4(),
        baseGenomeId: genome.id,
        personalizationProfile: profile,
        adaptedUnits,
        personalizedMetadata: {
          profile_id: profile.id,
          adaptation_score: Math.random() * 0.3 + 0.7,
          semantic_preservation_score: Math.random() * 0.2 + 0.8,
          readability_improvement: Math.random() * 0.3,
          engagement_prediction: Math.random() * 0.3 + 0.6,
          accessibility_score: Math.random() * 0.2 + 0.8,
          personalized_at: new Date()
        },
        generated_text: genome.semanticUnits.map(u => u.content).join(' '),
        quality_metrics: {
          coherence_score: Math.random() * 0.2 + 0.8,
          fluency_score: Math.random() * 0.2 + 0.8,
          relevance_score: Math.random() * 0.2 + 0.8,
          engagement_score: Math.random() * 0.3 + 0.6
        }
      };
      return { personalizedContent, originalGenome: genome };
    });

  // ============================================================================
  // Property 17: Universal Content Preview
  // **Validates: Requirements 8.1, 8.2, 8.3**
  // ============================================================================

  describe('Property 17: Universal Content Preview', () => {
    /**
     * Property: For any completed content generation in any supported format,
     * the Content Intelligence Platform should provide preview functionality
     */
    it('should provide preview for all supported content formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentFormat,
          fc.oneof(validTextContent, validBinaryContent),
          async (format, content) => {
            const contentId = uuidv4();

            // Generate preview
            const preview = await previewService.getContentPreview(
              contentId,
              format,
              content
            );

            // Property: Preview should always be generated
            expect(preview).toBeDefined();
            expect(preview.content_id).toBe(contentId);
            expect(preview.format).toBe(format);
            expect(preview.preview_content).toBeDefined();
            expect(preview.full_length).toBeGreaterThanOrEqual(0);
            expect(preview.preview_length).toBeGreaterThanOrEqual(0);
            expect(preview.preview_length).toBeLessThanOrEqual(preview.full_length);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Preview should include quality indicators
     * **Validates: Requirement 8.1**
     */
    it('should include quality indicators in all previews', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentFormat,
          validTextContent,
          async (format, content) => {
            const contentId = uuidv4();

            const preview = await previewService.getContentPreview(
              contentId,
              format,
              content
            );

            // Property: Quality indicators must be present and valid
            expect(preview.quality_indicators).toBeDefined();
            expect(preview.quality_indicators.readability_score).toBeGreaterThanOrEqual(0);
            expect(preview.quality_indicators.readability_score).toBeLessThanOrEqual(1);
            expect(preview.quality_indicators.engagement_prediction).toBeGreaterThanOrEqual(0);
            expect(preview.quality_indicators.engagement_prediction).toBeLessThanOrEqual(1);
            expect(preview.quality_indicators.accessibility_score).toBeGreaterThanOrEqual(0);
            expect(preview.quality_indicators.accessibility_score).toBeLessThanOrEqual(1);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Semantic accuracy metrics should be provided for all content genomes
     * **Validates: Requirement 8.2**
     */
    it('should provide semantic accuracy metrics for all content genomes', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const contentId = genome.contentId;

            // Get semantic metrics
            const metrics = await previewService.getSemanticMetrics(contentId, genome);

            // Property: Metrics should always be generated with valid values
            expect(metrics).toBeDefined();
            expect(metrics.content_id).toBe(contentId);
            expect(metrics.genome_id).toBe(genome.id);
            expect(metrics.semantic_units_count).toBe(genome.semanticUnits.length);
            expect(metrics.relationships_count).toBe(genome.relationships.length);
            
            // All scores should be in valid range [0, 1]
            expect(metrics.complexity_score).toBeGreaterThanOrEqual(0);
            expect(metrics.complexity_score).toBeLessThanOrEqual(1);
            expect(metrics.coherence_score).toBeGreaterThanOrEqual(0);
            expect(metrics.coherence_score).toBeLessThanOrEqual(1);
            expect(metrics.completeness_score).toBeGreaterThanOrEqual(0);
            expect(metrics.completeness_score).toBeLessThanOrEqual(1);
            expect(metrics.processing_confidence).toBeGreaterThanOrEqual(0);
            expect(metrics.processing_confidence).toBeLessThanOrEqual(1);
            expect(metrics.last_updated).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Personalization effectiveness scores should be provided
     * **Validates: Requirement 8.3**
     */
    it('should provide personalization effectiveness scores', async () => {
      await fc.assert(
        fc.asyncProperty(
          validPersonalizedContent,
          async ({ personalizedContent, originalGenome }) => {
            const contentId = originalGenome.contentId;

            // Get personalization scores
            const scores = await previewService.getPersonalizationScores(
              contentId,
              personalizedContent,
              originalGenome
            );

            // Property: Scores should always be generated with valid values
            expect(scores).toBeDefined();
            expect(scores.personalization_id).toBe(personalizedContent.id);
            
            // All scores should be in valid range [0, 1]
            expect(scores.adaptation_effectiveness).toBeGreaterThanOrEqual(0);
            expect(scores.adaptation_effectiveness).toBeLessThanOrEqual(1);
            expect(scores.semantic_preservation).toBeGreaterThanOrEqual(0);
            expect(scores.semantic_preservation).toBeLessThanOrEqual(1);
            expect(scores.audience_alignment).toBeGreaterThanOrEqual(0);
            expect(scores.audience_alignment).toBeLessThanOrEqual(1);
            expect(scores.platform_optimization).toBeGreaterThanOrEqual(0);
            expect(scores.platform_optimization).toBeLessThanOrEqual(1);
            expect(scores.overall_quality).toBeGreaterThanOrEqual(0);
            expect(scores.overall_quality).toBeLessThanOrEqual(1);
            
            // Improvement suggestions should always be provided
            expect(scores.improvement_suggestions).toBeInstanceOf(Array);
            expect(scores.improvement_suggestions.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Preview length should never exceed full content length
     */
    it('should ensure preview length never exceeds full content length', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentFormat,
          validTextContent,
          async (format, content) => {
            const contentId = uuidv4();

            const preview = await previewService.getContentPreview(
              contentId,
              format,
              content
            );

            // Property: Preview length constraint
            expect(preview.preview_length).toBeLessThanOrEqual(preview.full_length);
          }
        ),
        { numRuns: 20 }
      );
    });
  });

  // ============================================================================
  // Property 18: Content Quality Validation
  // **Validates: Requirements 8.4, 8.5**
  // ============================================================================

  describe('Property 18: Content Quality Validation', () => {
    const { ValidationService } = require('@/services/validation.service');
    let validationService: any;

    beforeEach(() => {
      validationService = new ValidationService();
    });

    /**
     * Property: For any content validation request, the system should check
     * against all quality standards
     * **Validates: Requirement 8.4**
     */
    it('should validate content against all quality standards', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const contentId = genome.contentId;

            // Validate content
            const validation = await validationService.validateContentGenome(
              contentId,
              genome
            );

            // Property: Validation result should always be generated
            expect(validation).toBeDefined();
            expect(validation.validation_id).toBeDefined();
            expect(validation.content_id).toBe(contentId);
            expect(validation.is_valid).toBeDefined();
            expect(typeof validation.is_valid).toBe('boolean');
            
            // Property: Overall quality score should be in valid range
            expect(validation.overall_quality_score).toBeGreaterThanOrEqual(0);
            expect(validation.overall_quality_score).toBeLessThanOrEqual(1);
            
            // Property: All quality checks should be present
            expect(validation.quality_checks).toBeDefined();
            expect(validation.quality_checks.semantic_accuracy).toBeDefined();
            expect(validation.quality_checks.coherence).toBeDefined();
            expect(validation.quality_checks.completeness).toBeDefined();
            expect(validation.quality_checks.readability).toBeDefined();
            expect(validation.quality_checks.accessibility).toBeDefined();
            expect(validation.quality_checks.engagement).toBeDefined();
            
            // Property: Each check should have passed status, score, and threshold
            Object.values(validation.quality_checks).forEach((check: any) => {
              expect(check.passed).toBeDefined();
              expect(typeof check.passed).toBe('boolean');
              expect(check.score).toBeGreaterThanOrEqual(0);
              expect(check.score).toBeLessThanOrEqual(1);
              expect(check.threshold).toBeGreaterThanOrEqual(0);
              expect(check.threshold).toBeLessThanOrEqual(1);
            });
            
            // Property: Issues array should be present
            expect(validation.issues).toBeInstanceOf(Array);
            
            // Property: Timestamp should be present
            expect(validation.validated_at).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: When validation fails, specific improvement recommendations
     * should be provided
     * **Validates: Requirement 8.5**
     */
    it('should provide specific improvement recommendations when validation fails', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const contentId = genome.contentId;

            // Validate with strict standards to potentially trigger failures
            const strictStandards = {
              min_semantic_accuracy: 0.95,
              min_coherence_score: 0.90,
              min_completeness_score: 0.85,
              min_readability_score: 0.80,
              min_accessibility_score: 0.90,
              min_engagement_score: 0.85
            };

            const validation = await validationService.validateContentGenome(
              contentId,
              genome,
              strictStandards
            );

            // Property: Improvement recommendations should always be provided
            expect(validation.improvement_recommendations).toBeInstanceOf(Array);
            expect(validation.improvement_recommendations.length).toBeGreaterThan(0);
            
            // Property: Each recommendation should be a non-empty string
            validation.improvement_recommendations.forEach((rec: string) => {
              expect(typeof rec).toBe('string');
              expect(rec.length).toBeGreaterThan(0);
            });
            
            // Property: If validation fails, there should be issues
            if (!validation.is_valid) {
              expect(validation.issues.length).toBeGreaterThan(0);
              
              // Property: Each issue should have required fields
              validation.issues.forEach((issue: any) => {
                expect(issue.type).toBeDefined();
                expect(['error', 'warning', 'info']).toContain(issue.type);
                expect(issue.category).toBeDefined();
                expect(issue.message).toBeDefined();
                expect(issue.severity).toBeDefined();
                expect(['critical', 'high', 'medium', 'low']).toContain(issue.severity);
                expect(issue.recommendation).toBeDefined();
                expect(typeof issue.recommendation).toBe('string');
                expect(issue.recommendation.length).toBeGreaterThan(0);
              });
            }
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Validation should handle personalized content
     */
    it('should validate personalized content with semantic preservation checks', async () => {
      await fc.assert(
        fc.asyncProperty(
          validPersonalizedContent,
          async ({ personalizedContent, originalGenome }) => {
            const contentId = originalGenome.contentId;

            // Validate personalized content
            const validation = await validationService.validatePersonalizedContent(
              contentId,
              personalizedContent,
              originalGenome
            );

            // Property: Validation should check semantic preservation
            expect(validation).toBeDefined();
            expect(validation.quality_checks.semantic_accuracy).toBeDefined();
            expect(validation.quality_checks.semantic_accuracy.score).toBe(
              personalizedContent.personalizedMetadata.semantic_preservation_score
            );
            
            // Property: All standard checks should be present
            expect(validation.quality_checks.coherence).toBeDefined();
            expect(validation.quality_checks.engagement).toBeDefined();
            expect(validation.quality_checks.readability).toBeDefined();
            expect(validation.quality_checks.accessibility).toBeDefined();
            
            // Property: Recommendations should be provided
            expect(validation.improvement_recommendations).toBeInstanceOf(Array);
            expect(validation.improvement_recommendations.length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Quality scores should be consistent with validation result
     */
    it('should ensure quality scores are consistent with validation result', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const contentId = genome.contentId;

            const validation = await validationService.validateContentGenome(
              contentId,
              genome
            );

            // Property: If content is valid, critical checks should pass
            if (validation.is_valid) {
              expect(validation.quality_checks.semantic_accuracy.passed).toBe(true);
              expect(validation.quality_checks.coherence.passed).toBe(true);
            }
            
            // Property: If content is invalid, at least one critical check should fail
            if (!validation.is_valid) {
              const criticalChecksFailed = 
                !validation.quality_checks.semantic_accuracy.passed ||
                !validation.quality_checks.coherence.passed;
              expect(criticalChecksFailed).toBe(true);
            }
            
            // Property: Overall quality should reflect individual check scores
            const checks = validation.quality_checks;
            const avgScore = (
              checks.semantic_accuracy.score +
              checks.coherence.score +
              checks.completeness.score +
              checks.readability.score +
              checks.accessibility.score +
              checks.engagement.score
            ) / 6;
            
            // Overall quality should be reasonably close to average
            expect(Math.abs(validation.overall_quality_score - avgScore)).toBeLessThan(0.3);
          }
        ),
        { numRuns: 20 }
      );
    });

    /**
     * Property: Validation with custom standards should respect those standards
     */
    it('should respect custom quality standards when provided', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          fc.double({ min: 0.5, max: 0.95 }),
          async (genome, customThreshold) => {
            const contentId = genome.contentId;

            const customStandards = {
              min_semantic_accuracy: customThreshold
            };

            const validation = await validationService.validateContentGenome(
              contentId,
              genome,
              customStandards
            );

            // Property: Custom threshold should be applied
            expect(validation.quality_checks.semantic_accuracy.threshold).toBe(customThreshold);
            
            // Property: Pass/fail should be based on custom threshold
            const shouldPass = validation.quality_checks.semantic_accuracy.score >= customThreshold;
            expect(validation.quality_checks.semantic_accuracy.passed).toBe(shouldPass);
          }
        ),
        { numRuns: 20 }
      );
    });
  });
});

