/**
 * Property-based tests for Personalization Service
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 8: Audience-Aware Personalization
 * Property 9: Personalization Error Handling
 */

import fc from 'fast-check';
import { PersonalizationService } from '@/services/personalization.service';
import {
  PersonalizationProfile,
  Demographics,
  PlatformRequirements,
  PersonalizedContent
} from '@/types/personalization';
import {
  ContentGenome,
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType
} from '@/types/content-genome';
import { LanguageCode } from '@/types/content-processing';
import { v4 as uuidv4 } from 'uuid';

describe('Personalization Service - Property Tests', () => {
  let service: PersonalizationService;

  beforeEach(() => {
    service = new PersonalizationService();
  });

  // ============================================================================
  // Generators for test data
  // ============================================================================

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
  const validContentGenome = fc.array(validSemanticUnit, { minLength: 2, maxLength: 8 })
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
   * Generator for valid demographics
   */
  const validDemographics = fc.record({
    education_level: fc.constantFrom('elementary' as const, 'high_school' as const, 'undergraduate' as const, 'graduate' as const, 'professional' as const),
    profession: fc.constantFrom('software engineer', 'teacher', 'doctor', 'student', 'manager'),
    interests: fc.array(fc.constantFrom('technology', 'science', 'business', 'arts', 'sports'), { minLength: 1, maxLength: 3 })
  });

  /**
   * Generator for valid platform requirements
   */
  const validPlatformRequirements = fc.record({
    platform: fc.constantFrom('twitter', 'linkedin', 'facebook', 'instagram', 'blog', 'medium'),
    max_length: fc.option(fc.integer({ min: 100, max: 5000 }), { nil: undefined })
  });

  /**
   * Generator for valid personalization profiles
   */
  const validPersonalizationProfile = fc.record({
    demographics: validDemographics,
    complexity_preference: fc.constantFrom('simple' as const, 'moderate' as const, 'advanced' as const, 'expert' as const),
    tone_preference: fc.constantFrom('formal' as const, 'casual' as const, 'friendly' as const, 'professional' as const, 'academic' as const),
    platform_requirements: fc.option(validPlatformRequirements, { nil: undefined })
  }).map(({ demographics, complexity_preference, tone_preference, platform_requirements }) => {
    const profile: PersonalizationProfile = {
      id: uuidv4(),
      name: 'Test Profile',
      demographics,
      language_preferences: {
        primary: LanguageCode.EN
      },
      complexity_preference,
      tone_preference,
      platform_requirements,
      created_at: new Date(),
      updated_at: new Date()
    };
    return profile;
  });

  /**
   * Generator for invalid personalization profiles (for error handling tests)
   */
  const invalidPersonalizationProfile = fc.oneof(
    // Missing required fields
    fc.constant({
      id: uuidv4(),
      name: 'Invalid Profile',
      demographics: {},
      language_preferences: { primary: LanguageCode.EN },
      complexity_preference: 'invalid_complexity' as any,
      tone_preference: 'professional',
      created_at: new Date(),
      updated_at: new Date()
    }),
    // Invalid complexity preference
    fc.constant({
      id: uuidv4(),
      name: 'Invalid Profile',
      demographics: { education_level: 'undergraduate' as const },
      language_preferences: { primary: LanguageCode.EN },
      complexity_preference: 'super_expert' as any,
      tone_preference: 'professional',
      created_at: new Date(),
      updated_at: new Date()
    }),
    // Invalid tone preference
    fc.constant({
      id: uuidv4(),
      name: 'Invalid Profile',
      demographics: { education_level: 'undergraduate' as const },
      language_preferences: { primary: LanguageCode.EN },
      complexity_preference: 'moderate',
      tone_preference: 'super_formal' as any,
      created_at: new Date(),
      updated_at: new Date()
    })
  );

  // ============================================================================
  // Property 8: Audience-Aware Personalization
  // ============================================================================

  /**
   * Property 8: Audience-Aware Personalization
   * For any personalization request with valid audience demographics and platform requirements,
   * the Content Personalizer should adapt content appropriately while maintaining semantic accuracy.
   * 
   * **Validates: Requirements 4.1, 4.2, 4.3, 4.5**
   */
  describe('Property 8: Audience-Aware Personalization', () => {
    it('should successfully personalize content for any valid profile and genome', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Should always return a valid PersonalizedContent object
            expect(result).toBeDefined();
            expect(result.id).toBeDefined();
            expect(typeof result.id).toBe('string');
            expect(result.id.length).toBeGreaterThan(0);

            // Property: Should reference the correct base genome
            expect(result.baseGenomeId).toBe(genome.id);

            // Property: Should include the personalization profile
            expect(result.personalizationProfile).toEqual(profile);

            // Property: Should have adapted units for all original units
            expect(result.adaptedUnits).toBeDefined();
            expect(Array.isArray(result.adaptedUnits)).toBe(true);
            expect(result.adaptedUnits.length).toBe(genome.semanticUnits.length);

            // Property: Should have personalized metadata
            expect(result.personalizedMetadata).toBeDefined();
            expect(result.personalizedMetadata.profile_id).toBe(profile.id);
            expect(result.personalizedMetadata.personalized_at).toBeInstanceOf(Date);

            // Property: Should have quality metrics
            expect(result.quality_metrics).toBeDefined();
            expect(result.quality_metrics.coherence_score).toBeGreaterThanOrEqual(0);
            expect(result.quality_metrics.coherence_score).toBeLessThanOrEqual(1);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should adapt content based on audience demographics (Requirement 4.1)', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Language adaptation should be applied when demographics are present
            if (profile.demographics && Object.keys(profile.demographics).length > 0) {
              const languageAdapted = result.adaptedUnits.filter(u => u.adaptations.language_adapted);
              expect(languageAdapted.length).toBeGreaterThan(0);
            }

            // Property: Each adapted unit should maintain its original unit reference
            result.adaptedUnits.forEach((adaptedUnit, index) => {
              expect(adaptedUnit.original_unit_id).toBe(genome.semanticUnits[index].id);
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should adjust content complexity based on audience profile (Requirement 4.2)', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Complexity adjustment should be applied
            const complexityAdjusted = result.adaptedUnits.filter(u => u.adaptations.complexity_adjusted);
            expect(complexityAdjusted.length).toBeGreaterThan(0);

            // Property: Adaptation confidence should be within valid range
            result.adaptedUnits.forEach(unit => {
              expect(unit.adaptation_confidence).toBeGreaterThanOrEqual(0);
              expect(unit.adaptation_confidence).toBeLessThanOrEqual(1);
            });

            // Property: For simple complexity, content should be simplified
            if (profile.complexity_preference === 'simple') {
              const adaptedText = result.generated_text || '';
              // Simple content should not contain overly complex words
              const complexWords = ['utilize', 'facilitate', 'subsequently', 'approximately', 'numerous'];
              const hasComplexWords = complexWords.some(word => adaptedText.toLowerCase().includes(word));
              // Most simple adaptations should remove complex words
              // (allowing some flexibility for edge cases)
              expect(hasComplexWords).toBe(false);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should modify tone and style for platform-specific requirements (Requirement 4.3)', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Tone modification should be applied
            const toneModified = result.adaptedUnits.filter(u => u.adaptations.tone_modified);
            expect(toneModified.length).toBeGreaterThan(0);

            // Property: Platform optimization should be applied when platform requirements exist
            if (profile.platform_requirements) {
              const platformOptimized = result.adaptedUnits.filter(u => u.adaptations.platform_optimized);
              expect(platformOptimized.length).toBeGreaterThan(0);

              // Property: Content should respect platform length constraints
              if (profile.platform_requirements.max_length && result.generated_text) {
                expect(result.generated_text.length).toBeLessThanOrEqual(profile.platform_requirements.max_length);
              }
            }

            // Property: Formal tone should not contain contractions
            if (profile.tone_preference === 'formal' && result.generated_text) {
              const contractions = ["can't", "don't", "won't", "isn't", "aren't"];
              const hasContractions = contractions.some(c => result.generated_text!.includes(c));
              expect(hasContractions).toBe(false);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should maintain semantic accuracy during personalization (Requirement 4.5)', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Semantic preservation score should be high
            expect(result.personalizedMetadata.semantic_preservation_score).toBeGreaterThan(0.5);
            expect(result.personalizedMetadata.semantic_preservation_score).toBeLessThanOrEqual(1);

            // Property: Each adapted unit should maintain core semantic structure
            result.adaptedUnits.forEach((adaptedUnit, index) => {
              const originalUnit = genome.semanticUnits[index];
              
              // Should maintain the same semantic unit type
              expect(adaptedUnit.type).toBe(originalUnit.type);
              
              // Should maintain meaning structure
              expect(adaptedUnit.meaning).toBeDefined();
              expect(adaptedUnit.meaning.concepts).toBeDefined();
              expect(adaptedUnit.meaning.intent).toBeDefined();
              expect(adaptedUnit.meaning.emotion).toBeDefined();
              expect(adaptedUnit.meaning.context).toBeDefined();
            });

            // Property: Quality metrics should indicate good personalization
            expect(result.quality_metrics.coherence_score).toBeGreaterThan(0);
            expect(result.quality_metrics.fluency_score).toBeGreaterThan(0);
            expect(result.quality_metrics.relevance_score).toBeGreaterThan(0);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should calculate valid personalization metadata scores', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: All metadata scores should be within valid range [0, 1]
            expect(result.personalizedMetadata.adaptation_score).toBeGreaterThanOrEqual(0);
            expect(result.personalizedMetadata.adaptation_score).toBeLessThanOrEqual(1);
            
            expect(result.personalizedMetadata.semantic_preservation_score).toBeGreaterThanOrEqual(0);
            expect(result.personalizedMetadata.semantic_preservation_score).toBeLessThanOrEqual(1);
            
            expect(result.personalizedMetadata.readability_improvement).toBeGreaterThanOrEqual(0);
            expect(result.personalizedMetadata.readability_improvement).toBeLessThanOrEqual(1);
            
            expect(result.personalizedMetadata.engagement_prediction).toBeGreaterThanOrEqual(0);
            expect(result.personalizedMetadata.engagement_prediction).toBeLessThanOrEqual(1);
            
            expect(result.personalizedMetadata.accessibility_score).toBeGreaterThanOrEqual(0);
            expect(result.personalizedMetadata.accessibility_score).toBeLessThanOrEqual(1);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should generate valid text from adapted units', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Generated text should be defined and non-empty for non-empty genomes
            if (genome.semanticUnits.length > 0) {
              expect(result.generated_text).toBeDefined();
              expect(result.generated_text!.length).toBeGreaterThan(0);
            }

            // Property: Generated text should contain content from adapted units
            if (result.generated_text && result.adaptedUnits.length > 0) {
              // At least some content from adapted units should appear in generated text
              const hasContent = result.adaptedUnits.some(unit => 
                result.generated_text!.includes(unit.content.substring(0, 20))
              );
              expect(hasContent).toBe(true);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should handle multiple adaptation types simultaneously', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Property: Multiple adaptation types should be tracked
            result.adaptedUnits.forEach(unit => {
              expect(unit.adaptations).toBeDefined();
              expect(typeof unit.adaptations.complexity_adjusted).toBe('boolean');
              expect(typeof unit.adaptations.tone_modified).toBe('boolean');
              expect(typeof unit.adaptations.language_adapted).toBe('boolean');
              expect(typeof unit.adaptations.platform_optimized).toBe('boolean');
            });

            // Property: At least one adaptation type should be applied
            const hasAnyAdaptation = result.adaptedUnits.some(unit =>
              unit.adaptations.complexity_adjusted ||
              unit.adaptations.tone_modified ||
              unit.adaptations.language_adapted ||
              unit.adaptations.platform_optimized
            );
            expect(hasAnyAdaptation).toBe(true);

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should validate personalized content successfully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const personalizedContent = await service.personalizeContent(genome, profile);
            const validation = await service.validatePersonalization(personalizedContent);

            // Property: Validation should always return a result
            expect(validation).toBeDefined();
            expect(validation.validated_at).toBeInstanceOf(Date);

            // Property: Validation scores should be within valid range
            expect(validation.semantic_accuracy).toBeGreaterThanOrEqual(0);
            expect(validation.semantic_accuracy).toBeLessThanOrEqual(1);
            
            expect(validation.tone_consistency).toBeGreaterThanOrEqual(0);
            expect(validation.tone_consistency).toBeLessThanOrEqual(1);
            
            expect(validation.complexity_appropriateness).toBeGreaterThanOrEqual(0);
            expect(validation.complexity_appropriateness).toBeLessThanOrEqual(1);

            // Property: Platform compliance should be boolean
            expect(typeof validation.platform_compliance).toBe('boolean');

            // Property: Issues array should be defined
            expect(validation.issues).toBeDefined();
            expect(Array.isArray(validation.issues)).toBe(true);

            // Property: High-quality personalization should be valid
            if (validation.semantic_accuracy > 0.7 && validation.platform_compliance) {
              expect(validation.is_valid).toBe(true);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });
  });

  // ============================================================================
  // Property 9: Personalization Error Handling
  // ============================================================================

  /**
   * Property 9: Personalization Error Handling
   * For any personalization request with invalid parameters, the Content Personalizer
   * should return a descriptive error message with suggested valid alternatives.
   * 
   * **Validates: Requirements 4.4**
   */
  describe('Property 9: Personalization Error Handling', () => {
    it('should handle invalid complexity preferences gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const invalidProfile: PersonalizationProfile = {
              id: uuidv4(),
              name: 'Invalid Profile',
              demographics: { education_level: 'undergraduate' },
              language_preferences: { primary: LanguageCode.EN },
              complexity_preference: 'invalid_complexity' as any,
              tone_preference: 'professional',
              created_at: new Date(),
              updated_at: new Date()
            };

            // Property: Should handle invalid complexity preference
            // The service should either throw an error or handle it gracefully
            try {
              const result = await service.personalizeContent(genome, invalidProfile);
              
              // If it doesn't throw, it should still produce valid output
              expect(result).toBeDefined();
              expect(result.adaptedUnits.length).toBe(genome.semanticUnits.length);
            } catch (error) {
              // If it throws, error should be descriptive
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message.length).toBeGreaterThan(0);
              }
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle invalid tone preferences gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            const invalidProfile: PersonalizationProfile = {
              id: uuidv4(),
              name: 'Invalid Profile',
              demographics: { education_level: 'undergraduate' },
              language_preferences: { primary: LanguageCode.EN },
              complexity_preference: 'moderate',
              tone_preference: 'super_formal' as any,
              created_at: new Date(),
              updated_at: new Date()
            };

            // Property: Should handle invalid tone preference
            try {
              const result = await service.personalizeContent(genome, invalidProfile);
              
              // If it doesn't throw, it should still produce valid output
              expect(result).toBeDefined();
              expect(result.adaptedUnits.length).toBe(genome.semanticUnits.length);
            } catch (error) {
              // If it throws, error should be descriptive
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message.length).toBeGreaterThan(0);
              }
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle empty demographics gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            // Create profile with empty demographics
            const emptyDemographicsProfile = {
              ...profile,
              demographics: {}
            };

            // Property: Should handle empty demographics without error
            const result = await service.personalizeContent(genome, emptyDemographicsProfile);

            expect(result).toBeDefined();
            expect(result.adaptedUnits.length).toBe(genome.semanticUnits.length);
            expect(result.personalizedMetadata).toBeDefined();

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should handle missing platform requirements gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            // Create profile without platform requirements
            const noplatformProfile = {
              ...profile,
              platform_requirements: undefined
            };

            // Property: Should handle missing platform requirements without error
            const result = await service.personalizeContent(genome, noplatformProfile);

            expect(result).toBeDefined();
            expect(result.adaptedUnits.length).toBe(genome.semanticUnits.length);
            expect(result.personalizedMetadata).toBeDefined();

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should detect and report platform compliance violations', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Artificially violate platform constraints
            if (profile.platform_requirements?.max_length) {
              result.generated_text = 'a'.repeat(profile.platform_requirements.max_length + 100);
            }

            const validation = await service.validatePersonalization(result);

            // Property: Should detect platform violations
            if (profile.platform_requirements?.max_length && result.generated_text) {
              expect(validation.platform_compliance).toBe(false);
              expect(validation.is_valid).toBe(false);
              
              // Property: Should provide descriptive error
              const platformIssue = validation.issues.find(i => i.type === 'platform_violation');
              if (platformIssue) {
                expect(platformIssue.description).toBeDefined();
                expect(platformIssue.description.length).toBeGreaterThan(0);
                expect(platformIssue.severity).toBe('high');
              }
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should detect semantic drift and provide suggestions', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);

            // Artificially lower semantic preservation
            result.personalizedMetadata.semantic_preservation_score = 0.5;

            const validation = await service.validatePersonalization(result);

            // Property: Should detect semantic drift
            expect(validation.semantic_accuracy).toBe(0.5);
            expect(validation.is_valid).toBe(false);

            // Property: Should provide descriptive error with suggestions
            const semanticIssue = validation.issues.find(i => i.type === 'semantic_drift');
            expect(semanticIssue).toBeDefined();
            if (semanticIssue) {
              expect(semanticIssue.description).toBeDefined();
              expect(semanticIssue.description.length).toBeGreaterThan(0);
              expect(semanticIssue.severity).toBe('high');
              expect(semanticIssue.suggested_fix).toBeDefined();
              expect(semanticIssue.suggested_fix!.length).toBeGreaterThan(0);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should handle empty genome gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validPersonalizationProfile,
          async (profile) => {
            const emptyGenome: ContentGenome = {
              id: uuidv4(),
              contentId: uuidv4(),
              semanticUnits: [],
              relationships: [],
              version: 1,
              created_at: new Date(),
              updated_at: new Date(),
              metadata: {
                language: 'en',
                word_count: 0,
                complexity_score: 0,
                quality_score: 0,
                processing_time_ms: 0
              }
            };

            // Property: Should handle empty genome without error
            const result = await service.personalizeContent(emptyGenome, profile);

            expect(result).toBeDefined();
            expect(result.adaptedUnits.length).toBe(0);
            expect(result.generated_text).toBe('');

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should provide recommendations for content improvement', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          async (genome) => {
            // Property: Should generate recommendations for any genome
            const recommendations = await service.generateRecommendations(genome);

            expect(recommendations).toBeDefined();
            expect(Array.isArray(recommendations)).toBe(true);

            // Property: Each recommendation should have required fields
            recommendations.forEach(rec => {
              expect(rec.type).toBeDefined();
              expect(rec.description).toBeDefined();
              expect(rec.description.length).toBeGreaterThan(0);
              expect(rec.confidence).toBeGreaterThanOrEqual(0);
              expect(rec.confidence).toBeLessThanOrEqual(1);
              expect(rec.impact_prediction).toBeDefined();
              expect(['low', 'medium', 'high']).toContain(rec.impact_prediction);
              expect(rec.suggested_changes).toBeDefined();
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should handle extreme platform length constraints', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          fc.integer({ min: 10, max: 50 }),
          async (genome, profile, maxLength) => {
            // Create profile with very short length constraint
            const constrainedProfile = {
              ...profile,
              platform_requirements: {
                platform: 'twitter',
                max_length: maxLength
              }
            };

            // Property: Should handle extreme constraints without error
            const result = await service.personalizeContent(genome, constrainedProfile);

            expect(result).toBeDefined();
            
            // Property: Should respect length constraint
            if (result.generated_text) {
              expect(result.generated_text.length).toBeLessThanOrEqual(maxLength);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });

    it('should provide validation issues with severity levels', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            const result = await service.personalizeContent(genome, profile);
            const validation = await service.validatePersonalization(result);

            // Property: All issues should have valid severity levels
            validation.issues.forEach(issue => {
              expect(issue.type).toBeDefined();
              expect(issue.severity).toBeDefined();
              expect(['low', 'medium', 'high']).toContain(issue.severity);
              expect(issue.description).toBeDefined();
              expect(issue.description.length).toBeGreaterThan(0);
            });

            // Property: High severity issues should make content invalid
            const highSeverityIssues = validation.issues.filter(i => i.severity === 'high');
            if (highSeverityIssues.length > 0) {
              expect(validation.is_valid).toBe(false);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 60000 }
      );
    });
  });

  // ============================================================================
  // Edge Cases and Robustness Tests
  // ============================================================================

  describe('Edge Cases and Robustness', () => {
    it('should handle very long content gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validPersonalizationProfile,
          async (profile) => {
            // Create genome with very long content
            const longUnit: SemanticUnit = {
              id: uuidv4(),
              type: SemanticUnitType.MEANING,
              content: 'a'.repeat(5000) + ' very long content that needs to be personalized',
              confidence: 0.8,
              position: { start: 0, end: 5050 },
              relationships: [],
              meaning: {
                concepts: [{ name: 'test', confidence: 0.8, category: 'general' }],
                intent: { primary: IntentType.INFORM, confidence: 0.8, indicators: [] },
                emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'medium' },
                context: { domain: 'general', audience: 'general', formality: 'formal' }
              }
            };

            const genome: ContentGenome = {
              id: uuidv4(),
              contentId: uuidv4(),
              semanticUnits: [longUnit],
              relationships: [],
              version: 1,
              created_at: new Date(),
              updated_at: new Date(),
              metadata: {
                language: 'en',
                word_count: 1000,
                complexity_score: 0.5,
                quality_score: 0.8,
                processing_time_ms: 100
              }
            };

            // Property: Should handle long content without error
            const result = await service.personalizeContent(genome, profile);

            expect(result).toBeDefined();
            expect(result.adaptedUnits.length).toBe(1);

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should maintain consistency across multiple personalizations of same content', async () => {
      await fc.assert(
        fc.asyncProperty(
          validContentGenome,
          validPersonalizationProfile,
          async (genome, profile) => {
            // Personalize the same content twice with the same profile
            const result1 = await service.personalizeContent(genome, profile);
            const result2 = await service.personalizeContent(genome, profile);

            // Property: Both results should have the same structure
            expect(result1.adaptedUnits.length).toBe(result2.adaptedUnits.length);
            expect(result1.baseGenomeId).toBe(result2.baseGenomeId);

            // Property: Adaptation patterns should be consistent
            result1.adaptedUnits.forEach((unit1, index) => {
              const unit2 = result2.adaptedUnits[index];
              expect(unit1.adaptations.complexity_adjusted).toBe(unit2.adaptations.complexity_adjusted);
              expect(unit1.adaptations.tone_modified).toBe(unit2.adaptations.tone_modified);
              expect(unit1.adaptations.language_adapted).toBe(unit2.adaptations.language_adapted);
              expect(unit1.adaptations.platform_optimized).toBe(unit2.adaptations.platform_optimized);
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should handle special characters in content', async () => {
      await fc.assert(
        fc.asyncProperty(
          validPersonalizationProfile,
          fc.string({ minLength: 20, maxLength: 100 }),
          async (profile, specialContent) => {
            const specialUnit: SemanticUnit = {
              id: uuidv4(),
              type: SemanticUnitType.MEANING,
              content: specialContent,
              confidence: 0.8,
              position: { start: 0, end: specialContent.length },
              relationships: [],
              meaning: {
                concepts: [{ name: 'test', confidence: 0.8, category: 'general' }],
                intent: { primary: IntentType.INFORM, confidence: 0.8, indicators: [] },
                emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'medium' },
                context: { domain: 'general', audience: 'general', formality: 'formal' }
              }
            };

            const genome: ContentGenome = {
              id: uuidv4(),
              contentId: uuidv4(),
              semanticUnits: [specialUnit],
              relationships: [],
              version: 1,
              created_at: new Date(),
              updated_at: new Date(),
              metadata: {
                language: 'en',
                word_count: 10,
                complexity_score: 0.5,
                quality_score: 0.8,
                processing_time_ms: 100
              }
            };

            // Property: Should handle special characters without error
            const result = await service.personalizeContent(genome, profile);

            expect(result).toBeDefined();
            expect(result.adaptedUnits.length).toBe(1);

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });
  });
});

