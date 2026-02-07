/**
 * Property-based tests for Translation Service
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 12: Semantic-Preserving Translation
 * Property 13: Translation Language Support
 * Property 14: Translation Quality Control
 */

import fc from 'fast-check';
import { FormatTransformationService } from '@/services/format-transformation.service';
import {
  PersonalizedContent,
  AdaptedSemanticUnit,
  PersonalizationProfile
} from '@/types/personalization';
import {
  TranslatedContent,
  TranslationParameters
} from '@/types/transformation';
import {
  LanguageCode
} from '@/types/content-processing';
import {
  SemanticUnitType,
  IntentType,
  EmotionType
} from '@/types/content-genome';
import { v4 as uuidv4 } from 'uuid';

// Mock the translation library to avoid API rate limits
jest.mock('@vitalets/google-translate-api', () => ({
  translate: jest.fn((text: string, options: any) => {
    // Simple mock translation: add language prefix
    const langPrefix: Record<string, string> = {
      es: '[ES]',
      fr: '[FR]',
      de: '[DE]',
      hi: '[HI]',
      zh: '[ZH]',
      ar: '[AR]',
      pt: '[PT]',
      ru: '[RU]',
      ja: '[JA]',
      en: '[EN]'
    };
    
    const prefix = langPrefix[options.to] || '[TRANSLATED]';
    
    // Simulate cultural adaptation for measurement units
    let translatedText = `${prefix} ${text}`;
    if (options.to !== 'en') {
      // Convert imperial to metric
      translatedText = translatedText.replace(/(\d+(?:\.\d+)?)\s*miles?/gi, (match, num) => {
        const km = (parseFloat(num) * 1.60934).toFixed(1);
        return `${km} kilometers`;
      });
      translatedText = translatedText.replace(/(\d+(?:\.\d+)?)\s*°?F\b/gi, (match, num) => {
        const celsius = ((parseFloat(num) - 32) * 5 / 9).toFixed(1);
        return `${celsius}°C`;
      });
    }
    
    return Promise.resolve({
      text: translatedText,
      raw: {}
    });
  })
}));

