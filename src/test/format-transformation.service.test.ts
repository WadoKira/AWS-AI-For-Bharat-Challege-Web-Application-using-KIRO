/**
 * Unit tests for Format Transformation Service
 * Tests text-to-audio, text-to-video, summarization, and interactive content generation
 */

import { FormatTransformationService } from '@/services/format-transformation.service';
import {
  ContentFormat,
  LanguageCode
} from '@/types/content-processing';
import {
  SummaryType,
  TransformationParameters
} from '@/types/transformation';
import {
  PersonalizedContent,
  AdaptedSemanticUnit
} from '@/types/personalization';
import { 
  SemanticUnitType,
  IntentType,
  EmotionType
} from '@/types/content-genome';

describe('FormatTransformationService', () => {
  let service: FormatTransformationService;
  let mockPersonalizedContent: PersonalizedContent;

  beforeEach(() => {
    service = new FormatTransformationService();

    // Create mock personalized content
    const adaptedUnits: AdaptedSemanticUnit[] = [
      {
        id: 'adapted-unit-1',
        original_unit_id: 'unit-1',
        type: SemanticUnitType.MEANING,
        content: 'Artificial intelligence is transforming modern business operations.',
        meaning: {
          concepts: [{ name: 'AI', confidence: 0.9, category: 'technology' }],
          intent: { primary: IntentType.INFORM, secondary: undefined, confidence: 0.9, indicators: ['discusses', 'explains'] },
          emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'professional', urgency: 'medium' },
          context: { domain: 'business', audience: 'professional', formality: 'formal' }
        },
        confidence: 0.95,
        position: { start: 0, end: 100 },
        relationships: [],
        adaptations: {
          complexity_adjusted: true,
          tone_modified: false,
          language_adapted: false,
          platform_optimized: true
        },
        adaptation_confidence: 0.95
      },
      {
        id: 'adapted-unit-2',
        original_unit_id: 'unit-2',
        type: SemanticUnitType.MEANING,
        content: 'Companies are adopting AI technologies to improve efficiency and reduce costs.',
        meaning: {
          concepts: [{ name: 'efficiency', confidence: 0.85, category: 'business' }],
          intent: { primary: IntentType.INFORM, secondary: undefined, confidence: 0.9, indicators: ['adopting', 'improve'] },
          emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'professional', urgency: 'medium' },
          context: { domain: 'business', audience: 'professional', formality: 'formal' }
        },
        confidence: 0.92,
        position: { start: 100, end: 200 },
        relationships: [],
        adaptations: {
          complexity_adjusted: true,
          tone_modified: false,
          language_adapted: false,
          platform_optimized: true
        },
        adaptation_confidence: 0.92
      },
      {
        id: 'adapted-unit-3',
        original_unit_id: 'unit-3',
        type: SemanticUnitType.MEANING,
        content: 'The future of work will require adaptation to AI-driven processes.',
        meaning: {
          concepts: [{ name: 'future of work', confidence: 0.88, category: 'business' }],
          intent: { primary: IntentType.INFORM, secondary: undefined, confidence: 0.9, indicators: ['require', 'adaptation'] },
          emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.5, tone: 'professional', urgency: 'medium' },
          context: { domain: 'business', audience: 'professional', formality: 'formal' }
        },
        confidence: 0.90,
        position: { start: 200, end: 300 },
        relationships: [],
        adaptations: {
          complexity_adjusted: true,
          tone_modified: false,
          language_adapted: false,
          platform_optimized: true
        },
        adaptation_confidence: 0.90
      }
    ];

    mockPersonalizedContent = {
      id: 'personalized-1',
      baseGenomeId: 'genome-1',
      personalizationProfile: {
        id: 'profile-1',
        name: 'Professional Audience',
        demographics: {
          age_range: { min: 25, max: 45 },
          education_level: 'professional',
          interests: ['technology', 'business']
        },
        language_preferences: {
          primary: LanguageCode.EN
        },
        complexity_preference: 'moderate',
        tone_preference: 'professional',
        platform_requirements: {
          platform: 'linkedin',
          max_length: 1000
        },
        created_at: new Date(),
        updated_at: new Date()
      },
      adaptedUnits,
      personalizedMetadata: {
        profile_id: 'profile-1',
        adaptation_score: 0.93,
        semantic_preservation_score: 0.92,
        readability_improvement: 0.15,
        engagement_prediction: 0.85,
        accessibility_score: 0.90,
        personalized_at: new Date()
      },
      quality_metrics: {
        coherence_score: 0.92,
        fluency_score: 0.90,
        relevance_score: 0.88,
        engagement_score: 0.85
      }
    };
  });

  describe('Text-to-Audio Transformation (Requirement 5.1)', () => {
    it('should convert text content to audio format', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.AUDIO,
        quality_level: 'high',
        custom_parameters: {
          speed: 1.0,
          pitch: 0,
          volume: 80,
          format: 'mp3'
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.AUDIO,
        params
      );

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.sourceContentId).toBe(mockPersonalizedContent.id);
      expect(result.targetFormat).toBe(ContentFormat.AUDIO);
      expect(result.content).toBeInstanceOf(Buffer);
      expect(result.metadata.duration).toBeGreaterThan(0);
      expect(result.metadata.file_size).toBeGreaterThan(0);
      expect(result.metadata.quality_score).toBeGreaterThan(0);
      expect(result.metadata.quality_score).toBeLessThanOrEqual(1);
    });

    it('should handle different audio quality levels', async () => {
      const highQuality = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.AUDIO,
        { target_format: ContentFormat.AUDIO, quality_level: 'premium' }
      );

      const lowQuality = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.AUDIO,
        { target_format: ContentFormat.AUDIO, quality_level: 'draft' }
      );

      expect(highQuality.metadata.quality_score).toBeGreaterThan(
        lowQuality.metadata.quality_score
      );
    });

    it('should calculate appropriate audio duration', async () => {
      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.AUDIO
      );

      // Duration should be reasonable for the text length
      const textLength = mockPersonalizedContent.adaptedUnits
        .map(u => u.content)
        .join(' ').length;
      
      expect(result.metadata.duration).toBeGreaterThan(0);
      expect(result.metadata.duration).toBeLessThan(300); // Less than 5 minutes
    });
  });

  describe('Text-to-Video Transformation (Requirement 5.2)', () => {
    it('should convert text content to video format', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.VIDEO,
        quality_level: 'high',
        custom_parameters: {
          resolution: '1080p',
          aspect_ratio: '16:9',
          subtitles: true,
          background_music: false
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.VIDEO,
        params
      );

      expect(result).toBeDefined();
      expect(result.targetFormat).toBe(ContentFormat.VIDEO);
      expect(result.content).toBeInstanceOf(Buffer);
      expect(result.metadata.duration).toBeGreaterThan(0);
      expect(result.metadata.dimensions).toBeDefined();
      if (result.metadata.dimensions) {
        expect(result.metadata.dimensions.width).toBe(1920);
        expect(result.metadata.dimensions.height).toBe(1080);
      }
    });

    it('should support different video resolutions', async () => {
      const resolutions = ['720p', '1080p', '4k'];

      for (const resolution of resolutions) {
        const result = await service.transformFormat(
          mockPersonalizedContent,
          ContentFormat.VIDEO,
          {
            target_format: ContentFormat.VIDEO,
            custom_parameters: { resolution, aspect_ratio: '16:9' }
          }
        );

        expect(result.metadata.dimensions).toBeDefined();
      }
    });

    it('should support different aspect ratios', async () => {
      const aspectRatios = ['16:9', '9:16', '1:1', '4:3'];

      for (const aspectRatio of aspectRatios) {
        const result = await service.transformFormat(
          mockPersonalizedContent,
          ContentFormat.VIDEO,
          {
            target_format: ContentFormat.VIDEO,
            custom_parameters: { resolution: '1080p', aspect_ratio: aspectRatio }
          }
        );

        expect(result.metadata.dimensions).toBeDefined();
      }
    });
  });

  describe('Content Summarization (Requirement 5.3)', () => {
    it('should generate extractive summary', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.EXTRACTIVE
      );

      expect(result).toBeDefined();
      expect(result.summaryType).toBe(SummaryType.EXTRACTIVE);
      expect(result.summary).toBeDefined();
      expect(result.summary.length).toBeGreaterThan(0);
      expect(result.compression_ratio).toBeGreaterThan(0);
      expect(result.compression_ratio).toBeLessThan(1);
      expect(result.key_points).toBeDefined();
      expect(result.key_points.length).toBeGreaterThan(0);
    });

    it('should generate abstractive summary', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.ABSTRACTIVE
      );

      expect(result.summaryType).toBe(SummaryType.ABSTRACTIVE);
      expect(result.summary).toBeDefined();
      expect(result.quality_metrics.coherence_score).toBeGreaterThan(0);
    });

    it('should generate bullet point summary', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.BULLET_POINTS
      );

      expect(result.summaryType).toBe(SummaryType.BULLET_POINTS);
      expect(result.summary).toContain('•');
      expect(result.key_points.length).toBeGreaterThan(0);
    });

    it('should generate executive summary', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.EXECUTIVE
      );

      expect(result.summaryType).toBe(SummaryType.EXECUTIVE);
      expect(result.summary).toBeDefined();
      expect(result.summary.length).toBeGreaterThan(0);
    });

    it('should generate social media summary', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.SOCIAL_MEDIA
      );

      expect(result.summaryType).toBe(SummaryType.SOCIAL_MEDIA);
      expect(result.summary.length).toBeLessThanOrEqual(280); // Twitter limit
    });

    it('should compress content appropriately', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.EXTRACTIVE
      );

      const originalLength = mockPersonalizedContent.adaptedUnits
        .map(u => u.content)
        .join(' ').length;
      
      expect(result.summary.length).toBeLessThan(originalLength);
      expect(result.compression_ratio).toBeLessThan(1);
    });
  });

  describe('Interactive Content Generation (Requirement 5.4)', () => {
    it('should generate quiz from content', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.INTERACTIVE,
        custom_parameters: {
          interaction_type: 'quiz',
          complexity_level: 'moderate',
          engagement_features: ['progress_bar', 'feedback'],
          responsive_design: true
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.INTERACTIVE,
        params
      );

      expect(result.targetFormat).toBe(ContentFormat.INTERACTIVE);
      expect(result.content).toBeDefined();
      
      const quiz = JSON.parse(result.content as string);
      expect(quiz.type).toBe('quiz');
      expect(quiz.questions).toBeDefined();
      expect(quiz.questions.length).toBeGreaterThan(0);
    });

    it('should generate poll from content', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.INTERACTIVE,
        custom_parameters: {
          interaction_type: 'poll',
          complexity_level: 'simple',
          engagement_features: ['show_results'],
          responsive_design: true
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.INTERACTIVE,
        params
      );

      const poll = JSON.parse(result.content as string);
      expect(poll.type).toBe('poll');
      expect(poll.question).toBeDefined();
      expect(poll.options).toBeDefined();
      expect(poll.options.length).toBeGreaterThan(0);
    });

    it('should generate survey from content', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.INTERACTIVE,
        custom_parameters: {
          interaction_type: 'survey',
          complexity_level: 'moderate',
          engagement_features: ['progress_bar'],
          responsive_design: true
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.INTERACTIVE,
        params
      );

      const survey = JSON.parse(result.content as string);
      expect(survey.type).toBe('survey');
      expect(survey.questions).toBeDefined();
      expect(survey.questions.length).toBeGreaterThan(0);
    });

    it('should generate infographic from content', async () => {
      const params: TransformationParameters = {
        target_format: ContentFormat.INTERACTIVE,
        custom_parameters: {
          interaction_type: 'infographic',
          complexity_level: 'simple',
          engagement_features: [],
          responsive_design: true
        }
      };

      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.INTERACTIVE,
        params
      );

      const infographic = JSON.parse(result.content as string);
      expect(infographic.type).toBe('infographic');
      expect(infographic.sections).toBeDefined();
      expect(infographic.sections.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling (Requirement 5.5)', () => {
    it('should throw error for unsupported format', async () => {
      await expect(
        service.transformFormat(
          mockPersonalizedContent,
          'unsupported' as ContentFormat
        )
      ).rejects.toThrow();
    });

    it('should provide detailed error information on failure', async () => {
      try {
        await service.transformFormat(
          mockPersonalizedContent,
          'invalid' as ContentFormat
        );
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain('Unsupported target format');
      }
    });
  });

  describe('Model Management', () => {
    it('should allow setting transformation model', async () => {
      await expect(
        service.setTransformationModel(ContentFormat.AUDIO, 'custom-tts-v2')
      ).resolves.not.toThrow();
    });

    it('should allow setting models for different formats', async () => {
      await service.setTransformationModel(ContentFormat.AUDIO, 'audio-model-v1');
      await service.setTransformationModel(ContentFormat.VIDEO, 'video-model-v1');
      await service.setTransformationModel(ContentFormat.TEXT, 'text-model-v1');
      
      // Models should be set without errors
      expect(true).toBe(true);
    });
  });

  describe('Quality Metrics', () => {
    it('should include quality scores in transformation metadata', async () => {
      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.AUDIO
      );

      expect(result.metadata.quality_score).toBeDefined();
      expect(result.metadata.quality_score).toBeGreaterThan(0);
      expect(result.metadata.quality_score).toBeLessThanOrEqual(1);
    });

    it('should include processing time in metadata', async () => {
      const result = await service.transformFormat(
        mockPersonalizedContent,
        ContentFormat.VIDEO
      );

      expect(result.metadata.processing_time_ms).toBeDefined();
      expect(result.metadata.processing_time_ms).toBeGreaterThan(0);
    });

    it('should include quality metrics in summaries', async () => {
      const result = await service.generateSummary(
        mockPersonalizedContent,
        SummaryType.EXTRACTIVE
      );

      expect(result.quality_metrics).toBeDefined();
      expect(result.quality_metrics.coherence_score).toBeGreaterThan(0);
      expect(result.quality_metrics.coverage_score).toBeGreaterThan(0);
      expect(result.quality_metrics.conciseness_score).toBeGreaterThan(0);
    });
  });
});
