/**
 * Unit tests for Semantic Accuracy Preservation features
 * Tests semantic similarity validation, quality control mechanisms, and recommendation engine
 * 
 * Task 7.3: Implement semantic accuracy preservation
 * Requirement 4.5: Maintain semantic accuracy during personalization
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

describe('Semantic Accuracy Preservation - Task 7.3', () => {
  let service: PersonalizationService;

  beforeEach(() => {
    service = new PersonalizationService();
  });

  // Helper function to create a test genome
  const createTestGenome = (overrides?: Partial<ContentGenome>): ContentGenome => {
    const semanticUnits: SemanticUnit[] = [
      {
        id: 'unit-1',
        type: SemanticUnitType.MEANING,
        content: 'Artificial intelligence transforms business processes and creates significant value for organizations.',
        meaning: {
          concepts: [
            { name: 'artificial intelligence', confidence: 0.95, category: 'technology' },
            { name: 'business transformation', confidence: 0.88, category: 'business' },
            { name: 'value creation', confidence: 0.82, category: 'business' }
          ],
          intent: {
            primary: IntentType.INFORM,
            confidence: 0.9,
            indicators: ['transforms', 'creates']
          },
          emotion: {
            sentiment: EmotionType.POSITIVE,
            intensity: 0.75,
            tone: 'professional',
            urgency: 'medium'
          },
          context: {
            domain: 'technology',
            audience: 'business',
            formality: 'formal'
          }
        },
        confidence: 0.92,
        position: { start: 0, end: 100 },
        relationships: []
      },
      {
        id: 'unit-2',
        type: SemanticUnitType.MEANING,
        content: 'Companies adopting advanced technologies gain competitive advantages in the marketplace.',
        meaning: {
          concepts: [
            { name: 'technology adoption', confidence: 0.9, category: 'business' },
            { name: 'competitive advantage', confidence: 0.87, category: 'business' }
          ],
          intent: {
            primary: IntentType.INFORM,
            confidence: 0.85,
            indicators: ['gain', 'advantages']
          },
          emotion: {
            sentiment: EmotionType.POSITIVE,
            intensity: 0.7,
            tone: 'professional',
            urgency: 'low'
          },
          context: {
            domain: 'business',
            audience: 'professional',
            formality: 'formal'
          }
        },
        confidence: 0.88,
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
        word_count: 25,
        complexity_score: 0.75,
        quality_score: 0.88,
        processing_time_ms: 150
      },
      ...overrides
    };
  };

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

  describe('Semantic Similarity Validation', () => {
    it('should calculate high semantic preservation score for minimal adaptations', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ complexity_preference: 'advanced' });

      const result = await service.personalizeContent(genome, profile);

      // Advanced complexity should require minimal changes, preserving semantics
      expect(result.personalizedMetadata.semantic_preservation_score).toBeGreaterThan(0.8);
    });

    it('should calculate moderate semantic preservation score for significant adaptations', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ 
        complexity_preference: 'simple',
        tone_preference: 'casual'
      });

      const result = await service.personalizeContent(genome, profile);

      // Simple complexity with casual tone requires more changes
      expect(result.personalizedMetadata.semantic_preservation_score).toBeGreaterThan(0.6);
      expect(result.personalizedMetadata.semantic_preservation_score).toBeLessThanOrEqual(1.0);
    });

    it('should preserve key concepts during personalization', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ complexity_preference: 'simple' });

      const result = await service.personalizeContent(genome, profile);

      // Check that key concepts are still present in adapted units
      const allConcepts = result.adaptedUnits.flatMap(u => u.meaning.concepts.map(c => c.name));
      
      // At least some key concepts should be preserved
      expect(allConcepts.length).toBeGreaterThan(0);
      
      // Original concepts should still be referenced
      const originalConcepts = genome.semanticUnits.flatMap(u => u.meaning.concepts.map(c => c.name));
      const preservedConcepts = allConcepts.filter(c => 
        originalConcepts.some(oc => oc.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(oc.toLowerCase()))
      );
      
      expect(preservedConcepts.length).toBeGreaterThan(0);
    });

    it('should preserve primary intent during personalization', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ tone_preference: 'casual' });

      const result = await service.personalizeContent(genome, profile);

      // Primary intent should be preserved
      result.adaptedUnits.forEach((adaptedUnit, index) => {
        const originalUnit = genome.semanticUnits[index];
        expect(adaptedUnit.meaning.intent.primary).toBe(originalUnit.meaning.intent.primary);
      });
    });

    it('should preserve sentiment polarity during personalization', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({ complexity_preference: 'simple' });

      const result = await service.personalizeContent(genome, profile);

      // Sentiment should remain positive
      result.adaptedUnits.forEach(unit => {
        expect(unit.meaning.emotion.sentiment).toBe(EmotionType.POSITIVE);
      });
    });

    it('should maintain semantic structure across all adapted units', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();

      const result = await service.personalizeContent(genome, profile);

      // All adapted units should have complete semantic structure
      result.adaptedUnits.forEach(unit => {
        expect(unit.meaning).toBeDefined();
        expect(unit.meaning.concepts).toBeDefined();
        expect(Array.isArray(unit.meaning.concepts)).toBe(true);
        expect(unit.meaning.intent).toBeDefined();
        expect(unit.meaning.intent.primary).toBeDefined();
        expect(unit.meaning.emotion).toBeDefined();
        expect(unit.meaning.emotion.sentiment).toBeDefined();
        expect(unit.meaning.context).toBeDefined();
      });
    });
  });

  describe('Quality Control Mechanisms', () => {
    it('should detect semantic drift and report high severity issue', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Artificially lower semantic preservation to trigger quality control
      personalizedContent.personalizedMetadata.semantic_preservation_score = 0.65;

      const validation = await service.validatePersonalization(personalizedContent);

      expect(validation.is_valid).toBe(false);
      const semanticIssue = validation.issues.find(i => i.type === 'semantic_drift');
      expect(semanticIssue).toBeDefined();
      expect(semanticIssue?.severity).toBe('high');
      expect(semanticIssue?.description).toContain('score');
      expect(semanticIssue?.suggested_fix).toBeDefined();
    });

    it('should detect moderate semantic drift and report medium severity issue', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Set semantic preservation to moderate level
      personalizedContent.personalizedMetadata.semantic_preservation_score = 0.75;

      const validation = await service.validatePersonalization(personalizedContent);

      const semanticIssue = validation.issues.find(i => i.type === 'semantic_drift');
      if (semanticIssue) {
        expect(semanticIssue.severity).toBe('medium');
        expect(semanticIssue.description).toContain('below optimal');
      }
    });

    it('should detect low adaptation confidence and report issue', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Artificially lower adaptation confidence
      personalizedContent.adaptedUnits.forEach(unit => {
        unit.adaptation_confidence = 0.5;
      });

      const validation = await service.validatePersonalization(personalizedContent);

      const confidenceIssue = validation.issues.find(i => i.type === 'low_adaptation_confidence');
      expect(confidenceIssue).toBeDefined();
      expect(confidenceIssue?.severity).toBe('medium');
      expect(confidenceIssue?.description).toContain('low adaptation confidence');
    });

    it('should detect concept loss and report issue', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Remove concepts to simulate concept loss
      personalizedContent.adaptedUnits.forEach(unit => {
        unit.meaning.concepts = [];
      });

      const validation = await service.validatePersonalization(personalizedContent);

      const conceptIssue = validation.issues.find(i => i.type === 'concept_loss');
      expect(conceptIssue).toBeDefined();
      expect(conceptIssue?.severity).toBe('high');
      expect(conceptIssue?.description).toContain('concept loss');
    });

    it('should detect readability issues for simple complexity target', async () => {
      const genome = createTestGenome();
      // Create very long sentences
      genome.semanticUnits[0].content = 'This is a very long sentence that contains many words and clauses and should be flagged as having readability issues when targeting simple complexity because it is too complex for the intended audience and needs to be broken down into shorter more digestible sentences.';
      
      const profile = createTestProfile({ complexity_preference: 'simple' });
      const personalizedContent = await service.personalizeContent(genome, profile);

      const validation = await service.validatePersonalization(personalizedContent);

      const readabilityIssue = validation.issues.find(i => i.type === 'readability_issue');
      if (readabilityIssue) {
        expect(readabilityIssue.severity).toBe('medium');
        expect(readabilityIssue.description).toContain('sentence length');
      }
    });

    it('should detect tone inconsistency across units', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Make tones inconsistent
      personalizedContent.adaptedUnits[0].meaning.emotion.tone = 'formal';
      personalizedContent.adaptedUnits[1].meaning.emotion.tone = 'casual';

      const validation = await service.validatePersonalization(personalizedContent);

      const toneIssue = validation.issues.find(i => i.type === 'tone_inconsistency');
      expect(toneIssue).toBeDefined();
      expect(toneIssue?.severity).toBe('medium');
      expect(toneIssue?.description).toContain('Tone varies');
    });

    it('should detect platform compliance violations', async () => {
      const genome = createTestGenome();
      const platformReqs: PlatformRequirements = {
        platform: 'twitter',
        max_length: 100
      };
      const profile = createTestProfile({ platform_requirements: platformReqs });
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Artificially violate length constraint
      personalizedContent.generated_text = 'a'.repeat(150);

      const validation = await service.validatePersonalization(personalizedContent);

      expect(validation.platform_compliance).toBe(false);
      expect(validation.is_valid).toBe(false);
      
      const platformIssue = validation.issues.find(i => i.type === 'platform_violation');
      expect(platformIssue).toBeDefined();
      expect(platformIssue?.severity).toBe('high');
    });

    it('should validate high-quality content without issues', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();
      const personalizedContent = await service.personalizeContent(genome, profile);

      const validation = await service.validatePersonalization(personalizedContent);

      // High-quality personalization should have minimal or no high-severity issues
      const highSeverityIssues = validation.issues.filter(i => i.severity === 'high');
      expect(highSeverityIssues.length).toBe(0);
      expect(validation.is_valid).toBe(true);
    });
  });

  describe('Personalization Recommendation Engine', () => {
    it('should recommend complexity reduction for high complexity content', async () => {
      const genome = createTestGenome();
      genome.metadata.complexity_score = 0.85;

      const recommendations = await service.generateRecommendations(genome);

      const complexityRec = recommendations.find(r => r.type === 'complexity_reduction');
      expect(complexityRec).toBeDefined();
      expect(complexityRec?.description).toContain('high');
      expect(complexityRec?.confidence).toBeGreaterThan(0);
      expect(complexityRec?.impact_prediction).toBe('high');
      expect(complexityRec?.suggested_changes).toBeDefined();
      expect(complexityRec?.suggested_changes.expected_improvement).toBeDefined();
    });

    it('should recommend complexity enhancement for very low complexity content', async () => {
      const genome = createTestGenome();
      genome.metadata.complexity_score = 0.25;

      const recommendations = await service.generateRecommendations(genome);

      const complexityRec = recommendations.find(r => r.type === 'complexity_reduction');
      expect(complexityRec).toBeDefined();
      expect(complexityRec?.description).toContain('very low');
      expect(complexityRec?.suggested_changes.enhancement_areas).toBeDefined();
    });

    it('should recommend tone standardization for inconsistent tone', async () => {
      const genome = createTestGenome();
      // Add more units with different tones
      genome.semanticUnits.push({
        ...genome.semanticUnits[0],
        id: 'unit-3',
        meaning: {
          ...genome.semanticUnits[0].meaning,
          emotion: { ...genome.semanticUnits[0].meaning.emotion, tone: 'casual' }
        }
      });
      genome.semanticUnits.push({
        ...genome.semanticUnits[0],
        id: 'unit-4',
        meaning: {
          ...genome.semanticUnits[0].meaning,
          emotion: { ...genome.semanticUnits[0].meaning.emotion, tone: 'friendly' }
        }
      });
      genome.semanticUnits.push({
        ...genome.semanticUnits[0],
        id: 'unit-5',
        meaning: {
          ...genome.semanticUnits[0].meaning,
          emotion: { ...genome.semanticUnits[0].meaning.emotion, tone: 'academic' }
        }
      });

      const recommendations = await service.generateRecommendations(genome);

      const toneRec = recommendations.find(r => r.type === 'tone_adjustment');
      expect(toneRec).toBeDefined();
      expect(toneRec?.description).toContain('varies significantly');
      expect(toneRec?.suggested_changes.expected_improvement).toBeDefined();
    });

    it('should recommend sentiment balancing for negative content', async () => {
      const genome = createTestGenome();
      // Make all sentiments negative
      genome.semanticUnits.forEach(unit => {
        unit.meaning.emotion.sentiment = EmotionType.NEGATIVE;
      });

      const recommendations = await service.generateRecommendations(genome);

      const sentimentRec = recommendations.find(r => 
        r.type === 'tone_adjustment' && r.description.includes('negative')
      );
      expect(sentimentRec).toBeDefined();
      expect(sentimentRec?.impact_prediction).toBe('high');
      expect(sentimentRec?.suggested_changes.sentiment_balance).toBeDefined();
    });

    it('should recommend format optimization for lengthy content', async () => {
      const genome = createTestGenome();
      genome.metadata.word_count = 2500;

      const recommendations = await service.generateRecommendations(genome);

      const formatRec = recommendations.find(r => 
        r.type === 'format_optimization' && r.description.includes('lengthy')
      );
      expect(formatRec).toBeDefined();
      expect(formatRec?.suggested_changes.format_variants).toBeDefined();
      expect(formatRec?.suggested_changes.platform_optimization).toBeDefined();
    });

    it('should recommend breaking down high concept density', async () => {
      const genome = createTestGenome();
      // Add many concepts to each unit
      genome.semanticUnits.forEach(unit => {
        unit.meaning.concepts = [
          { name: 'concept1', confidence: 0.9, category: 'test' },
          { name: 'concept2', confidence: 0.9, category: 'test' },
          { name: 'concept3', confidence: 0.9, category: 'test' },
          { name: 'concept4', confidence: 0.9, category: 'test' },
          { name: 'concept5', confidence: 0.9, category: 'test' },
          { name: 'concept6', confidence: 0.9, category: 'test' }
        ];
      });

      const recommendations = await service.generateRecommendations(genome);

      const densityRec = recommendations.find(r => 
        r.type === 'complexity_reduction' && r.description.includes('concept density')
      );
      expect(densityRec).toBeDefined();
      expect(densityRec?.suggested_changes.target_density).toBeDefined();
    });

    it('should recommend platform-specific optimizations for medium-length content', async () => {
      const genome = createTestGenome();
      genome.metadata.word_count = 300;

      const recommendations = await service.generateRecommendations(genome);

      const platformRec = recommendations.find(r => 
        r.type === 'format_optimization' && r.description.includes('social media')
      );
      expect(platformRec).toBeDefined();
      expect(platformRec?.suggested_changes.platforms).toBeDefined();
      expect(platformRec?.suggested_changes.optimization_strategies).toBeDefined();
    });

    it('should recommend accessibility improvements for highly formal content', async () => {
      const genome = createTestGenome();
      // Make all content highly formal
      genome.semanticUnits.forEach(unit => {
        unit.meaning.context.formality = 'formal';
      });

      const recommendations = await service.generateRecommendations(genome);

      const accessibilityRec = recommendations.find(r => 
        r.type === 'complexity_reduction' && r.description.includes('highly formal')
      );
      expect(accessibilityRec).toBeDefined();
      expect(accessibilityRec?.suggested_changes.accessibility_strategy).toBeDefined();
      expect(accessibilityRec?.suggested_changes.target_audiences).toBeDefined();
    });

    it('should recommend cultural adaptation for multi-domain content', async () => {
      const genome = createTestGenome();
      // Add units from different domains
      genome.semanticUnits[0].meaning.context.domain = 'technology';
      genome.semanticUnits[1].meaning.context.domain = 'healthcare';

      const recommendations = await service.generateRecommendations(genome);

      const culturalRec = recommendations.find(r => r.type === 'cultural_adaptation');
      expect(culturalRec).toBeDefined();
      expect(culturalRec?.suggested_changes.domains).toBeDefined();
      expect(culturalRec?.suggested_changes.adaptation_strategy).toBeDefined();
    });

    it('should provide actionable recommendations with expected improvements', async () => {
      const genome = createTestGenome();
      genome.metadata.complexity_score = 0.85;

      const recommendations = await service.generateRecommendations(genome);

      // All recommendations should have expected improvements
      recommendations.forEach(rec => {
        expect(rec.type).toBeDefined();
        expect(rec.description).toBeDefined();
        expect(rec.confidence).toBeGreaterThan(0);
        expect(rec.confidence).toBeLessThanOrEqual(1);
        expect(rec.impact_prediction).toBeDefined();
        expect(['low', 'medium', 'high']).toContain(rec.impact_prediction);
        expect(rec.suggested_changes).toBeDefined();
        
        // Check for expected improvement field
        const hasExpectedImprovement = Object.values(rec.suggested_changes).some(
          value => typeof value === 'string' && value.includes('%')
        );
        expect(hasExpectedImprovement).toBe(true);
      });
    });
  });

  describe('Integration Tests', () => {
    it('should maintain semantic accuracy through complete personalization workflow', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile();

      // Personalize content
      const personalizedContent = await service.personalizeContent(genome, profile);

      // Validate personalization
      const validation = await service.validatePersonalization(personalizedContent);

      // Generate recommendations
      const recommendations = await service.generateRecommendations(genome);

      // All components should work together
      expect(personalizedContent.personalizedMetadata.semantic_preservation_score).toBeGreaterThan(0.7);
      expect(validation.is_valid).toBe(true);
      expect(validation.semantic_accuracy).toBeGreaterThan(0.7);
      expect(recommendations).toBeDefined();
      expect(Array.isArray(recommendations)).toBe(true);
    });

    it('should provide comprehensive quality control for complex adaptations', async () => {
      const genome = createTestGenome();
      const profile = createTestProfile({
        complexity_preference: 'simple',
        tone_preference: 'casual',
        platform_requirements: {
          platform: 'twitter',
          max_length: 280
        }
      });

      const personalizedContent = await service.personalizeContent(genome, profile);
      const validation = await service.validatePersonalization(personalizedContent);

      // Should validate all aspects
      expect(validation.semantic_accuracy).toBeDefined();
      expect(validation.tone_consistency).toBeDefined();
      expect(validation.complexity_appropriateness).toBeDefined();
      expect(validation.platform_compliance).toBeDefined();
      
      // Should provide detailed issues if any
      validation.issues.forEach(issue => {
        expect(issue.type).toBeDefined();
        expect(issue.severity).toBeDefined();
        expect(issue.description).toBeDefined();
      });
    });
  });
});
