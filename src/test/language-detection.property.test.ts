/**
 * Property-based tests for Language Detection Service
 * Tests universal properties that should hold across all valid inputs
 * Feature: bharatcontent-ai, Property 2: Language Detection Accuracy
 * **Validates: Requirements 1.4**
 */

import * as fc from 'fast-check';
import { LanguageDetectionService } from '@/services/language-detection.service';
import { LanguageCode } from '@/types/content-processing';

describe('LanguageDetectionService - Property Tests', () => {
  let service: LanguageDetectionService;

  beforeEach(() => {
    service = new LanguageDetectionService();
  });

  describe('Property 2: Language Detection Accuracy', () => {
    /**
     * Property: For any uploaded content containing text, the Language Detector 
     * should identify the primary language with measurable confidence, returning 
     * a valid language code and confidence score.
     * **Validates: Requirements 1.4**
     */
    it('should always return valid language detection results for any text input', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate various text inputs
          fc.oneof(
            fc.string({ minLength: 1, maxLength: 1000 }), // Random strings
            fc.lorem({ maxCount: 50 }), // Lorem ipsum text
            fc.constantFrom(
              // Known language samples
              'Hello world, this is English text.',
              'Hola mundo, esto es texto en español.',
              'Bonjour le monde, ceci est du texte français.',
              'Hallo Welt, das ist deutscher Text.',
              'Привет мир, это русский текст.',
              'こんにちは世界、これは日本語のテキストです。',
              'مرحبا بالعالم، هذا نص عربي.',
              'Olá mundo, este é texto português.',
              'नमस्ते दुनिया, यह हिंदी पाठ है।',
              '你好世界，这是中文文本。'
            ),
            // Mixed content
            fc.array(fc.lorem({ maxCount: 10 }), { minLength: 1, maxLength: 5 }).map(arr => arr.join(' ')),
            // Edge cases
            fc.constantFrom('', '   ', '\n\t\r', '123456', '!@#$%^&*()')
          ),
          async (content: string) => {
            const result = await service.detectLanguage(content);

            // Property: Always returns a valid LanguageCode
            expect(Object.values(LanguageCode)).toContain(result.primaryLanguage);

            // Property: Confidence is always between 0.1 and 1.0 (inclusive)
            expect(result.confidence).toBeGreaterThanOrEqual(0.1);
            expect(result.confidence).toBeLessThanOrEqual(1.0);

            // Property: Detection timestamp is always present and recent
            expect(result.detectedAt).toBeInstanceOf(Date);
            expect(result.detectedAt.getTime()).toBeLessThanOrEqual(Date.now());
            expect(result.detectedAt.getTime()).toBeGreaterThan(Date.now() - 10000); // Within last 10 seconds

            // Property: Alternative languages (if present) have valid structure
            if (result.alternativeLanguages) {
              expect(Array.isArray(result.alternativeLanguages)).toBe(true);
              
              result.alternativeLanguages.forEach(alt => {
                expect(Object.values(LanguageCode)).toContain(alt.language);
                expect(alt.confidence).toBeGreaterThanOrEqual(0);
                expect(alt.confidence).toBeLessThanOrEqual(1.0);
                expect(alt.language).not.toBe(result.primaryLanguage); // Alternatives should be different from primary
              });

              // Property: Alternatives should be sorted by confidence (descending)
              for (let i = 1; i < result.alternativeLanguages.length; i++) {
                expect(result.alternativeLanguages[i-1].confidence)
                  .toBeGreaterThanOrEqual(result.alternativeLanguages[i].confidence);
              }
            }

            // Property: For non-empty meaningful text, confidence should be reasonable
            const meaningfulText = content.trim().replace(/[^a-zA-Z\s]/g, '');
            if (meaningfulText.length > 10) {
              expect(result.confidence).toBeGreaterThan(0.2);
            }
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should handle multi-language detection consistently', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(
            fc.oneof(
              fc.constantFrom(
                'This is English text.',
                'Este es texto español.',
                'Ceci est du texte français.',
                'Das ist deutscher Text.',
                'Questo è testo italiano.'
              )
            ),
            { minLength: 1, maxLength: 10 }
          ),
          async (textSegments: string[]) => {
            const content = textSegments.join(' ');
            const result = await service.detectMultipleLanguages(content);

            // Property: Always returns at least one language
            expect(result.languages.length).toBeGreaterThanOrEqual(1);

            // Property: Dominant language is always valid
            expect(Object.values(LanguageCode)).toContain(result.dominantLanguage);

            // Property: All detected languages have valid structure
            result.languages.forEach(lang => {
              expect(Object.values(LanguageCode)).toContain(lang.language);
              expect(lang.confidence).toBeGreaterThanOrEqual(0.1);
              expect(lang.confidence).toBeLessThanOrEqual(1.0);
              expect(Array.isArray(lang.segments)).toBe(true);
              expect(lang.segments.length).toBeGreaterThan(0);

              // Property: All segments have valid positions
              lang.segments.forEach(segment => {
                expect(segment.start).toBeGreaterThanOrEqual(0);
                expect(segment.end).toBeGreaterThan(segment.start);
                expect(segment.end).toBeLessThanOrEqual(content.length);
                expect(typeof segment.text).toBe('string');
                expect(segment.text.length).toBeGreaterThan(0);
              });
            });

            // Property: Dominant language should be present in detected languages
            const dominantLanguageFound = result.languages.some(
              lang => lang.language === result.dominantLanguage
            );
            expect(dominantLanguageFound).toBe(true);
          }
        ),
        { numRuns: 50, timeout: 30000 }
      );
    });

    it('should provide consistent confidence scores for language hypotheses', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 200 }),
          fc.constantFrom(...Object.values(LanguageCode)),
          async (content: string, languageCode: LanguageCode) => {
            const confidence = await service.getDetectionConfidence(content, languageCode);

            // Property: Confidence is always between 0 and 1 (inclusive)
            expect(confidence).toBeGreaterThanOrEqual(0);
            expect(confidence).toBeLessThanOrEqual(1);

            // Property: Confidence should be consistent across multiple calls
            const confidence2 = await service.getDetectionConfidence(content, languageCode);
            expect(Math.abs(confidence - confidence2)).toBeLessThan(0.01); // Very small tolerance for floating point
          }
        ),
        { numRuns: 50, timeout: 20000 }
      );
    });

    it('should handle edge cases gracefully without throwing errors', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.oneof(
            fc.constant(''), // Empty string
            fc.constant(null), // Null
            fc.constant(undefined), // Undefined
            fc.integer(), // Numbers
            fc.boolean(), // Booleans
            fc.array(fc.char()), // Array of characters
            fc.object(), // Objects
            fc.string({ maxLength: 0 }), // Empty string via generator
            fc.string({ minLength: 1, maxLength: 5 }).map(() => '   '), // Whitespace only
            fc.string({ minLength: 1, maxLength: 10 }).map(() => '123456789'), // Numbers only
            fc.string({ minLength: 1, maxLength: 10 }).map(() => '!@#$%^&*()') // Symbols only
          ),
          async (input: any) => {
            // Property: Service should never throw errors, always return valid results
            const result = await service.detectLanguage(input);

            expect(result).toBeDefined();
            expect(Object.values(LanguageCode)).toContain(result.primaryLanguage);
            expect(result.confidence).toBeGreaterThanOrEqual(0.1);
            expect(result.confidence).toBeLessThanOrEqual(1.0);
            expect(result.detectedAt).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20, timeout: 20000 }
      );
    });

    it('should maintain performance characteristics under load', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.array(fc.lorem({ maxCount: 20 }), { minLength: 5, maxLength: 20 }),
          async (textArray: string[]) => {
            const startTime = Date.now();
            
            // Property: Concurrent processing should complete within reasonable time
            const results = await Promise.all(
              textArray.map(text => service.detectLanguage(text))
            );
            
            const endTime = Date.now();
            const processingTime = endTime - startTime;

            // Property: Processing time should be reasonable (less than 10 seconds for up to 20 texts)
            expect(processingTime).toBeLessThan(10000);

            // Property: All results should be valid
            expect(results).toHaveLength(textArray.length);
            results.forEach(result => {
              expect(Object.values(LanguageCode)).toContain(result.primaryLanguage);
              expect(result.confidence).toBeGreaterThanOrEqual(0.1);
              expect(result.confidence).toBeLessThanOrEqual(1.0);
            });
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should be deterministic for identical inputs', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.lorem({ maxCount: 30 }),
          async (content: string) => {
            // Property: Same input should produce same results
            const [result1, result2, result3] = await Promise.all([
              service.detectLanguage(content),
              service.detectLanguage(content),
              service.detectLanguage(content)
            ]);

            // Primary language should be consistent
            expect(result1.primaryLanguage).toBe(result2.primaryLanguage);
            expect(result2.primaryLanguage).toBe(result3.primaryLanguage);

            // Confidence should be very similar (allowing for minor floating point differences)
            expect(Math.abs(result1.confidence - result2.confidence)).toBeLessThan(0.01);
            expect(Math.abs(result2.confidence - result3.confidence)).toBeLessThan(0.01);

            // Alternative languages count should be consistent
            const alt1Count = result1.alternativeLanguages?.length || 0;
            const alt2Count = result2.alternativeLanguages?.length || 0;
            const alt3Count = result3.alternativeLanguages?.length || 0;
            
            expect(alt1Count).toBe(alt2Count);
            expect(alt2Count).toBe(alt3Count);
          }
        ),
        { numRuns: 30, timeout: 20000 }
      );
    });

    it('should handle custom model setting without affecting core functionality', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 50 }), // Model ID
          fc.lorem({ maxCount: 20 }), // Test content
          async (modelId: string, content: string) => {
            // Property: Setting custom model should not break detection
            await service.setCustomModel(modelId);
            
            const result = await service.detectLanguage(content);

            expect(Object.values(LanguageCode)).toContain(result.primaryLanguage);
            expect(result.confidence).toBeGreaterThanOrEqual(0.1);
            expect(result.confidence).toBeLessThanOrEqual(1.0);
            expect(result.detectedAt).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 20, timeout: 15000 }
      );
    });
  });
});
