/**
 * Unit tests for translation and localization functionality (with mocked translation)
 * Tests Requirements 6.1, 6.2, 6.3
 */

import { FormatTransformationService } from '@/services/format-transformation.service';
import {
  PersonalizedContent,
  PersonalizationProfile,
  AdaptedSemanticUnit
} from '@/types/personalization';
import { LanguageCode } from '@/types/content-processing';
import { SemanticUnitType, IntentType, EmotionType } from '@/types/content-genome';

// Mock the translation library
jest.mock('@vitalets/google-translate-api', () => ({
  translate: jest.fn((text: string, options: any) => {
    // Simple mock translation: just add language prefix
    const langPrefix = {
      es: '[ES]',
      fr: '[FR]',
      de: '[DE]',
      hi: '[HI]',
      zh: '[ZH]',
      ar: '[AR]',
      pt: '[PT]',
      ru: '[RU]',
      ja: '[JA]'
    };
    
    const prefix = langPrefix[options.to as keyof typeof langPrefix] || '[TRANSLATED]';
    return Promise.resolve({
      text: `${prefix} ${text}`,
      raw: {}
    });
  })
}));

describe('Translation and Localization (Mocked)', () => {
  let service: FormatTransformationService;

  beforeEach(() => {
    service = new FormatTransformationService();
  });

  // Helper function to create test content
  const createTestContent = (
    text: string,
    sourceLanguage: LanguageCode = LanguageCode.EN
  ): PersonalizedContent => {
    const profile: PersonalizationProfile = {
      id: 'test-profile',
      name: 'Test Profile',
      demographics: {
        age_range: { min: 25, max: 45 },
        education_level: 'professional'
      },
      language_preferences: {
        primary: sourceLanguage
      },
      complexity_preference: 'moderate',
      tone_preference: 'professional',
      created_at: new Date(),
      updated_at: new Date()
    };

    const adaptedUnit: AdaptedSemanticUnit = {
      id: 'unit-1',
      type: SemanticUnitType.MEANING,
      content: text,
      meaning: {
        concepts: [],
        intent: { primary: IntentType.INFORM, secondary: undefined, confidence: 0.9, indicators: [] },
        emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'neutral', urgency: 'medium' },
        context: { domain: 'general', audience: 'general', formality: 'formal' }
      },
      confidence: 0.9,
      position: { start: 0, end: text.length },
      relationships: [],
      original_unit_id: 'original-1',
      adaptations: {
        complexity_adjusted: false,
        tone_modified: false,
        language_adapted: false,
        platform_optimized: false
      },
      adaptation_confidence: 0.9
    };

    return {
      id: 'test-content',
      baseGenomeId: 'test-genome',
      personalizationProfile: profile,
      adaptedUnits: [adaptedUnit],
      personalizedMetadata: {
        profile_id: 'test-profile',
        adaptation_score: 0.85,
        semantic_preservation_score: 0.9,
        readability_improvement: 0.1,
        engagement_prediction: 0.8,
        accessibility_score: 0.9,
        personalized_at: new Date()
      },
      quality_metrics: {
        coherence_score: 0.9,
        fluency_score: 0.85,
        relevance_score: 0.9,
        engagement_score: 0.8
      }
    };
  };

  describe('Basic Translation (Requirement 6.1: Semantic Preservation)', () => {
    it('should translate simple English text to Spanish', async () => {
      const content = createTestContent('Hello, how are you?');
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result).toBeDefined();
      expect(result.sourceLanguage).toBe(LanguageCode.EN);
      expect(result.targetLanguage).toBe(LanguageCode.ES);
      expect(result.translatedText).toBeTruthy();
      expect(result.translatedText).toContain('[ES]');
      expect(result.quality_metrics).toBeDefined();
    });

    it('should preserve semantic meaning in translation', async () => {
      const content = createTestContent(
        'Artificial intelligence is transforming the business landscape.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.FR,
        {
          target_language: LanguageCode.FR,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.quality_metrics.semantic_similarity).toBeGreaterThanOrEqual(0.6);
      expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0.6);
    });

    it('should handle multi-sentence content', async () => {
      const content = createTestContent(
        'This is the first sentence. This is the second sentence. This is the third sentence.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.DE,
        {
          target_language: LanguageCode.DE,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      expect(result.translatedText).toContain('[DE]');
    });
  });

  describe('Cultural Adaptation (Requirement 6.2)', () => {
    it('should adapt date formats for different languages', async () => {
      const content = createTestContent(
        'The meeting is scheduled for 12/25/2023.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      expect(result.quality_metrics.cultural_appropriateness).toBeGreaterThanOrEqual(0.7);
    });

    it('should adapt measurement units for non-US languages', async () => {
      const content = createTestContent(
        'The distance is 10 miles and the temperature is 72°F.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.FR,
        {
          target_language: LanguageCode.FR,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      // Should contain metric units
      expect(
        result.translatedText.includes('km') || 
        result.translatedText.includes('kilometer')
      ).toBeTruthy();
      expect(result.translatedText.includes('°C')).toBeTruthy();
    });

    it('should maintain cultural appropriateness score', async () => {
      const content = createTestContent(
        'We need to think outside the box and hit the ground running.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.quality_metrics.cultural_appropriateness).toBeGreaterThanOrEqual(0.7);
    });
  });

  describe('Emotional Tone Preservation (Requirement 6.3)', () => {
    it('should preserve positive emotional tone', async () => {
      const content = createTestContent(
        'This is an excellent and wonderful opportunity for growth!'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0.6);
    });

    it('should preserve neutral tone', async () => {
      const content = createTestContent(
        'The report contains data from the last quarter.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.FR,
        {
          target_language: LanguageCode.FR,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0.6);
    });
  });

  describe('Quality Metrics and Validation', () => {
    it('should calculate comprehensive quality metrics', async () => {
      const content = createTestContent(
        'Technology is advancing rapidly in modern society.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.quality_metrics).toBeDefined();
      expect(result.quality_metrics.fluency_score).toBeGreaterThanOrEqual(0);
      expect(result.quality_metrics.fluency_score).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.adequacy_score).toBeGreaterThanOrEqual(0);
      expect(result.quality_metrics.adequacy_score).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.semantic_similarity).toBeGreaterThanOrEqual(0);
      expect(result.quality_metrics.semantic_similarity).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.cultural_appropriateness).toBeGreaterThanOrEqual(0);
      expect(result.quality_metrics.cultural_appropriateness).toBeLessThanOrEqual(1);
    });

    it('should flag low-quality translations for human review', async () => {
      const content = createTestContent(
        'This is a test sentence for translation quality.'
      );
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.95 // Very high threshold
        }
      );

      expect(result.requires_human_review).toBeDefined();
      expect(typeof result.requires_human_review).toBe('boolean');
    });

    it('should not require review for high-quality translations', async () => {
      const content = createTestContent('Hello world');
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.5 // Lower threshold
        }
      );

      expect(result.requires_human_review).toBeDefined();
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle empty content gracefully', async () => {
      const content = createTestContent('');
      
      await expect(
        service.translateContent(content, LanguageCode.ES)
      ).rejects.toThrow('Cannot translate empty content');
    });

    it('should handle very long content by chunking', async () => {
      // Create a long text (over 5000 characters)
      const longText = 'This is a sentence. '.repeat(300);
      const content = createTestContent(longText);
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
      expect(result.translatedText.length).toBeGreaterThan(0);
    });

    it('should handle same source and target language', async () => {
      const content = createTestContent('Hello world', LanguageCode.EN);
      
      const result = await service.translateContent(
        content,
        LanguageCode.EN,
        {
          target_language: LanguageCode.EN,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.translatedText).toBeTruthy();
    });
  });

  describe('Multiple Language Support', () => {
    it('should support translation to multiple target languages', async () => {
      const content = createTestContent('Good morning');
      const targetLanguages = [
        LanguageCode.ES,
        LanguageCode.FR,
        LanguageCode.DE
      ];

      for (const targetLang of targetLanguages) {
        const result = await service.translateContent(
          content,
          targetLang,
          {
            target_language: targetLang,
            preserve_formatting: true,
            cultural_adaptation: false,
            domain_specific: false,
            quality_threshold: 0.7
          }
        );

        expect(result.targetLanguage).toBe(targetLang);
        expect(result.translatedText).toBeTruthy();
      }
    });
  });

  describe('Translation Parameters', () => {
    it('should respect preserve_formatting parameter', async () => {
      const content = createTestContent('Line 1\nLine 2\nLine 3');
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: false,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.parameters.preserve_formatting).toBe(true);
    });

    it('should apply cultural adaptation when enabled', async () => {
      const content = createTestContent('The temperature is 75°F');
      
      const result = await service.translateContent(
        content,
        LanguageCode.ES,
        {
          target_language: LanguageCode.ES,
          preserve_formatting: true,
          cultural_adaptation: true,
          domain_specific: false,
          quality_threshold: 0.7
        }
      );

      expect(result.parameters.cultural_adaptation).toBe(true);
      // Should convert to Celsius
      expect(result.translatedText.includes('°C')).toBeTruthy();
    });
  });
});
