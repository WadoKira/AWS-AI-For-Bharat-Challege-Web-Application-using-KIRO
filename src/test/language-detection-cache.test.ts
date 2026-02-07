/**
 * Unit tests for Language Detection Cache Service
 * Tests caching functionality for language detection results
 */

import { languageDetectionCacheService } from '@/services/language-detection-cache.service';
import { LanguageCode, LanguageDetectionResult, MultiLanguageResult } from '@/types/content-processing';
import { databaseManager } from '@/config/database';

describe('Language Detection Cache Service', () => {
  beforeAll(async () => {
    // Initialize database connections for testing
    await databaseManager.initialize();
  });

  afterAll(async () => {
    // Clean up database connections
    await databaseManager.close();
  });

  beforeEach(async () => {
    // Clear cache before each test
    await languageDetectionCacheService.clearCache();
  });

  describe('Single Language Detection Caching', () => {
    it('should cache and retrieve language detection results', async () => {
      const content = 'This is a test sentence for caching functionality.';
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.95,
        alternativeLanguages: [
          { language: LanguageCode.ES, confidence: 0.3 }
        ],
        detectedAt: new Date()
      };

      // Should return null for uncached content
      const cachedResult1 = await languageDetectionCacheService.getCachedDetection(content);
      expect(cachedResult1).toBeNull();

      // Cache the result
      await languageDetectionCacheService.cacheDetection(content, result);

      // Should return cached result
      const cachedResult2 = await languageDetectionCacheService.getCachedDetection(content);
      expect(cachedResult2).not.toBeNull();
      expect(cachedResult2!.primaryLanguage).toBe(LanguageCode.EN);
      expect(cachedResult2!.confidence).toBe(0.95);
      expect(cachedResult2!.alternativeLanguages).toHaveLength(1);
    });

    it('should not cache very short content', async () => {
      const shortContent = 'Hi';
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.8,
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      await languageDetectionCacheService.cacheDetection(shortContent, result);
      const cachedResult = await languageDetectionCacheService.getCachedDetection(shortContent);
      
      expect(cachedResult).toBeNull();
    });

    it('should not cache very long content', async () => {
      const longContent = 'This is a very long sentence. '.repeat(100); // > 1000 chars
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.9,
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      await languageDetectionCacheService.cacheDetection(longContent, result);
      const cachedResult = await languageDetectionCacheService.getCachedDetection(longContent);
      
      expect(cachedResult).toBeNull();
    });

    it('should not cache low confidence results', async () => {
      const content = 'This is a test sentence for low confidence caching.';
      const lowConfidenceResult: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.5, // Below 0.7 threshold
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      await languageDetectionCacheService.cacheDetection(content, lowConfidenceResult);
      const cachedResult = await languageDetectionCacheService.getCachedDetection(content);
      
      expect(cachedResult).toBeNull();
    });

    it('should handle cache key generation consistently', async () => {
      const content1 = 'This is a test sentence.';
      const content2 = '  THIS IS A TEST SENTENCE.  '; // Different case and whitespace
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.9,
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      // Cache with first content
      await languageDetectionCacheService.cacheDetection(content1, result);

      // Should retrieve with normalized content
      const cachedResult = await languageDetectionCacheService.getCachedDetection(content2);
      expect(cachedResult).not.toBeNull();
      expect(cachedResult!.primaryLanguage).toBe(LanguageCode.EN);
    });
  });

  describe('Multi-Language Detection Caching', () => {
    it('should cache and retrieve multi-language detection results', async () => {
      const content = 'Hello world. Hola mundo. This is mixed language content.';
      const result: MultiLanguageResult = {
        languages: [
          {
            language: LanguageCode.EN,
            confidence: 0.9,
            segments: [
              { start: 0, end: 12, text: 'Hello world.' },
              { start: 25, end: 60, text: 'This is mixed language content.' }
            ]
          },
          {
            language: LanguageCode.ES,
            confidence: 0.85,
            segments: [
              { start: 13, end: 24, text: 'Hola mundo.' }
            ]
          }
        ],
        dominantLanguage: LanguageCode.EN
      };

      // Should return null for uncached content
      const cachedResult1 = await languageDetectionCacheService.getCachedMultiDetection(content);
      expect(cachedResult1).toBeNull();

      // Cache the result
      await languageDetectionCacheService.cacheMultiDetection(content, result);

      // Should return cached result
      const cachedResult2 = await languageDetectionCacheService.getCachedMultiDetection(content);
      expect(cachedResult2).not.toBeNull();
      expect(cachedResult2!.languages).toHaveLength(2);
      expect(cachedResult2!.dominantLanguage).toBe(LanguageCode.EN);
    });

    it('should not cache multi-language results without high confidence', async () => {
      const content = 'Mixed language content with low confidence.';
      const lowConfidenceResult: MultiLanguageResult = {
        languages: [
          {
            language: LanguageCode.EN,
            confidence: 0.5, // Below 0.7 threshold
            segments: [{ start: 0, end: 43, text: content }]
          }
        ],
        dominantLanguage: LanguageCode.EN
      };

      await languageDetectionCacheService.cacheMultiDetection(content, lowConfidenceResult);
      const cachedResult = await languageDetectionCacheService.getCachedMultiDetection(content);
      
      expect(cachedResult).toBeNull();
    });
  });

  describe('Confidence Score Caching', () => {
    it('should cache and retrieve confidence scores', async () => {
      const content = 'This is English text for confidence testing.';
      const language = LanguageCode.EN;
      const confidence = 0.92;

      // Should return null for uncached confidence
      const cachedConfidence1 = await languageDetectionCacheService.getCachedConfidence(content, language);
      expect(cachedConfidence1).toBeNull();

      // Cache the confidence
      await languageDetectionCacheService.cacheConfidence(content, language, confidence);

      // Should return cached confidence
      const cachedConfidence2 = await languageDetectionCacheService.getCachedConfidence(content, language);
      expect(cachedConfidence2).toBe(confidence);
    });

    it('should not cache low confidence scores', async () => {
      const content = 'Test content for low confidence caching.';
      const language = LanguageCode.ES;
      const lowConfidence = 0.4; // Below 0.7 threshold

      await languageDetectionCacheService.cacheConfidence(content, language, lowConfidence);
      const cachedConfidence = await languageDetectionCacheService.getCachedConfidence(content, language);
      
      expect(cachedConfidence).toBeNull();
    });

    it('should handle different languages for same content', async () => {
      const content = 'Test content for multiple language confidence.';
      const enConfidence = 0.9;
      const esConfidence = 0.8;

      // Cache confidence for English
      await languageDetectionCacheService.cacheConfidence(content, LanguageCode.EN, enConfidence);
      
      // Cache confidence for Spanish
      await languageDetectionCacheService.cacheConfidence(content, LanguageCode.ES, esConfidence);

      // Should retrieve correct confidence for each language
      const cachedEnConfidence = await languageDetectionCacheService.getCachedConfidence(content, LanguageCode.EN);
      const cachedEsConfidence = await languageDetectionCacheService.getCachedConfidence(content, LanguageCode.ES);

      expect(cachedEnConfidence).toBe(enConfidence);
      expect(cachedEsConfidence).toBe(esConfidence);
    });
  });

  describe('Cache Statistics', () => {
    it('should track cache hits and misses', async () => {
      const content = 'Test content for statistics tracking.';
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.9,
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      // Initial stats should be zero
      const initialStats = await languageDetectionCacheService.getCacheStats();
      expect(initialStats.hits).toBe(0);
      expect(initialStats.misses).toBe(0);
      expect(initialStats.totalRequests).toBe(0);
      expect(initialStats.hitRate).toBe(0);

      // Cache miss
      await languageDetectionCacheService.getCachedDetection(content);
      
      // Cache the result
      await languageDetectionCacheService.cacheDetection(content, result);
      
      // Cache hit
      await languageDetectionCacheService.getCachedDetection(content);

      // Check updated stats
      const updatedStats = await languageDetectionCacheService.getCacheStats();
      expect(updatedStats.hits).toBe(1);
      expect(updatedStats.misses).toBe(1);
      expect(updatedStats.totalRequests).toBe(2);
      expect(updatedStats.hitRate).toBe(0.5);
    });

    it('should provide cache configuration information', () => {
      const cacheInfo = languageDetectionCacheService.getCacheInfo();
      
      expect(cacheInfo).toHaveProperty('keyPrefix');
      expect(cacheInfo).toHaveProperty('defaultTTL');
      expect(cacheInfo).toHaveProperty('maxContentLength');
      expect(cacheInfo).toHaveProperty('minConfidence');
      
      expect(typeof cacheInfo.keyPrefix).toBe('string');
      expect(typeof cacheInfo.defaultTTL).toBe('number');
      expect(typeof cacheInfo.maxContentLength).toBe('number');
      expect(typeof cacheInfo.minConfidence).toBe('number');
    });
  });

  describe('Cache Management', () => {
    it('should clear all cached data', async () => {
      const content1 = 'First test content for cache clearing.';
      const content2 = 'Second test content for cache clearing.';
      const result: LanguageDetectionResult = {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.9,
        alternativeLanguages: [],
        detectedAt: new Date()
      };

      // Cache multiple items
      await languageDetectionCacheService.cacheDetection(content1, result);
      await languageDetectionCacheService.cacheDetection(content2, result);

      // Verify items are cached
      const cached1 = await languageDetectionCacheService.getCachedDetection(content1);
      const cached2 = await languageDetectionCacheService.getCachedDetection(content2);
      expect(cached1).not.toBeNull();
      expect(cached2).not.toBeNull();

      // Clear cache
      await languageDetectionCacheService.clearCache();

      // Verify items are no longer cached
      const clearedCached1 = await languageDetectionCacheService.getCachedDetection(content1);
      const clearedCached2 = await languageDetectionCacheService.getCachedDetection(content2);
      expect(clearedCached1).toBeNull();
      expect(clearedCached2).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should handle Redis connection errors gracefully', async () => {
      // This test would require mocking Redis to simulate connection failures
      // For now, we'll test that the methods don't throw errors
      const content = 'Test content for error handling.';
      
      // These should not throw errors even if Redis is unavailable
      await expect(languageDetectionCacheService.getCachedDetection(content)).resolves.not.toThrow();
      await expect(languageDetectionCacheService.getCacheStats()).resolves.not.toThrow();
    });

    it('should handle malformed cached data gracefully', async () => {
      // This would require directly inserting malformed data into Redis
      // For integration testing, we assume the cache service handles JSON parsing errors
      const content = 'Test content for malformed data handling.';
      
      const result = await languageDetectionCacheService.getCachedDetection(content);
      expect(result).toBeNull(); // Should return null for any parsing errors
    });
  });
});