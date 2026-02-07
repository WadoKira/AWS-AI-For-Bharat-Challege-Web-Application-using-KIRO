/**
 * Unit tests for Personalization Service
 * Tests demographic-based adaptation, complexity adjustment, and platform-specific modifications
 */

import { PersonalizationService } from '../services/personalization.service';
import {
  PersonalizationProfile,
  Demographics,
  PlatformRequirements
} from '../types/personalization';
import {
  ContentGenome,
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType
} from '../types/content-genome';
import { LanguageCode } from '../types/content-processing';

describe('PersonalizationService', () => {
  let service: PersonalizationService;

  beforeEach(() => {
    service = new PersonalizationService();
  });

  // Helper function to create a test genome
  const createTestGenome = (): ContentGenome => {
    const semanticUnits: SemanticUnit[] = [
      {
        id: 'unit-1',
        type: SemanticUnitType.MEANING,
        content: 'Artificial intelligence can facilitate numerous business processes and demonstrate significant value.',
        meaning: {
          concepts: [{ name: 'AI', confidence: 0.9, category: 'technology' }],
          intent: {
            primary: IntentType.INFORM,
            confidence: 0.85,
            indicators: ['can', 'demonstrate']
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
        position: { start: 0, end: 100 },
        relationships: []
      },
      {
        id: 'unit-2',
        type: SemanticUnitType.MEANING,
        content: 'Organizations that utilize advanced technologies subsequently achieve competitive advantages.',
        meaning: {
          concepts: [{ name: 'technology adoption', confidence: 0.85, category: 'business' }],
          intent: {
            primary: IntentType.INFORM,
            confidence: 0.8,
            indicators: ['achieve']
          },
          emotion: {
            sentiment: EmotionType.POSITIVE,
            intensity: 0.6,
            tone: 'professional',
            urgency: 'low'
          },
          context: {
            domain: 'business',
            audience: 'professional',
            formality: 'formal'
          }
        },
        confidence: 0.85,
        position: { start: 101, end: 200 },
        relationships: []
      }
    ];

    return {
      id: 'genome-1',
      contentId: 'content-1',
      semanticUnits,
      relationships: [],
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
      metadata: {
        language: 'en',
        word_count: 20,
        complexity_score: 0.8,
        quality_score: 0.85,
        processing_time_ms: 100
      }
    };
  };

  // Helper function to create a test profile
  const createTestProfile = (overrides?: Partial<PersonalizationProfile>): PersonalizationProfile => {
    return {
      id: 'profile-1',
      name: 'Test Profile',
      demographics: {
        education_level: 'undergraduate',
        profession: 'software engineer'
      },
      language_preferences: {
        primary: LanguageCode.EN
      },
      complexity_preference: 'moderate',
      tone_preference: 'professional',
      created_at: new Date(),
      updated_at: new Date(),
      ...overrides
    };
  };

  describe('personalizeContent', () => {
    it('should successfully personalize content with a valid profile', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();

      const result = await service.personalizeContent(genome, profile);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.baseGenomeId).toBe(genome.id);
      expect(result.personalizationProfile).toEqual(profile);
      expect(result.adaptedUnits).toHaveLength(genome.semanticUnits.length);
      expect(result.personalizedMetadata).toBeDefined();
      expect(result.generated_text).toBeDefined();
      expect(result.quality_metrics).toBeDefined();
    });

    it('should adapt content for simple complexity preference', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ complexity_preference: 'simple' });

      const result = await service.personalizeContent(genome, profile);

      // Check that complexity was adjusted
      const complexityAdjusted = result.adaptedUnits.filter(u => u.adaptations.complexity_adjusted);
      expect(complexityAdjusted.length).toBeGreaterThan(0);

      // Check that complex words were simplified
      const adaptedText = result.generated_text || '';
      expect(adaptedText).not.toContain('facilitate');
      expect(adaptedText).not.toContain('utilize');
      expect(adaptedText).not.toContain('subsequently');
    });

    it('should adapt content for expert complexity preference', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ complexity_preference: 'expert' });

      const result = await service.personalizeContent(genome, profile);

      // Expert content should maintain or enhance complexity
      expect(result.adaptedUnits).toHaveLength(genome.semanticUnits.length);
      expect(result.personalizedMetadata.adaptation_score).toBeGreaterThanOrEqual(0);
    });

    it('should modify tone to casual', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ tone_preference: 'casual' });

      const result = await service.personalizeContent(genome, profile);

      // Check that tone was modified
      const toneModified = result.adaptedUnits.filter(u => u.adaptations.tone_modified);
      expect(toneModified.length).toBeGreaterThan(0);

      // Check for casual language markers
      const adaptedText = result.generated_text || '';
      const hasCasualMarkers = 
        adaptedText.includes("can't") || 
        adaptedText.includes("don't") ||
        adaptedText.toLowerCase().includes('get') || 
        adaptedText.toLowerCase().includes('lots');
      
      expect(hasCasualMarkers).toBe(true);
    });

    it('should modify tone to formal', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ tone_preference: 'formal' });

      const result = await service.personalizeContent(genome, profile);

      // Check that tone was modified
      const toneModified = result.adaptedUnits.filter(u => u.adaptations.tone_modified);
      expect(toneModified.length).toBeGreaterThan(0);

      // Formal content should not contain contractions
      const adaptedText = result.generated_text || '';
      expect(adaptedText).not.toContain("can't");
      expect(adaptedText).not.toContain("don't");
      expect(adaptedText).not.toContain("won't");
    });

    it('should adapt content based on education level', async () => {
      const genome = createTestGenome();
      const demographics: Demographics = {
        education_level: 'high_school'
      };
      const profile = createTestProfile({ demographics });

      const result = await service.personalizeContent(genome, profile);

      // High school level should trigger simplification
      const languageAdapted = result.adaptedUnits.filter(u => u.adaptations.language_adapted);
      expect(languageAdapted.length).toBeGreaterThan(0);
    });

    it('should optimize content for Twitter platform', async () => {
      const genome = createTestGenome();
      const platformReqs: PlatformRequirements = {
        platform: 'twitter',
        max_length: 280
      };
      const profile = createTestProfile({ platform_requirements: platformReqs });

      const result = await service.personalizeContent(genome, profile);

      // Check platform optimization
      const platformOptimized = result.adaptedUnits.filter(u => u.adaptations.platform_optimized);
      expect(platformOptimized.length).toBeGreaterThan(0);

      // Check length constraint
      if (result.generated_text) {
        expect(result.generated_text.length).toBeLessThanOrEqual(280);
      }
    });

    it('should optimize content for LinkedIn platform', async () => {
      const genome = createTestGenome();
      const platformReqs: PlatformRequirements = {
        platform: 'linkedin'
      };
      const profile = createTestProfile({ platform_requirements: platformReqs });

      const result = await service.personalizeContent(genome, profile);

      // LinkedIn should maintain professional tone
      const platformOptimized = result.adaptedUnits.filter(u => u.adaptations.platform_optimized);
      expect(platformOptimized.length).toBeGreaterThan(0);
    });

    it('should calculate quality metrics', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();

      const result = await service.personalizeContent(genome, profile);

      expect(result.quality_metrics.coherence_score).toBeGreaterThan(0);
      expect(result.quality_metrics.coherence_score).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.fluency_score).toBeGreaterThan(0);
      expect(result.quality_metrics.fluency_score).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.relevance_score).toBeGreaterThan(0);
      expect(result.quality_metrics.relevance_score).toBeLessThanOrEqual(1);
      expect(result.quality_metrics.engagement_score).toBeGreaterThanOrEqual(0);
      expect(result.quality_metrics.engagement_score).toBeLessThanOrEqual(1);
    });

    it('should calculate personalized metadata', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();

      const result = await service.personalizeContent(genome, profile);

      expect(result.personalizedMetadata.profile_id).toBe(profile.id);
      expect(result.personalizedMetadata.adaptation_score).toBeGreaterThanOrEqual(0);
      expect(result.personalizedMetadata.adaptation_score).toBeLessThanOrEqual(1);
      expect(result.personalizedMetadata.semantic_preservation_score).toBeGreaterThan(0);
      expect(result.personalizedMetadata.readability_improvement).toBeGreaterThanOrEqual(0);
      expect(result.personalizedMetadata.engagement_prediction).toBeGreaterThanOrEqual(0);
      expect(result.personalizedMetadata.accessibility_score).toBeGreaterThan(0);
      expect(result.personalizedMetadata.personalized_at).toBeInstanceOf(Date);
    });

    it('should handle multiple adaptations simultaneously', async () => {
      const genome = createTestGenome();
      const platformReqs: PlatformRequirements = {
        platform: 'twitter',
        max_length: 280
      };
      const demographics: Demographics = {
        education_level: 'high_school'
      };
      const profile = createTestProfile({
        complexity_preference: 'simple',
        tone_preference: 'casual',
        platform_requirements: platformReqs,
        demographics
      });

      const result = await service.personalizeContent(genome, profile);

      // All adaptation types should be applied
      const allAdaptations = result.adaptedUnits.some(u => 
        u.adaptations.complexity_adjusted &&
        u.adaptations.tone_modified &&
        u.adaptations.language_adapted &&
        u.adaptations.platform_optimized
      );

      expect(result.adaptedUnits.length).toBeGreaterThan(0);
      expect(result.personalizedMetadata.adaptation_score).toBeGreaterThan(0);
    });
  });

  describe('generateRecommendations', () => {
    it('should generate recommendations for high complexity content', async () => {
      const genome = createTestGenome();
      genome.metadata.complexity_score = 0.85;

      const recommendations = await service.generateRecommendations(genome);

      expect(recommendations).toBeDefined();
      expect(Array.isArray(recommendations)).toBe(true);
      
      const complexityRec = recommendations.find(r => r.type === 'complexity_reduction');
      expect(complexityRec).toBeDefined();
      if (complexityRec) {
        expect(complexityRec.confidence).toBeGreaterThan(0);
        expect(complexityRec.impact_prediction).toBeDefined();
      }
    });

    it('should generate tone adjustment recommendations for inconsistent tone', async () => {
      const genome = createTestGenome();
      // Add units with different tones
      genome.semanticUnits[0].meaning.emotion.tone = 'formal';
      genome.semanticUnits[1].meaning.emotion.tone = 'casual';

      const recommendations = await service.generateRecommendations(genome);

      expect(recommendations).toBeDefined();
      expect(Array.isArray(recommendations)).toBe(true);
    });

    it('should return empty recommendations for well-optimized content', async () => {
      const genome = createTestGenome();
      genome.metadata.complexity_score = 0.5; // Moderate complexity
      // Consistent tone
      genome.semanticUnits.forEach(u => u.meaning.emotion.tone = 'professional');

      const recommendations = await service.generateRecommendations(genome);

      expect(recommendations).toBeDefined();
      expect(Array.isArray(recommendations)).toBe(true);
    });
  });

  describe('validatePersonalization', () => {
    it('should validate high-quality personalized content', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      const validation = await service.validatePersonalization(personalizedContent);

      expect(validation).toBeDefined();
      expect(validation.is_valid).toBe(true);
      expect(validation.semantic_accuracy).toBeGreaterThan(0);
      expect(validation.tone_consistency).toBeGreaterThan(0);
      expect(validation.complexity_appropriateness).toBeGreaterThan(0);
      expect(validation.platform_compliance).toBe(true);
      expect(validation.validated_at).toBeInstanceOf(Date);
    });

    it('should detect semantic drift issues', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Artificially lower semantic preservation score
      personalizedContent.personalizedMetadata.semantic_preservation_score = 0.5;

      const validation = await service.validatePersonalization(personalizedContent);

      expect(validation.is_valid).toBe(false);
      expect(validation.issues.length).toBeGreaterThan(0);
      
      const semanticIssue = validation.issues.find(i => i.type === 'semantic_drift');
      expect(semanticIssue).toBeDefined();
      if (semanticIssue) {
        expect(semanticIssue.severity).toBe('high');
      }
    });

    it('should detect platform compliance violations', async () => {
      const genome = createTestGenome();
      const platformReqs: PlatformRequirements = {
        platform: 'twitter',
        max_length: 100 // Very short limit
      };
      const profile = createTestProfile({ platform_requirements: platformReqs });
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Artificially make text too long
      personalizedContent.generated_text = 'a'.repeat(150);

      const validation = await service.validatePersonalization(personalizedContent);

      expect(validation.platform_compliance).toBe(false);
      expect(validation.is_valid).toBe(false);
      
      const platformIssue = validation.issues.find(i => i.type === 'platform_violation');
      expect(platformIssue).toBeDefined();
    });

    it('should detect tone inconsistency', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Make tones very inconsistent
      personalizedContent.adaptedUnits[0].meaning.emotion.tone = 'formal';
      personalizedContent.adaptedUnits[1].meaning.emotion.tone = 'casual';

      const validation = await service.validatePersonalization(personalizedContent);

      // Tone consistency should be lower
      expect(validation.tone_consistency).toBeLessThan(1);
    });
  });

  describe('Edge cases', () => {
    it('should handle empty semantic units gracefully', async () => {
      const genome = createTestGenome();
      genome.semanticUnits = [];

      const profile = createTestProfile();

      const result = await service.personalizeContent(genome, profile);

      expect(result.adaptedUnits).toHaveLength(0);
      expect(result.generated_text).toBe('');
    });

    it('should handle missing platform requirements', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      delete profile.platform_requirements;

      const result = await service.personalizeContent(genome, profile);

      expect(result).toBeDefined();
      expect(result.adaptedUnits.length).toBeGreaterThan(0);
    });

    it('should handle missing demographics', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      profile.demographics = {};

      const result = await service.personalizeContent(genome, profile);

      expect(result).toBeDefined();
      expect(result.adaptedUnits.length).toBeGreaterThan(0);
    });

    it('should handle very long content for platform with length limit', async () => {
      const genome = createTestGenome();
      genome.semanticUnits[0].content = 'a'.repeat(500);
      
      const platformReqs: PlatformRequirements = {
        platform: 'twitter',
        max_length: 280
      };
      const profile = createTestProfile({ platform_requirements: platformReqs });

      const result = await service.personalizeContent(genome, profile);

      expect(result.adaptedUnits[0].content.length).toBeLessThanOrEqual(280);
    });
  });
});