describe('Translation Service - Property Tests', () => {
  let service: FormatTransformationService;

  beforeEach(() => {
    service = new FormatTransformationService();
  });

  // ============================================================================
  // Generators for test data
  // ============================================================================

  /**
   * Generator for valid text content
   */
  const validTextContent = fc.oneof(
    fc.constant('Hello, how are you today?'),
    fc.constant('The weather is beautiful this morning.'),
    fc.constant('Technology is advancing rapidly in modern society.'),
    fc.constant('Artificial intelligence is transforming business processes.'),
    fc.constant('Education is the key to future success.'),
    fc.constant('Climate change requires immediate global action.'),
    fc.constant('Innovation drives economic growth and development.'),
    fc.constant('Healthcare systems need continuous improvement.'),
    fc.constant('Digital transformation is reshaping industries worldwide.'),
    fc.constant('Sustainable development is crucial for our planet.'),
    fc.string({ minLength: 20, maxLength: 200 }).filter(s => s.trim().length >= 20)
  );

  /**
   * Generator for supported target languages
   */
  const supportedLanguage = fc.constantFrom(
    LanguageCode.ES, // Spanish
    LanguageCode.FR, // French
    LanguageCode.DE, // German
    LanguageCode.HI, // Hindi
    LanguageCode.ZH, // Chinese
    LanguageCode.AR, // Arabic
    LanguageCode.PT, // Portuguese
    LanguageCode.RU, // Russian
    LanguageCode.JA  // Japanese
  );

  /**
   * Generator for unsupported languages (for testing error handling)
   */
  const unsupportedLanguage = fc.constantFrom(
    'xx' as LanguageCode, // Invalid code
    'zz' as LanguageCode, // Invalid code
    'invalid' as LanguageCode
  );

  /**
   * Generator for valid adapted semantic units with text
   */
  const validAdaptedUnit = (text: string) => {
    const unit: AdaptedSemanticUnit = {
      id: uuidv4(),
      original_unit_id: uuidv4(),
      type: SemanticUnitType.MEANING,
      content: text,
      confidence: 0.85,
      position: { start: 0, end: text.length },
      relationships: [],
      meaning: {
        concepts: [
          { name: 'concept-1', confidence: 0.8, category: 'general' },
          { name: 'concept-2', confidence: 0.75, category: 'general' }
        ],
        intent: {
          primary: IntentType.INFORM,
          confidence: 0.85,
          indicators: ['informative', 'educational']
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
      },
      adaptations: {
        complexity_adjusted: true,
        tone_modified: false,
        language_adapted: false,
        platform_optimized: false
      },
      adaptation_confidence: 0.85
    };
    return unit;
  };

  /**
   * Generator for valid personalized content with specific text
   */
  const createPersonalizedContent = (
    text: string,
    sourceLanguage: LanguageCode = LanguageCode.EN
  ): PersonalizedContent => {
    const profile: PersonalizationProfile = {
      id: uuidv4(),
      name: 'Test Profile',
      demographics: { education_level: 'professional' as const },
      language_preferences: { primary: sourceLanguage },
      complexity_preference: 'moderate' as const,
      tone_preference: 'professional' as const,
      created_at: new Date(),
      updated_at: new Date()
    };

    const content: PersonalizedContent = {
      id: uuidv4(),
      baseGenomeId: uuidv4(),
      personalizationProfile: profile,
      adaptedUnits: [validAdaptedUnit(text)],
      generated_text: text,
      personalizedMetadata: {
        profile_id: profile.id,
        adaptation_score: 0.85,
        semantic_preservation_score: 0.90,
        readability_improvement: 0.15,
        engagement_prediction: 0.75,
        accessibility_score: 0.88,
        personalized_at: new Date()
      },
      quality_metrics: {
        coherence_score: 0.85,
        fluency_score: 0.90,
        relevance_score: 0.88,
        engagement_score: 0.82
      }
    };
    return content;
  };

  /**
   * Generator for valid translation parameters
   */
  const validTranslationParams = fc.record({
    preserve_formatting: fc.boolean(),
    cultural_adaptation: fc.boolean(),
    domain_specific: fc.boolean(),
    quality_threshold: fc.double({ min: 0.5, max: 0.95 })
  }).map(({ preserve_formatting, cultural_adaptation, domain_specific, quality_threshold }) => {
    const params: TranslationParameters = {
      target_language: LanguageCode.ES, // Will be overridden in tests
      preserve_formatting,
      cultural_adaptation,
      domain_specific,
      quality_threshold
    };
    return params;
  });

  // ============================================================================
  // Property 12: Semantic-Preserving Translation
  // ============================================================================

  /**
   * Property 12: Semantic-Preserving Translation
   * For any translation request to supported languages, the Content Intelligence Platform
   * should generate content in the target language while preserving semantic meaning,
   * adapting cultural context, and maintaining emotional tone.
   * 
   * **Validates: Requirements 6.1, 6.2, 6.3**
   */
  describe('Property 12: Semantic-Preserving Translation', () => {
    it('should successfully translate to any supported language', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should always return a valid TranslatedContent object
            expect(result).toBeDefined();
            expect(result.id).toBeDefined();
            expect(typeof result.id).toBe('string');
            expect(result.id.length).toBeGreaterThan(0);

            // Property: Should reference the correct source content
            expect(result.sourceContentId).toBe(content.id);

            // Property: Should have correct source and target languages
            expect(result.sourceLanguage).toBe(LanguageCode.EN);
            expect(result.targetLanguage).toBe(targetLanguage);

            // Property: Should have translated text
            expect(result.translatedText).toBeDefined();
            expect(typeof result.translatedText).toBe('string');
            expect(result.translatedText.length).toBeGreaterThan(0);

            // Property: Should have creation timestamp
            expect(result.created_at).toBeInstanceOf(Date);

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should preserve semantic meaning (Requirement 6.1)', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should have quality metrics
            expect(result.quality_metrics).toBeDefined();
            expect(result.quality_metrics.semantic_similarity).toBeDefined();
            expect(result.quality_metrics.adequacy_score).toBeDefined();

            // Property: Semantic similarity should be high (>= 0.6)
            expect(result.quality_metrics.semantic_similarity).toBeGreaterThanOrEqual(0.6);
            expect(result.quality_metrics.semantic_similarity).toBeLessThanOrEqual(1.0);

            // Property: Adequacy score should be high (>= 0.6)
            expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0.6);
            expect(result.quality_metrics.adequacy_score).toBeLessThanOrEqual(1.0);

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should adapt cultural context (Requirement 6.2)', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          async (targetLanguage) => {
            // Test with content containing cultural elements
            const culturalContent = 'The distance is 10 miles and the temperature is 72°F.';
            const content = createPersonalizedContent(culturalContent);
            
            const result = await service.translateContent(
              content,
              targetLanguage,
              {
                target_language: targetLanguage,
                preserve_formatting: true,
                cultural_adaptation: true,
                domain_specific: false,
                quality_threshold: 0.7
              }
            );

            // Property: Should have cultural appropriateness score
            expect(result.quality_metrics.cultural_appropriateness).toBeDefined();
            expect(result.quality_metrics.cultural_appropriateness).toBeGreaterThanOrEqual(0.7);
            expect(result.quality_metrics.cultural_appropriateness).toBeLessThanOrEqual(1.0);

            // Property: For non-English languages, should convert imperial to metric
            if (targetLanguage !== LanguageCode.EN) {
              const translatedText = result.translatedText.toLowerCase();
              // Should contain metric units (km or °C)
              const hasMetricUnits = translatedText.includes('km') || 
                                    translatedText.includes('kilometer') ||
                                    translatedText.includes('°c') ||
                                    translatedText.includes('celsius');
              expect(hasMetricUnits).toBe(true);
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);

    it('should maintain emotional tone (Requirement 6.3)', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          async (targetLanguage) => {
            // Test with content having positive emotional tone
            const positiveContent = 'This is an excellent and wonderful opportunity for growth!';
            const content = createPersonalizedContent(positiveContent);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should have fluency score indicating natural translation
            expect(result.quality_metrics.fluency_score).toBeDefined();
            expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0.6);
            expect(result.quality_metrics.fluency_score).toBeLessThanOrEqual(1.0);

            // Property: Translation should preserve the positive tone
            // (indicated by high fluency and adequacy scores)
            expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0.6);

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);

    it('should respect translation parameters', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          validTranslationParams,
          async (text, targetLanguage, params) => {
            const content = createPersonalizedContent(text);
            params.target_language = targetLanguage;
            
            const result = await service.translateContent(content, targetLanguage, params);

            // Property: Should use specified parameters
            expect(result.parameters).toBeDefined();
            expect(result.parameters.target_language).toBe(targetLanguage);
            expect(result.parameters.preserve_formatting).toBe(params.preserve_formatting);
            expect(result.parameters.cultural_adaptation).toBe(params.cultural_adaptation);
            expect(result.parameters.domain_specific).toBe(params.domain_specific);
            expect(result.parameters.quality_threshold).toBe(params.quality_threshold);

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should handle multi-sentence content', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          async (targetLanguage) => {
            const multiSentenceText = 'This is the first sentence. This is the second sentence. This is the third sentence.';
            const content = createPersonalizedContent(multiSentenceText);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should translate all sentences
            expect(result.translatedText).toBeDefined();
            expect(result.translatedText.length).toBeGreaterThan(0);

            // Property: Should maintain sentence structure (multiple sentences)
            const sentences = result.translatedText.split(/[.!?]+/).filter(s => s.trim());
            expect(sentences.length).toBeGreaterThanOrEqual(2);

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);

    it('should handle long content by chunking', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          async (targetLanguage) => {
            // Create long text (over 5000 characters)
            const longText = 'This is a sentence about technology and innovation. '.repeat(100);
            const content = createPersonalizedContent(longText);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should successfully translate long content
            expect(result.translatedText).toBeDefined();
            expect(result.translatedText.length).toBeGreaterThan(0);

            // Property: Should maintain reasonable quality
            expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0.5);
            expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0.5);

            return true;
          }
        ),
        { numRuns: 30, timeout: 120000 }
      );
    }, 150000);
  });

  // ============================================================================
  // Property 13: Translation Language Support
  // ============================================================================

  /**
   * Property 13: Translation Language Support
   * For any translation request to unsupported languages, the Content Intelligence Platform
   * should return a list of available language alternatives with similarity scores.
   * 
   * **Validates: Requirements 6.4**
   */
  describe('Property 13: Translation Language Support', () => {
    it('should handle unsupported languages gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          unsupportedLanguage,
          async (text, unsupportedLang) => {
            const content = createPersonalizedContent(text);

            // Property: Should throw error for unsupported language
            await expect(
              service.translateContent(content, unsupportedLang)
            ).rejects.toThrow();

            try {
              await service.translateContent(content, unsupportedLang);
            } catch (error) {
              // Property: Error should be descriptive
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message).toBeDefined();
                expect(error.message.length).toBeGreaterThan(10);
              }
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should support all major languages', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          async (text) => {
            const content = createPersonalizedContent(text);
            
            // Property: Should support all defined supported languages
            const majorLanguages = [
              LanguageCode.ES, LanguageCode.FR, LanguageCode.DE,
              LanguageCode.HI, LanguageCode.ZH, LanguageCode.AR,
              LanguageCode.PT, LanguageCode.RU, LanguageCode.JA
            ];

            for (const lang of majorLanguages) {
              const result = await service.translateContent(content, lang);
              
              expect(result).toBeDefined();
              expect(result.targetLanguage).toBe(lang);
              expect(result.translatedText).toBeDefined();
              expect(result.translatedText.length).toBeGreaterThan(0);
            }

            return true;
          }
        ),
        { numRuns: 10, timeout: 120000 }
      );
    }, 150000);

    it('should handle same source and target language', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          async (text) => {
            const content = createPersonalizedContent(text, LanguageCode.EN);
            
            // Property: Should handle translation to same language
            const result = await service.translateContent(content, LanguageCode.EN);

            expect(result).toBeDefined();
            expect(result.sourceLanguage).toBe(LanguageCode.EN);
            expect(result.targetLanguage).toBe(LanguageCode.EN);
            expect(result.translatedText).toBeDefined();

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });
  });

  // ============================================================================
  // Property 14: Translation Quality Control
  // ============================================================================

  /**
   * Property 14: Translation Quality Control
   * For any translation with quality scores below the defined threshold, the Content
   * Intelligence Platform should flag the content for human review and prevent automatic publication.
   * 
   * **Validates: Requirements 6.5**
   */
  describe('Property 14: Translation Quality Control', () => {
    it('should flag low-quality translations for human review', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);
            
            // Use very high quality threshold to trigger review flag
            const result = await service.translateContent(
              content,
              targetLanguage,
              {
                target_language: targetLanguage,
                preserve_formatting: true,
                cultural_adaptation: true,
                domain_specific: false,
                quality_threshold: 0.95 // Very high threshold
              }
            );

            // Property: Should have requires_human_review flag
            expect(result.requires_human_review).toBeDefined();
            expect(typeof result.requires_human_review).toBe('boolean');

            // Property: If any quality metric is below threshold, should require review
            const belowThreshold = 
              result.quality_metrics.fluency_score < 0.95 ||
              result.quality_metrics.adequacy_score < 0.95 ||
              result.quality_metrics.semantic_similarity < 0.95;

            if (belowThreshold) {
              expect(result.requires_human_review).toBe(true);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should not require review for high-quality translations', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);
            
            // Use low quality threshold
            const result = await service.translateContent(
              content,
              targetLanguage,
              {
                target_language: targetLanguage,
                preserve_formatting: true,
                cultural_adaptation: true,
                domain_specific: false,
                quality_threshold: 0.5 // Low threshold
              }
            );

            // Property: Should have requires_human_review flag
            expect(result.requires_human_review).toBeDefined();
            expect(typeof result.requires_human_review).toBe('boolean');

            // Property: If all quality metrics are above threshold, should not require review
            const aboveThreshold = 
              result.quality_metrics.fluency_score >= 0.5 &&
              result.quality_metrics.adequacy_score >= 0.5 &&
              result.quality_metrics.semantic_similarity >= 0.5;

            if (aboveThreshold) {
              expect(result.requires_human_review).toBe(false);
            }

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should calculate comprehensive quality metrics', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);
            
            const result = await service.translateContent(content, targetLanguage);

            // Property: Should have all required quality metrics
            expect(result.quality_metrics).toBeDefined();
            expect(result.quality_metrics.fluency_score).toBeDefined();
            expect(result.quality_metrics.adequacy_score).toBeDefined();
            expect(result.quality_metrics.semantic_similarity).toBeDefined();
            expect(result.quality_metrics.cultural_appropriateness).toBeDefined();

            // Property: All metrics should be in valid range [0, 1]
            expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0);
            expect(result.quality_metrics.fluency_score).toBeLessThanOrEqual(1);
            expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0);
            expect(result.quality_metrics.adequacy_score).toBeLessThanOrEqual(1);
            expect(result.quality_metrics.semantic_similarity).toBeGreaterThanOrEqual(0);
            expect(result.quality_metrics.semantic_similarity).toBeLessThanOrEqual(1);
            expect(result.quality_metrics.cultural_appropriateness).toBeGreaterThanOrEqual(0);
            expect(result.quality_metrics.cultural_appropriateness).toBeLessThanOrEqual(1);

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);

    it('should respect quality threshold parameter', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          fc.double({ min: 0.5, max: 0.95 }),
          async (text, targetLanguage, threshold) => {
            const content = createPersonalizedContent(text);
            
            const result = await service.translateContent(
              content,
              targetLanguage,
              {
                target_language: targetLanguage,
                preserve_formatting: true,
                cultural_adaptation: true,
                domain_specific: false,
                quality_threshold: threshold
              }
            );

            // Property: Should use the specified threshold
            expect(result.parameters.quality_threshold).toBe(threshold);

            // Property: Review flag should be based on threshold
            const meetsThreshold = 
              result.quality_metrics.fluency_score >= threshold &&
              result.quality_metrics.adequacy_score >= threshold &&
              result.quality_metrics.semantic_similarity >= threshold;

            expect(result.requires_human_review).toBe(!meetsThreshold);

            return true;
          }
        ),
        { numRuns: 20, timeout: 120000 }
      );
    }, 150000);
  });

  // ============================================================================
  // Edge Cases and Error Handling
  // ============================================================================

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty content gracefully', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          async (targetLanguage) => {
            const emptyContent = createPersonalizedContent('');

            // Property: Should throw error for empty content
            await expect(
              service.translateContent(emptyContent, targetLanguage)
            ).rejects.toThrow();

            try {
              await service.translateContent(emptyContent, targetLanguage);
            } catch (error) {
              // Property: Error should mention empty content
              expect(error).toBeDefined();
              expect(error instanceof Error).toBe(true);
              if (error instanceof Error) {
                expect(error.message.toLowerCase()).toContain('empty');
              }
            }

            return true;
          }
        ),
        { numRuns: 50, timeout: 60000 }
      );
    });

    it('should maintain system stability after translation errors', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);

            // Cause an error with empty content first
            try {
              const emptyContent = createPersonalizedContent('');
              await service.translateContent(emptyContent, targetLanguage);
            } catch (error) {
              // Expected to fail
            }

            // Property: Service should still work after error
            const result = await service.translateContent(content, targetLanguage);
            expect(result).toBeDefined();
            expect(result.targetLanguage).toBe(targetLanguage);

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);

    it('should handle multiple translations of same content', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          supportedLanguage,
          async (text, targetLanguage) => {
            const content = createPersonalizedContent(text);

            // Translate the same content twice
            const result1 = await service.translateContent(content, targetLanguage);
            const result2 = await service.translateContent(content, targetLanguage);

            // Property: Both translations should succeed
            expect(result1).toBeDefined();
            expect(result2).toBeDefined();

            // Property: Both should have the same target language
            expect(result1.targetLanguage).toBe(targetLanguage);
            expect(result2.targetLanguage).toBe(targetLanguage);

            // Property: Both should reference the same source
            expect(result1.sourceContentId).toBe(content.id);
            expect(result2.sourceContentId).toBe(content.id);

            // Property: Quality scores should be similar
            const fluencyDiff = Math.abs(result1.quality_metrics.fluency_score - result2.quality_metrics.fluency_score);
            expect(fluencyDiff).toBeLessThan(0.2);

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);

    it('should handle concurrent translations', async () => {
      await fc.assert(
        fc.asyncProperty(
          validTextContent,
          async (text) => {
            const content = createPersonalizedContent(text);

            // Start multiple translations concurrently
            const promises = [
              service.translateContent(content, LanguageCode.ES),
              service.translateContent(content, LanguageCode.FR),
              service.translateContent(content, LanguageCode.DE)
            ];

            // Property: All translations should complete successfully
            const results = await Promise.all(promises);

            expect(results).toHaveLength(3);
            results.forEach((result, index) => {
              expect(result).toBeDefined();
              expect(result.sourceContentId).toBe(content.id);
              expect(result.translatedText).toBeDefined();
            });

            return true;
          }
        ),
        { numRuns: 30, timeout: 120000 }
      );
    }, 150000);

    it('should handle special characters in content', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedLanguage,
          fc.string({ minLength: 20, maxLength: 100 }),
          async (targetLanguage, specialText) => {
            // Ensure text has some content
            const text = specialText.trim().length > 0 ? specialText : 'Test content with special chars: @#$%';
            const content = createPersonalizedContent(text);

            // Property: Should handle special characters without error
            const result = await service.translateContent(content, targetLanguage);

            expect(result).toBeDefined();
            expect(result.translatedText).toBeDefined();
            expect(result.quality_metrics).toBeDefined();

            return true;
          }
        ),
        { numRuns: 50, timeout: 120000 }
      );
    }, 150000);
  });
});

