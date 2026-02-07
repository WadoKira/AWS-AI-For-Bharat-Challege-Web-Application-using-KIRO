/**
 * Integration tests for Personalization API
 * Tests the complete personalization workflow through HTTP endpoints
 */

import request from 'supertest';
import { app } from '../../app';
import { ContentGenomeStorageService } from '../../services/content-genome-storage.service';
import {
  ContentGenome,
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType
} from '../../types/content-genome';
import { LanguageCode } from '../../types/content-processing';
import { PersonalizationProfile } from '../../types/personalization';

describe('Personalization API Integration Tests', () => {
  const genomeStorage = new ContentGenomeStorageService();
  let testGenomeId: string;

  // Create a test genome before tests
  beforeAll(async () => {
    const semanticUnits: SemanticUnit[] = [
      {
        id: 'unit-1',
        type: SemanticUnitType.MEANING,
        content: 'Artificial intelligence facilitates business transformation.',
        meaning: {
          concepts: [{ name: 'AI', confidence: 0.9, category: 'technology' }],
          intent: {
            primary: IntentType.INFORM,
            confidence: 0.85,
            indicators: ['facilitates']
          },
          emotion: {
            sentiment: EmotionType.POSITIVE,
            intensity: 0.7,
            tone: 'professional',
            urgency: 'medium'
          },
          context: {
            domain: 'technology',
            audience: 'business',
            formality: 'formal'
          }
        },
        confidence: 0.9,
        position: { start: 0, end: 60 },
        relationships: []
      }
    ];

    const testGenome: ContentGenome = {
      id: 'test-genome-personalization',
      contentId: 'test-content-personalization',
      semanticUnits,
      relationships: [],
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
      metadata: {
        language: 'en',
        word_count: 6,
        complexity_score: 0.7,
        quality_score: 0.85,
        processing_time_ms: 100
      }
    };

    await genomeStorage.storeGenome(testGenome);
    testGenomeId = testGenome.id;
  });

  // Clean up after tests
  afterAll(async () => {
    // Clean up test data if needed
    await genomeStorage.close();
  });

  describe('POST /api/v1/personalization/personalize', () => {
    it('should personalize content successfully with valid input', async () => {
      const profile: PersonalizationProfile = {
        id: 'profile-1',
        name: 'Test Profile',
        demographics: {
          education_level: 'undergraduate',
          profession: 'software engineer'
        },
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'simple',
        tone_preference: 'casual',
        created_at: new Date(),
        updated_at: new Date()
      };

      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({
          genomeId: testGenomeId,
          profile
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(response.body.data.id).toBeDefined();
      expect(response.body.data.baseGenomeId).toBe(testGenomeId);
      expect(response.body.data.adaptedUnits).toBeDefined();
      expect(response.body.data.generated_text).toBeDefined();
      expect(response.body.data.personalizedMetadata).toBeDefined();
      expect(response.body.data.quality_metrics).toBeDefined();
    });

    it('should return 400 when genomeId is missing', async () => {
      const profile: PersonalizationProfile = {
        id: 'profile-1',
        name: 'Test Profile',
        demographics: {},
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'moderate',
        tone_preference: 'professional',
        created_at: new Date(),
        updated_at: new Date()
      };

      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({ profile })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('required');
    });

    it('should return 400 when profile is missing', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({ genomeId: testGenomeId })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('required');
    });

    it('should return 400 when profile is invalid', async () => {
      const invalidProfile = {
        id: 'profile-1',
        name: 'Test Profile'
        // Missing required fields
      };

      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({
          genomeId: testGenomeId,
          profile: invalidProfile
        })
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('Profile must include');
    });

    it('should return 404 when genome does not exist', async () => {
      const profile: PersonalizationProfile = {
        id: 'profile-1',
        name: 'Test Profile',
        demographics: {},
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'moderate',
        tone_preference: 'professional',
        created_at: new Date(),
        updated_at: new Date()
      };

      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({
          genomeId: 'non-existent-genome',
          profile
        })
        .expect(404);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('No genome found');
    });

    it('should handle different complexity preferences', async () => {
      const complexityLevels = ['simple', 'moderate', 'advanced', 'expert'];

      for (const complexity of complexityLevels) {
        const profile: PersonalizationProfile = {
          id: `profile-${complexity}`,
          name: `${complexity} Profile`,
          demographics: {},
          language_preferences: {
            primary: LanguageCode.EN
          },
          complexity_preference: complexity as any,
          tone_preference: 'professional',
          created_at: new Date(),
          updated_at: new Date()
        };

        const response = await request(app.getApp())
          .post('/api/v1/personalization/personalize')
          .send({
            genomeId: testGenomeId,
            profile
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.personalizedMetadata.adaptation_score).toBeGreaterThanOrEqual(0);
      }
    });

    it('should handle different tone preferences', async () => {
      const tones = ['formal', 'casual', 'friendly', 'professional', 'academic'];

      for (const tone of tones) {
        const profile: PersonalizationProfile = {
          id: `profile-${tone}`,
          name: `${tone} Profile`,
          demographics: {},
          language_preferences: {
            primary: LanguageCode.EN
          },
          complexity_preference: 'moderate',
          tone_preference: tone as any,
          created_at: new Date(),
          updated_at: new Date()
        };

        const response = await request(app.getApp())
          .post('/api/v1/personalization/personalize')
          .send({
            genomeId: testGenomeId,
            profile
          })
          .expect(200);

        expect(response.body.success).toBe(true);
        expect(response.body.data.adaptedUnits.some((u: any) => u.adaptations.tone_modified)).toBe(true);
      }
    });

    it('should handle platform-specific requirements', async () => {
      const profile: PersonalizationProfile = {
        id: 'profile-twitter',
        name: 'Twitter Profile',
        demographics: {},
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'simple',
        tone_preference: 'casual',
        platform_requirements: {
          platform: 'twitter',
          max_length: 280
        },
        created_at: new Date(),
        updated_at: new Date()
      };

      const response = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({
          genomeId: testGenomeId,
          profile
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.generated_text.length).toBeLessThanOrEqual(280);
    });
  });

  describe('POST /api/v1/personalization/recommendations', () => {
    it('should generate recommendations successfully', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/personalization/recommendations')
        .send({ genomeId: testGenomeId })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should return 400 when genomeId is missing', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/personalization/recommendations')
        .send({})
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('required');
    });

    it('should return 404 when genome does not exist', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/personalization/recommendations')
        .send({ genomeId: 'non-existent-genome' })
        .expect(404);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('No genome found');
    });
  });

  describe('POST /api/v1/personalization/validate', () => {
    it('should validate personalized content successfully', async () => {
      // First personalize content
      const profile: PersonalizationProfile = {
        id: 'profile-validate',
        name: 'Validation Profile',
        demographics: {},
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'moderate',
        tone_preference: 'professional',
        created_at: new Date(),
        updated_at: new Date()
      };

      const personalizeResponse = await request(app.getApp())
        .post('/api/v1/personalization/personalize')
        .send({
          genomeId: testGenomeId,
          profile
        })
        .expect(200);

      const personalizedContent = personalizeResponse.body.data;

      // Now validate it
      const validateResponse = await request(app.getApp())
        .post('/api/v1/personalization/validate')
        .send({ personalizedContent })
        .expect(200);

      expect(validateResponse.body.success).toBe(true);
      expect(validateResponse.body.data).toBeDefined();
      expect(validateResponse.body.data.is_valid).toBeDefined();
      expect(validateResponse.body.data.semantic_accuracy).toBeGreaterThan(0);
      expect(validateResponse.body.data.tone_consistency).toBeGreaterThan(0);
      expect(validateResponse.body.data.complexity_appropriateness).toBeGreaterThan(0);
      expect(validateResponse.body.data.platform_compliance).toBeDefined();
      expect(validateResponse.body.data.validated_at).toBeDefined();
    });

    it('should return 400 when personalizedContent is missing', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/personalization/validate')
        .send({})
        .expect(400);

      expect(response.body.error).toBeDefined();
      expect(response.body.message).toContain('required');
    });
  });
});
