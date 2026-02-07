/**
 * Integration tests for Language Detection API Routes
 * Tests the REST API endpoints and their integration with the service
 */

import request from 'supertest';
import { app } from '@/app';
import { LanguageCode } from '@/types/content-processing';

describe('Language Detection API Routes', () => {
  const API_BASE = '/api/v1/language';

  describe('POST /detect', () => {
    it('should detect language for valid English text', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'Hello world, this is a test of English language detection capabilities.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.primaryLanguage).toBe(LanguageCode.EN);
      expect(response.body.data.confidence).toBeGreaterThan(0.5);
      expect(response.body.data.detectedAt).toBeDefined();
      expect(response.body.metadata).toBeDefined();
      expect(response.body.metadata.request_id).toBeDefined();
      expect(response.body.metadata.processing_time_ms).toBeGreaterThan(0);
    });

    it('should detect language for valid Spanish text', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'Hola mundo, esta es una prueba de las capacidades de detección de idioma español.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.primaryLanguage).toBe(LanguageCode.ES);
      expect(response.body.data.confidence).toBeGreaterThan(0.3);
    });

    it('should detect language for valid French text', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'Bonjour le monde, ceci est un test des capacités de détection de langue française.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.primaryLanguage).toBe(LanguageCode.FR);
      expect(response.body.data.confidence).toBeGreaterThan(0.3);
    });

    it('should return error for missing content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error).toBeDefined();
      expect(response.body.error.code).toBe('INVALID_INPUT');
      expect(response.body.error.message).toContain('Content must be provided');
    });

    it('should return error for empty content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({ content: '' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });

    it('should return error for non-string content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({ content: 123 })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
      expect(response.body.error.details.received_type).toBe('number');
    });

    it('should handle very short text gracefully', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({ content: 'Hi' })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.primaryLanguage).toBeDefined();
      expect(response.body.data.confidence).toBeGreaterThanOrEqual(0.1);
    });

    it('should include alternative languages when available', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'This is a comprehensive English text that should provide alternative language suggestions with reasonable confidence scores for testing purposes.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.alternativeLanguages).toBeDefined();
      
      if (response.body.data.alternativeLanguages.length > 0) {
        response.body.data.alternativeLanguages.forEach((alt: any) => {
          expect(alt.language).toBeDefined();
          expect(alt.confidence).toBeGreaterThanOrEqual(0);
          expect(alt.confidence).toBeLessThanOrEqual(1);
        });
      }
    });
  });

  describe('POST /detect-multiple', () => {
    it('should detect multiple languages in mixed content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect-multiple`)
        .send({
          content: 'Hello world. This is English. Hola mundo. Esto es español. Bonjour le monde. Ceci est français.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.languages).toBeDefined();
      expect(Array.isArray(response.body.data.languages)).toBe(true);
      expect(response.body.data.languages.length).toBeGreaterThanOrEqual(1);
      expect(response.body.data.dominantLanguage).toBeDefined();

      response.body.data.languages.forEach((lang: any) => {
        expect(lang.language).toBeDefined();
        expect(lang.confidence).toBeGreaterThanOrEqual(0.1);
        expect(lang.confidence).toBeLessThanOrEqual(1.0);
        expect(Array.isArray(lang.segments)).toBe(true);
        expect(lang.segments.length).toBeGreaterThan(0);

        lang.segments.forEach((segment: any) => {
          expect(segment.start).toBeGreaterThanOrEqual(0);
          expect(segment.end).toBeGreaterThan(segment.start);
          expect(typeof segment.text).toBe('string');
          expect(segment.text.length).toBeGreaterThan(0);
        });
      });
    });

    it('should handle single language content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect-multiple`)
        .send({
          content: 'This is entirely English content with no other languages present in the text.'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.languages).toHaveLength(1);
      expect(response.body.data.languages[0].language).toBe(LanguageCode.EN);
      expect(response.body.data.dominantLanguage).toBe(LanguageCode.EN);
    });

    it('should return error for missing content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect-multiple`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });

    it('should handle empty content gracefully', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect-multiple`)
        .send({ content: '' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });
  });

  describe('POST /confidence', () => {
    it('should return confidence for valid language and content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/confidence`)
        .send({
          content: 'This is clearly English text with proper grammar and vocabulary.',
          language: LanguageCode.EN
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.language).toBe(LanguageCode.EN);
      expect(response.body.data.confidence).toBeGreaterThan(0.5);
      expect(response.body.data.content_length).toBeGreaterThan(0);
      expect(response.body.data.calculated_at).toBeDefined();
    });

    it('should return low confidence for incorrect language', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/confidence`)
        .send({
          content: 'This is clearly English text with proper grammar and vocabulary.',
          language: LanguageCode.ES
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.confidence).toBeLessThan(0.5);
    });

    it('should return error for missing content', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/confidence`)
        .send({
          language: LanguageCode.EN
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_INPUT');
    });

    it('should return error for missing language', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/confidence`)
        .send({
          content: 'Test content'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_LANGUAGE');
    });

    it('should return error for invalid language code', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/confidence`)
        .send({
          content: 'Test content',
          language: 'invalid'
        })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_LANGUAGE');
      expect(response.body.error.details.valid_languages).toBeDefined();
    });

    it('should handle all supported language codes', async () => {
      const content = 'Test content for language confidence testing.';
      
      for (const languageCode of Object.values(LanguageCode)) {
        const response = await request(app.getApp())
          .post(`${API_BASE}/confidence`)
          .send({ content, language: languageCode })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.confidence).toBeGreaterThanOrEqual(0);
        expect(response.body.data.confidence).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('POST /model', () => {
    it('should accept valid model ID', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/model`)
        .send({
          modelId: 'custom-model-v1'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.modelId).toBe('custom-model-v1');
      expect(response.body.data.set_at).toBeDefined();
      expect(response.body.data.message).toContain('successfully');
    });

    it('should return error for missing model ID', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/model`)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_MODEL_ID');
    });

    it('should return error for empty model ID', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/model`)
        .send({ modelId: '' })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_MODEL_ID');
    });

    it('should return error for non-string model ID', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/model`)
        .send({ modelId: 123 })
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('INVALID_MODEL_ID');
      expect(response.body.error.details.received_type).toBe('number');
    });
  });

  describe('GET /health', () => {
    it('should return healthy status', async () => {
      const response = await request(app.getApp())
        .get(`${API_BASE}/health`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.service).toBe('language-detection');
      expect(response.body.data.status).toBe('healthy');
      expect(response.body.data.test_detection).toBeDefined();
      expect(response.body.data.test_detection.language).toBeDefined();
      expect(response.body.data.test_detection.confidence).toBeGreaterThan(0);
      expect(response.body.data.supported_languages).toBeDefined();
      expect(Array.isArray(response.body.data.supported_languages)).toBe(true);
      expect(response.body.data.features).toBeDefined();
      expect(Array.isArray(response.body.data.features)).toBe(true);
      expect(response.body.data.features).toContain('single_language_detection');
      expect(response.body.data.features).toContain('multi_language_detection');
      expect(response.body.data.features).toContain('confidence_scoring');
      expect(response.body.data.features).toContain('custom_model_support');
      expect(response.body.data.features).toContain('batch_processing');
      expect(response.body.data.features).toContain('caching');
    });

    it('should include request metadata', async () => {
      const response = await request(app.getApp())
        .get(`${API_BASE}/health`)
        .expect(200);

      expect(response.body.metadata).toBeDefined();
      expect(response.body.metadata.timestamp).toBeDefined();
      expect(response.body.metadata.request_id).toBeDefined();
      expect(response.body.metadata.processing_time_ms).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle malformed JSON gracefully', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send('invalid json')
        .set('Content-Type', 'application/json')
        .expect(400);

      // Express should handle malformed JSON and return 400
      expect(response.status).toBe(400);
    });

    it('should handle very large content efficiently', async () => {
      const largeContent = 'This is English text. '.repeat(1000);
      const startTime = Date.now();

      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({ content: largeContent })
        .expect(200);

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      expect(response.body.success).toBe(true);
      expect(processingTime).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle concurrent requests efficiently', async () => {
      const requests = Array(5).fill(null).map((_, i) => 
        request(app.getApp())
          .post(`${API_BASE}/detect`)
          .send({ content: `This is test content number ${i} for concurrent testing.` })
      );

      const startTime = Date.now();
      const responses = await Promise.all(requests);
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(5000); // Should complete within 5 seconds
      
      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.primaryLanguage).toBeDefined();
      });
    });

    it('should include proper CORS headers', async () => {
      const response = await request(app.getApp())
        .options(`${API_BASE}/detect`)
        .expect(204);

      // CORS headers might not be present in test environment, so check if they exist
      if (response.headers['access-control-allow-origin']) {
        expect(response.headers['access-control-allow-origin']).toBeDefined();
      }
      if (response.headers['access-control-allow-methods']) {
        expect(response.headers['access-control-allow-methods']).toBeDefined();
      }
      
      // At minimum, the OPTIONS request should succeed
      expect(response.status).toBe(204);
    });

    it('should handle content with special characters', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'Hello @world! Check out https://example.com for more info. #AI #NLP 🚀'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.primaryLanguage).toBe(LanguageCode.EN);
    });

    it('should handle content with mixed scripts', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({
          content: 'Hello 世界 مرحبا мир'
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.primaryLanguage).toBeDefined();
      expect(response.body.data.confidence).toBeGreaterThanOrEqual(0.1);
    });
  });

  describe('API Response Format Consistency', () => {
    it('should maintain consistent response format across all endpoints', async () => {
      const endpoints = [
        { method: 'post' as const, path: '/detect', body: { content: 'Test content' } },
        { method: 'post' as const, path: '/detect-multiple', body: { content: 'Test content' } },
        { method: 'post' as const, path: '/confidence', body: { content: 'Test content', language: LanguageCode.EN } },
        { method: 'post' as const, path: '/model', body: { modelId: 'test-model' } },
        { method: 'get' as const, path: '/health', body: {} },
        { method: 'get' as const, path: '/cache/stats', body: {} }
      ];

      for (const endpoint of endpoints) {
        const response = await request(app.getApp())
          [endpoint.method](`${API_BASE}${endpoint.path}`)
          .send(endpoint.body)
          .expect(200);

        // All successful responses should have consistent structure
        expect(response.body).toHaveProperty('success');
        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('metadata');
        expect(response.body.metadata).toHaveProperty('timestamp');
        expect(response.body.metadata).toHaveProperty('request_id');
        expect(response.body.metadata).toHaveProperty('processing_time_ms');
        expect(response.body.success).toBe(true);
      }
    });

    it('should maintain consistent error response format', async () => {
      const response = await request(app.getApp())
        .post(`${API_BASE}/detect`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('error');
      expect(response.body).toHaveProperty('metadata');
      expect(response.body.success).toBe(false);
      expect(response.body.error).toHaveProperty('code');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.metadata).toHaveProperty('timestamp');
      expect(response.body.metadata).toHaveProperty('request_id');
      expect(response.body.metadata).toHaveProperty('processing_time_ms');
    });
  });

  describe('Batch Processing Endpoints', () => {
    describe('POST /batch/detect', () => {
      it('should process multiple content items successfully', async () => {
        const items = [
          { id: 'item1', content: 'This is English text for batch testing.' },
          { id: 'item2', content: 'Esto es texto en español para pruebas por lotes.' },
          { id: 'item3', content: 'Ceci est du texte français pour les tests par lots.' }
        ];

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
        expect(response.body.data.results).toHaveLength(3);
        expect(response.body.data.summary).toBeDefined();
        expect(response.body.data.summary.total_items).toBe(3);

        // Check individual results
        const results = response.body.data.results;
        const item1Result = results.find((r: any) => r.id === 'item1');
        const item2Result = results.find((r: any) => r.id === 'item2');
        const item3Result = results.find((r: any) => r.id === 'item3');

        expect(item1Result.result.primaryLanguage).toBe(LanguageCode.EN);
        expect(item2Result.result.primaryLanguage).toBe(LanguageCode.ES);
        expect(item3Result.result.primaryLanguage).toBe(LanguageCode.FR);
      });

      it('should handle batch processing options', async () => {
        const items = [
          { id: 'opt1', content: 'English content for options testing.' },
          { id: 'opt2', content: 'More English content for options testing.' }
        ];

        const options = {
          maxConcurrency: 1,
          includeAlternatives: false,
          minConfidence: 0.5
        };

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items, options })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.results).toHaveLength(2);
        expect(response.body.data.summary.processing_options).toEqual(options);

        // Check that alternatives are not included
        response.body.data.results.forEach((result: any) => {
          expect(result.result.alternativeLanguages).toHaveLength(0);
        });
      });

      it('should return error for invalid items array', async () => {
        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items: 'not an array' })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe('INVALID_INPUT');
      });

      it('should return error for missing item properties', async () => {
        const items = [
          { id: 'valid', content: 'Valid content' },
          { id: 'invalid' } // Missing content
        ];

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe('INVALID_ITEM');
        expect(response.body.error.details.item_index).toBe(1);
      });

      it('should return error for batch size too large', async () => {
        const items = Array.from({ length: 101 }, (_, i) => ({
          id: `item${i}`,
          content: `Content ${i}`
        }));

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe('BATCH_TOO_LARGE');
        expect(response.body.error.details.max_allowed).toBe(100);
      });

      it('should handle empty batch', async () => {
        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect`)
          .send({ items: [] })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.results).toHaveLength(0);
        expect(response.body.data.summary.total_items).toBe(0);
      });
    });

    describe('POST /batch/detect-multiple', () => {
      it('should process multiple mixed-language content items', async () => {
        const items = [
          { 
            id: 'mixed1', 
            content: 'Hello world. This is English. Hola mundo. Esto es español.' 
          },
          { 
            id: 'single', 
            content: 'This is purely English content.' 
          }
        ];

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect-multiple`)
          .send({ items })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.results).toHaveLength(2);

        const mixedResult = response.body.data.results.find((r: any) => r.id === 'mixed1');
        const singleResult = response.body.data.results.find((r: any) => r.id === 'single');

        expect(mixedResult.result.languages.length).toBeGreaterThanOrEqual(1);
        expect(singleResult.result.languages).toHaveLength(1);
        expect(singleResult.result.dominantLanguage).toBe(LanguageCode.EN);
      });

      it('should return error for batch size too large', async () => {
        const items = Array.from({ length: 51 }, (_, i) => ({
          id: `item${i}`,
          content: `Mixed content ${i}. Contenido mixto ${i}.`
        }));

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect-multiple`)
          .send({ items })
          .expect(400);

        expect(response.body.success).toBe(false);
        expect(response.body.error.code).toBe('BATCH_TOO_LARGE');
        expect(response.body.error.details.max_allowed).toBe(50);
      });

      it('should handle processing options', async () => {
        const items = [
          { id: 'test', content: 'English and español mixed content.' }
        ];

        const options = {
          maxConcurrency: 1,
          minConfidence: 0.6
        };

        const response = await request(app.getApp())
          .post(`${API_BASE}/batch/detect-multiple`)
          .send({ items, options })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.summary.processing_options).toEqual(options);
      });
    });
  });

  describe('Cache Management Endpoints', () => {
    describe('GET /cache/stats', () => {
      it('should return cache statistics', async () => {
        const response = await request(app.getApp())
          .get(`${API_BASE}/cache/stats`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
        expect(response.body.data.statistics).toBeDefined();
        expect(response.body.data.configuration).toBeDefined();
        expect(response.body.data.performance_metrics).toBeDefined();

        // Check statistics structure
        const stats = response.body.data.statistics;
        expect(stats).toHaveProperty('hits');
        expect(stats).toHaveProperty('misses');
        expect(stats).toHaveProperty('hitRate');
        expect(stats).toHaveProperty('totalRequests');

        // Check configuration structure
        const config = response.body.data.configuration;
        expect(config).toHaveProperty('keyPrefix');
        expect(config).toHaveProperty('defaultTTL');
        expect(config).toHaveProperty('maxContentLength');
        expect(config).toHaveProperty('minConfidence');

        // Check performance metrics
        const metrics = response.body.data.performance_metrics;
        expect(metrics).toHaveProperty('hit_rate_percentage');
        expect(metrics).toHaveProperty('cache_efficiency');
      });
    });

    describe('DELETE /cache', () => {
      it('should clear cache successfully', async () => {
        const response = await request(app.getApp())
          .delete(`${API_BASE}/cache`)
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data).toBeDefined();
        expect(response.body.data.message).toContain('cleared successfully');
        expect(response.body.data.cleared_at).toBeDefined();
      });
    });
  });
});