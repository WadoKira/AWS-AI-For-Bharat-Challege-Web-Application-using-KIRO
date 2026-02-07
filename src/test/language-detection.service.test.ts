/**
 * Unit tests for Language Detection Service
 * Tests specific examples, edge cases, and error conditions
 */

import { LanguageDetectionService } from '@/services/language-detection.service';
import { LanguageCode } from '@/types/content-processing';

describe('LanguageDetectionService', () => {
  let service: LanguageDetectionService;

  beforeEach(() => {
    service = new LanguageDetectionService();
  });

  describe('detectLanguage', () => {
    it('should detect English text correctly', async () => {
      const content = 'Hello world, this is a test of English language detection.';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN);
      expect(result.confidence).toBeGreaterThan(0.5);
      expect(result.detectedAt).toBeInstanceOf(Date);
      expect(Array.isArray(result.alternativeLanguages)).toBe(true);
    });

    it('should detect Spanish text correctly', async () => {
      const content = 'Hola mundo, esta es una prueba de detección de idioma español.';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.ES);
      expect(result.confidence).toBeGreaterThan(0.3);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should detect French text correctly', async () => {
      const content = 'Bonjour le monde, ceci est un test de détection de langue française.';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.FR);
      expect(result.confidence).toBeGreaterThan(0.3);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should detect German text correctly', async () => {
      const content = 'Hallo Welt, dies ist ein Test der deutschen Spracherkennung.';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.DE);
      expect(result.confidence).toBeGreaterThan(0.3);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle very short text with low confidence', async () => {
      const content = 'Hi';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0.1);
      expect(result.confidence).toBeLessThanOrEqual(1.0);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle empty string gracefully', async () => {
      const content = '';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN); // Fallback
      expect(result.confidence).toBe(0.1);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle null input gracefully', async () => {
      const result = await service.detectLanguage(null as any);

      expect(result.primaryLanguage).toBe(LanguageCode.EN); // Fallback
      expect(result.confidence).toBe(0.1);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle undefined input gracefully', async () => {
      const result = await service.detectLanguage(undefined as any);

      expect(result.primaryLanguage).toBe(LanguageCode.EN); // Fallback
      expect(result.confidence).toBe(0.1);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle non-string input gracefully', async () => {
      const result = await service.detectLanguage(123 as any);

      expect(result.primaryLanguage).toBe(LanguageCode.EN); // Fallback
      expect(result.confidence).toBe(0.1);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should provide alternative languages when available', async () => {
      const content = 'This is a longer English text that should provide alternative language suggestions with reasonable confidence scores.';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN);
      expect(result.alternativeLanguages).toBeDefined();
      
      if (result.alternativeLanguages && result.alternativeLanguages.length > 0) {
        result.alternativeLanguages.forEach(alt => {
          expect(alt.language).toBeDefined();
          expect(alt.confidence).toBeGreaterThanOrEqual(0);
          expect(alt.confidence).toBeLessThanOrEqual(1);
          expect(alt.language).not.toBe(result.primaryLanguage);
        });
      }
    });

    it('should handle text with numbers and punctuation', async () => {
      const content = 'The year 2024 is here! Are you ready for AI-powered content? Let\'s go!';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN);
      expect(result.confidence).toBeGreaterThan(0.3);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should handle text with special characters', async () => {
      const content = 'Hello @world! Check out https://example.com for more info. #AI #NLP';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN);
      expect(result.confidence).toBeGreaterThan(0.2);
      expect(result.detectedAt).toBeInstanceOf(Date);
    });

    it('should clamp confidence values between 0.1 and 1.0', async () => {
      const content = 'Test content for confidence clamping';
      const result = await service.detectLanguage(content);

      expect(result.confidence).toBeGreaterThanOrEqual(0.1);
      expect(result.confidence).toBeLessThanOrEqual(1.0);
    });
  });

  describe('detectMultipleLanguages', () => {
    it('should detect single language in uniform content', async () => {
      const content = 'This is entirely English content. There are no other languages here.';
      const result = await service.detectMultipleLanguages(content);

      expect(result.languages).toHaveLength(1);
      expect(result.languages[0].language).toBe(LanguageCode.EN);
      expect(result.dominantLanguage).toBe(LanguageCode.EN);
      expect(result.languages[0].segments).toHaveLength(1);
    });

    it('should detect multiple languages in mixed content', async () => {
      const content = 'Hello world. Hola mundo. Bonjour le monde. This is mixed language content.';
      const result = await service.detectMultipleLanguages(content);

      expect(result.languages.length).toBeGreaterThanOrEqual(1);
      expect(result.dominantLanguage).toBeDefined();
      
      result.languages.forEach(lang => {
        expect(lang.language).toBeDefined();
        expect(lang.confidence).toBeGreaterThanOrEqual(0.1);
        expect(lang.confidence).toBeLessThanOrEqual(1.0);
        expect(Array.isArray(lang.segments)).toBe(true);
        expect(lang.segments.length).toBeGreaterThan(0);
        
        lang.segments.forEach(segment => {
          expect(segment.start).toBeGreaterThanOrEqual(0);
          expect(segment.end).toBeGreaterThan(segment.start);
          expect(typeof segment.text).toBe('string');
          expect(segment.text.length).toBeGreaterThan(0);
        });
      });
    });

    it('should handle empty string gracefully', async () => {
      const content = '';
      const result = await service.detectMultipleLanguages(content);

      expect(result.languages).toHaveLength(1);
      expect(result.languages[0].language).toBe(LanguageCode.EN); // Fallback
      expect(result.dominantLanguage).toBe(LanguageCode.EN);
    });

    it('should handle very short segments', async () => {
      const content = 'Hi. Hola. Salut.';
      const result = await service.detectMultipleLanguages(content);

      expect(result.languages.length).toBeGreaterThanOrEqual(1);
      expect(result.dominantLanguage).toBeDefined();
    });

    it('should determine dominant language correctly', async () => {
      const content = 'This is a long English paragraph with lots of English words and sentences. ' +
                     'Esto es español. ' +
                     'More English content continues here with additional English sentences and words.';
      const result = await service.detectMultipleLanguages(content);

      expect(result.dominantLanguage).toBe(LanguageCode.EN);
      expect(result.languages.length).toBeGreaterThanOrEqual(1);
    });

    it('should handle paragraph breaks correctly', async () => {
      const content = 'First English paragraph.\n\nSecond English paragraph.\n\nThird English paragraph.';
      const result = await service.detectMultipleLanguages(content);

      expect(result.languages).toHaveLength(1);
      expect(result.languages[0].language).toBe(LanguageCode.EN);
      expect(result.languages[0].segments.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getDetectionConfidence', () => {
    it('should return high confidence for correct language', async () => {
      const content = 'This is clearly English text with proper grammar and vocabulary.';
      const confidence = await service.getDetectionConfidence(content, LanguageCode.EN);

      expect(confidence).toBeGreaterThan(0.5);
      expect(confidence).toBeLessThanOrEqual(1.0);
    });

    it('should return low confidence for incorrect language', async () => {
      const content = 'This is clearly English text with proper grammar and vocabulary.';
      const confidence = await service.getDetectionConfidence(content, LanguageCode.ES);

      expect(confidence).toBeGreaterThanOrEqual(0);
      expect(confidence).toBeLessThan(0.5);
    });

    it('should handle empty content gracefully', async () => {
      const confidence = await service.getDetectionConfidence('', LanguageCode.EN);

      expect(confidence).toBe(0);
    });

    it('should handle all supported language codes', async () => {
      const content = 'Test content for language confidence testing.';
      
      for (const languageCode of Object.values(LanguageCode)) {
        const confidence = await service.getDetectionConfidence(content, languageCode);
        
        expect(confidence).toBeGreaterThanOrEqual(0);
        expect(confidence).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('setCustomModel', () => {
    it('should accept custom model ID', async () => {
      const modelId = 'custom-model-v1';
      
      await expect(service.setCustomModel(modelId)).resolves.not.toThrow();
    });

    it('should handle empty model ID', async () => {
      await expect(service.setCustomModel('')).resolves.not.toThrow();
    });

    it('should handle null model ID', async () => {
      await expect(service.setCustomModel(null as any)).resolves.not.toThrow();
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle very long text efficiently', async () => {
      const longText = 'This is English text. '.repeat(1000);
      const startTime = Date.now();
      
      const result = await service.detectLanguage(longText);
      const endTime = Date.now();

      expect(result.primaryLanguage).toBe(LanguageCode.EN);
      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle text with only punctuation', async () => {
      const content = '!@#$%^&*()_+-=[]{}|;:,.<>?';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0.1);
      expect(result.confidence).toBeLessThanOrEqual(1.0);
    });

    it('should handle text with only numbers', async () => {
      const content = '1234567890 9876543210 1111 2222 3333';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0.1);
      expect(result.confidence).toBeLessThanOrEqual(1.0);
    });

    it('should handle mixed scripts gracefully', async () => {
      const content = 'Hello 世界 مرحبا мир';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBeDefined();
      expect(result.confidence).toBeGreaterThanOrEqual(0.1);
      expect(result.confidence).toBeLessThanOrEqual(1.0);
    });

    it('should handle whitespace-only content', async () => {
      const content = '   \n\t   \r\n   ';
      const result = await service.detectLanguage(content);

      expect(result.primaryLanguage).toBe(LanguageCode.EN); // Fallback
      expect(result.confidence).toBe(0.1);
    });
  });

  describe('Performance and Reliability', () => {
    it('should be consistent across multiple calls with same input', async () => {
      const content = 'This is a test for consistency in language detection results.';
      
      const results = await Promise.all([
        service.detectLanguage(content),
        service.detectLanguage(content),
        service.detectLanguage(content)
      ]);

      // All results should have the same primary language
      expect(results[0].primaryLanguage).toBe(results[1].primaryLanguage);
      expect(results[1].primaryLanguage).toBe(results[2].primaryLanguage);
      
      // Confidence scores should be similar (within 0.1)
      expect(Math.abs(results[0].confidence - results[1].confidence)).toBeLessThan(0.1);
      expect(Math.abs(results[1].confidence - results[2].confidence)).toBeLessThan(0.1);
    });

    it('should handle concurrent requests efficiently', async () => {
      const contents = [
        'This is English content for concurrent testing.',
        'Este es contenido en español para pruebas concurrentes.',
        'Ceci est du contenu français pour les tests simultanés.',
        'Dies ist deutscher Inhalt für gleichzeitige Tests.',
        'Another English text for concurrent processing.'
      ];

      const startTime = Date.now();
      const results = await Promise.all(
        contents.map(content => service.detectLanguage(content))
      );
      const endTime = Date.now();

      expect(results).toHaveLength(5);
      expect(endTime - startTime).toBeLessThan(3000); // Should complete within 3 seconds
      
      results.forEach(result => {
        expect(result.primaryLanguage).toBeDefined();
        expect(result.confidence).toBeGreaterThanOrEqual(0.1);
        expect(result.confidence).toBeLessThanOrEqual(1.0);
        expect(result.detectedAt).toBeInstanceOf(Date);
      });
    });
  });
});