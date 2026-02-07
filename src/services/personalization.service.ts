/**
 * Personalization Service
 * Implements audience profiling and content adaptation engine
 * 
 * Requirements: 4.1, 4.2, 4.3
 */

import {
  PersonalizationProfile,
  PersonalizedContent,
  AdaptedSemanticUnit,
  PersonalizedMetadata,
  PersonalizationRecommendation,
  PersonalizationValidation,
  ProfileId,
  PersonalizationId
} from '../types/personalization';
import {
  ContentGenome,
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType
} from '../types/content-genome';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

/**
 * PersonalizationService
 * Adapts content based on audience demographics, complexity preferences, and platform requirements
 */
export class PersonalizationService {
  /**
   * Personalizes content based on the provided profile
   * Requirement 4.1: Adapt content based on target audience demographics
   * Requirement 4.2: Adjust content complexity based on audience profile
   * Requirement 4.3: Modify tone and style for platform-specific requirements
   */
  async personalizeContent(
    genome: ContentGenome,
    profile: PersonalizationProfile
  ): Promise<PersonalizedContent> {
    logger.info(`Personalizing content for profile: ${profile.id}`);
    const startTime = Date.now();

    try {
      // Adapt each semantic unit based on the profile
      const adaptedUnits: AdaptedSemanticUnit[] = [];
      
      for (const unit of genome.semanticUnits) {
        const adaptedUnit = await this.adaptSemanticUnit(unit, profile);
        adaptedUnits.push(adaptedUnit);
      }

      // Generate personalized text from adapted units
      let generatedText = this.generateTextFromUnits(adaptedUnits);

      // Enforce platform length constraints on final text (Requirement 4.3)
      if (profile.platform_requirements?.max_length && generatedText.length > profile.platform_requirements.max_length) {
        generatedText = this.truncateContent(generatedText, profile.platform_requirements.max_length);
      }

      // Calculate quality metrics
      const qualityMetrics = this.calculateQualityMetrics(adaptedUnits, profile);

      // Create personalized metadata
      const personalizedMetadata: PersonalizedMetadata = {
        profile_id: profile.id,
        adaptation_score: this.calculateAdaptationScore(adaptedUnits),
        semantic_preservation_score: this.calculateSemanticPreservation(genome.semanticUnits, adaptedUnits),
        readability_improvement: this.calculateReadabilityImprovement(genome.semanticUnits, adaptedUnits, profile),
        engagement_prediction: this.predictEngagement(adaptedUnits, profile),
        accessibility_score: this.calculateAccessibilityScore(adaptedUnits, profile),
        personalized_at: new Date()
      };

      const personalizedContent: PersonalizedContent = {
        id: uuidv4() as PersonalizationId,
        baseGenomeId: genome.id,
        personalizationProfile: profile,
        adaptedUnits,
        personalizedMetadata,
        generated_text: generatedText,
        quality_metrics: qualityMetrics
      };

      const processingTime = Date.now() - startTime;
      logger.info(`Content personalized successfully in ${processingTime}ms`);

      return personalizedContent;
    } catch (error) {
      logger.error('Error personalizing content:', error);
      throw new Error(`Failed to personalize content: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Adapts a single semantic unit based on the personalization profile
   * Implements demographic-based, complexity, and platform-specific adaptations
   */
  private async adaptSemanticUnit(
    unit: SemanticUnit,
    profile: PersonalizationProfile
  ): Promise<AdaptedSemanticUnit> {
    let adaptedContent = unit.content;
    let complexityAdjusted = false;
    let toneModified = false;
    let languageAdapted = false;
    let platformOptimized = false;

    // Apply complexity adjustment (Requirement 4.2)
    if (profile.complexity_preference) {
      adaptedContent = this.adjustComplexity(adaptedContent, profile.complexity_preference, unit);
      complexityAdjusted = true;
    }

    // Apply tone modification (Requirement 4.3)
    if (profile.tone_preference) {
      adaptedContent = this.modifyTone(adaptedContent, profile.tone_preference, unit);
      toneModified = true;
    }

    // Apply demographic-based adaptation (Requirement 4.1)
    if (profile.demographics) {
      adaptedContent = this.adaptForDemographics(adaptedContent, profile.demographics, unit);
      languageAdapted = true;
    }

    // Apply platform-specific optimization (Requirement 4.3)
    if (profile.platform_requirements) {
      adaptedContent = this.optimizeForPlatform(adaptedContent, profile.platform_requirements, unit);
      platformOptimized = true;
    }

    // Calculate adaptation confidence
    const adaptationConfidence = this.calculateAdaptationConfidence(
      unit,
      adaptedContent,
      profile
    );

    const adaptedUnit: AdaptedSemanticUnit = {
      ...unit,
      content: adaptedContent,
      original_unit_id: unit.id,
      adaptations: {
        complexity_adjusted: complexityAdjusted,
        tone_modified: toneModified,
        language_adapted: languageAdapted,
        platform_optimized: platformOptimized
      },
      adaptation_confidence: adaptationConfidence
    };

    return adaptedUnit;
  }

  /**
   * Adjusts content complexity based on audience profile
   * Requirement 4.2: Adjust content complexity based on audience profile
   */
  private adjustComplexity(
    content: string,
    complexityLevel: string,
    unit: SemanticUnit
  ): string {
    const words = content.split(/\s+/);
    
    switch (complexityLevel) {
      case 'simple':
        // Simplify vocabulary and sentence structure
        return this.simplifyContent(content, unit);
      
      case 'moderate':
        // Moderate complexity - balance between simple and advanced
        return this.moderateContent(content, unit);
      
      case 'advanced':
      case 'expert':
        // Keep or enhance technical depth
        return this.enhanceContent(content, unit);
      
      default:
        return content;
    }
  }

  /**
   * Simplifies content for basic comprehension
   */
  private simplifyContent(content: string, unit: SemanticUnit): string {
    // Replace complex words with simpler alternatives
    const simplifications: Record<string, string> = {
      'utilize': 'use',
      'implement': 'use',
      'facilitate': 'help',
      'demonstrate': 'show',
      'subsequently': 'then',
      'approximately': 'about',
      'numerous': 'many',
      'sufficient': 'enough',
      'commence': 'start',
      'terminate': 'end'
    };

    let simplified = content;
    for (const [complex, simple] of Object.entries(simplifications)) {
      const regex = new RegExp(`\\b${complex}\\b`, 'gi');
      simplified = simplified.replace(regex, simple);
    }

    // Break long sentences into shorter ones
    simplified = this.breakLongSentences(simplified);

    return simplified;
  }

  /**
   * Moderates content complexity
   */
  private moderateContent(content: string, unit: SemanticUnit): string {
    // Keep professional language but ensure clarity
    // Add transitional phrases for better flow
    return content;
  }

  /**
   * Enhances content for expert audiences
   */
  private enhanceContent(content: string, unit: SemanticUnit): string {
    // Keep technical terminology and add depth where appropriate
    return content;
  }

  /**
   * Breaks long sentences into shorter, more digestible ones
   */
  private breakLongSentences(content: string): string {
    const sentences = content.split(/\.\s+/);
    const processedSentences: string[] = [];

    for (const sentence of sentences) {
      const words = sentence.split(/\s+/);
      if (words.length > 20) {
        // Find a good breaking point (conjunction, comma)
        const breakPoints = [', and ', ', but ', ', or ', ', so '];
        let broken = false;
        
        for (const breakPoint of breakPoints) {
          if (sentence.includes(breakPoint)) {
            const parts = sentence.split(breakPoint);
            processedSentences.push(parts[0] + '.');
            processedSentences.push(parts.slice(1).join(breakPoint));
            broken = true;
            break;
          }
        }
        
        if (!broken) {
          processedSentences.push(sentence);
        }
      } else {
        processedSentences.push(sentence);
      }
    }

    return processedSentences.join('. ').replace(/\.\s*\./g, '.');
  }

  /**
   * Modifies tone based on profile preferences
   * Requirement 4.3: Modify tone and style for platform-specific requirements
   */
  private modifyTone(
    content: string,
    tonePreference: string,
    unit: SemanticUnit
  ): string {
    switch (tonePreference) {
      case 'formal':
        return this.makeFormal(content);
      
      case 'casual':
        return this.makeCasual(content);
      
      case 'friendly':
        return this.makeFriendly(content);
      
      case 'professional':
        return this.makeProfessional(content);
      
      case 'academic':
        return this.makeAcademic(content);
      
      default:
        return content;
    }
  }

  /**
   * Makes content more formal
   */
  private makeFormal(content: string): string {
    const formalizations: Record<string, string> = {
      "don't": 'do not',
      "can't": 'cannot',
      "won't": 'will not',
      "isn't": 'is not',
      "aren't": 'are not',
      "wasn't": 'was not',
      "weren't": 'were not',
      "hasn't": 'has not',
      "haven't": 'have not',
      "hadn't": 'had not',
      "doesn't": 'does not',
      "didn't": 'did not',
      'get': 'obtain',
      'got': 'obtained',
      'a lot of': 'numerous',
      'lots of': 'numerous'
    };

    let formal = content;
    for (const [informal, formalWord] of Object.entries(formalizations)) {
      const regex = new RegExp(`\\b${informal}\\b`, 'gi');
      formal = formal.replace(regex, formalWord);
    }

    return formal;
  }

  /**
   * Makes content more casual
   */
  private makeCasual(content: string): string {
    const casualizations: Record<string, string> = {
      'do not': "don't",
      'cannot': "can't",
      'will not': "won't",
      'is not': "isn't",
      'are not': "aren't",
      'obtain': 'get',
      'numerous': 'lots of',
      'utilize': 'use'
    };

    let casual = content;
    for (const [formal, casualWord] of Object.entries(casualizations)) {
      const regex = new RegExp(`\\b${formal}\\b`, 'gi');
      casual = casual.replace(regex, casualWord);
    }

    return casual;
  }

  /**
   * Makes content more friendly
   */
  private makeFriendly(content: string): string {
    // Add friendly phrases and soften language
    let friendly = content;
    
    // Add friendly transitions
    if (!friendly.match(/^(Hi|Hello|Hey)/)) {
      // Don't add greeting to every unit, only if appropriate
    }
    
    return friendly;
  }

  /**
   * Makes content more professional
   */
  private makeProfessional(content: string): string {
    // Balance between formal and accessible
    return this.makeFormal(content);
  }

  /**
   * Makes content more academic
   */
  private makeAcademic(content: string): string {
    // Use formal language and add scholarly markers
    let academic = this.makeFormal(content);
    
    // Add hedging language where appropriate
    const hedges = ['may', 'might', 'could', 'appears to', 'suggests that'];
    
    return academic;
  }

  /**
   * Adapts content based on demographic information
   * Requirement 4.1: Adapt content based on target audience demographics
   */
  private adaptForDemographics(
    content: string,
    demographics: any,
    unit: SemanticUnit
  ): string {
    let adapted = content;

    // Adapt based on education level
    if (demographics.education_level) {
      const educationLevels = ['elementary', 'high_school', 'undergraduate', 'graduate', 'professional'];
      const levelIndex = educationLevels.indexOf(demographics.education_level);
      
      if (levelIndex <= 1) {
        // Elementary or high school - simplify
        adapted = this.simplifyContent(adapted, unit);
      } else if (levelIndex >= 3) {
        // Graduate or professional - can use advanced terminology
        adapted = this.enhanceContent(adapted, unit);
      }
    }

    // Adapt based on profession
    if (demographics.profession) {
      // Add profession-specific context or terminology
      adapted = this.addProfessionContext(adapted, demographics.profession);
    }

    // Adapt based on interests
    if (demographics.interests && demographics.interests.length > 0) {
      // Frame content in terms of user interests
      adapted = this.frameByInterests(adapted, demographics.interests);
    }

    return adapted;
  }

  /**
   * Adds profession-specific context
   */
  private addProfessionContext(content: string, profession: string): string {
    // This would ideally use a knowledge base of profession-specific terminology
    // For now, return content as-is
    return content;
  }

  /**
   * Frames content in terms of user interests
   */
  private frameByInterests(content: string, interests: string[]): string {
    // This would ideally add relevant examples or analogies based on interests
    // For now, return content as-is
    return content;
  }

  /**
   * Optimizes content for specific platforms
   * Requirement 4.3: Modify tone and style for platform-specific requirements
   */
  private optimizeForPlatform(
    content: string,
    platformReqs: any,
    unit: SemanticUnit
  ): string {
    let optimized = content;

    // Apply length constraints
    if (platformReqs.max_length && optimized.length > platformReqs.max_length) {
      optimized = this.truncateContent(optimized, platformReqs.max_length);
    }

    // Apply platform-specific style
    switch (platformReqs.platform.toLowerCase()) {
      case 'twitter':
      case 'x':
        optimized = this.optimizeForTwitter(optimized);
        break;
      
      case 'linkedin':
        optimized = this.optimizeForLinkedIn(optimized);
        break;
      
      case 'facebook':
        optimized = this.optimizeForFacebook(optimized);
        break;
      
      case 'instagram':
        optimized = this.optimizeForInstagram(optimized);
        break;
      
      case 'blog':
      case 'medium':
        optimized = this.optimizeForBlog(optimized);
        break;
    }

    return optimized;
  }

  /**
   * Truncates content intelligently
   */
  private truncateContent(content: string, maxLength: number): string {
    if (content.length <= maxLength) {
      return content;
    }

    // For very short constraints, just truncate and add ellipsis if there's room
    if (maxLength <= 20) {
      if (maxLength <= 3) {
        return content.substring(0, maxLength);
      }
      return content.substring(0, maxLength - 3) + '...';
    }

    // Try to truncate at sentence boundary
    const truncated = content.substring(0, maxLength - 3);
    const lastPeriod = truncated.lastIndexOf('.');
    
    if (lastPeriod > maxLength * 0.7) {
      return truncated.substring(0, lastPeriod + 1);
    }
    
    // Otherwise truncate at word boundary
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 0) {
      return truncated.substring(0, lastSpace) + '...';
    }
    
    // If no space found, just truncate
    return truncated + '...';
  }

  /**
   * Optimizes content for Twitter/X
   */
  private optimizeForTwitter(content: string): string {
    // Keep it concise, punchy, and engaging
    // Add hashtags if appropriate
    return this.truncateContent(content, 280);
  }

  /**
   * Optimizes content for LinkedIn
   */
  private optimizeForLinkedIn(content: string): string {
    // Professional tone, can be longer
    return this.makeProfessional(content);
  }

  /**
   * Optimizes content for Facebook
   */
  private optimizeForFacebook(content: string): string {
    // Conversational and engaging
    return this.makeFriendly(content);
  }

  /**
   * Optimizes content for Instagram
   */
  private optimizeForInstagram(content: string): string {
    // Visual-first, concise captions
    return this.truncateContent(content, 2200);
  }

  /**
   * Optimizes content for blog/Medium
   */
  private optimizeForBlog(content: string): string {
    // Longer form, well-structured
    return content;
  }

  /**
   * Calculates adaptation confidence score
   */
  private calculateAdaptationConfidence(
    originalUnit: SemanticUnit,
    adaptedContent: string,
    profile: PersonalizationProfile
  ): number {
    // Base confidence on how much adaptation was needed
    const originalLength = originalUnit.content.length;
    const adaptedLength = adaptedContent.length;
    const lengthRatio = Math.min(adaptedLength, originalLength) / Math.max(adaptedLength, originalLength);
    
    // Higher confidence if less change was needed (content was already appropriate)
    // or if significant appropriate changes were made
    const baseConfidence = 0.7;
    const lengthFactor = lengthRatio * 0.2;
    
    // Handle NaN in unit confidence
    const unitConfidence = isNaN(originalUnit.confidence) ? 0.5 : originalUnit.confidence;
    const unitConfidenceFactor = unitConfidence * 0.1;
    
    const result = baseConfidence + lengthFactor + unitConfidenceFactor;
    
    // Ensure result is not NaN
    return isNaN(result) ? 0.7 : Math.min(result, 1.0);
  }

  /**
   * Generates text from adapted semantic units
   */
  private generateTextFromUnits(units: AdaptedSemanticUnit[]): string {
    // Sort units by position
    const sortedUnits = [...units].sort((a, b) => a.position.start - b.position.start);
    
    // Combine content with appropriate spacing
    return sortedUnits.map(unit => unit.content).join(' ');
  }

  /**
   * Calculates quality metrics for personalized content
   */
  private calculateQualityMetrics(
    units: AdaptedSemanticUnit[],
    profile: PersonalizationProfile
  ): any {
    const avgConfidence = units.reduce((sum, u) => sum + u.adaptation_confidence, 0) / units.length;
    
    return {
      coherence_score: avgConfidence * 0.9,
      fluency_score: avgConfidence * 0.95,
      relevance_score: avgConfidence * 0.85,
      engagement_score: this.predictEngagement(units, profile)
    };
  }

  /**
   * Calculates overall adaptation score
   */
  private calculateAdaptationScore(units: AdaptedSemanticUnit[]): number {
    const totalAdaptations = units.reduce((sum, unit) => {
      const adaptCount = Object.values(unit.adaptations).filter(Boolean).length;
      return sum + adaptCount;
    }, 0);
    
    const maxPossibleAdaptations = units.length * 4; // 4 types of adaptations
    return totalAdaptations / maxPossibleAdaptations;
  }

  /**
   * Calculates semantic preservation score using semantic similarity validation
   * Requirement 4.5: Maintain semantic accuracy during personalization
   */
  private calculateSemanticPreservation(
    originalUnits: SemanticUnit[],
    adaptedUnits: AdaptedSemanticUnit[]
  ): number {
    // High score if meaning is preserved despite adaptations
    if (adaptedUnits.length === 0) {
      return 1.0;
    }
    
    if (originalUnits.length !== adaptedUnits.length) {
      return 0.5; // Structural mismatch
    }

    // Calculate semantic similarity for each unit pair
    let totalSimilarity = 0;
    for (let i = 0; i < originalUnits.length; i++) {
      const similarity = this.calculateSemanticSimilarity(originalUnits[i], adaptedUnits[i]);
      totalSimilarity += similarity;
    }

    const avgSimilarity = totalSimilarity / originalUnits.length;
    
    // Ensure result is not NaN
    return isNaN(avgSimilarity) ? 0.7 : Math.max(0, Math.min(1, avgSimilarity));
  }

  /**
   * Calculates semantic similarity between original and adapted units
   * Uses multiple factors: content similarity, concept preservation, intent preservation, emotion preservation
   * Requirement 4.5: Semantic similarity validation during personalization
   */
  private calculateSemanticSimilarity(
    original: SemanticUnit,
    adapted: AdaptedSemanticUnit
  ): number {
    // Content-based similarity (using simple word overlap)
    const contentSimilarity = this.calculateContentSimilarity(original.content, adapted.content);
    
    // Concept preservation (check if key concepts are maintained)
    const conceptPreservation = this.calculateConceptPreservation(
      original.meaning.concepts,
      adapted.meaning.concepts
    );
    
    // Intent preservation (check if primary intent is maintained)
    const intentPreservation = original.meaning.intent.primary === adapted.meaning.intent.primary ? 1.0 : 0.5;
    
    // Emotion preservation (check if sentiment is maintained)
    const emotionPreservation = this.calculateEmotionPreservation(
      original.meaning.emotion,
      adapted.meaning.emotion
    );
    
    // Weighted combination of all factors
    const similarity = (
      contentSimilarity * 0.3 +
      conceptPreservation * 0.3 +
      intentPreservation * 0.2 +
      emotionPreservation * 0.2
    );
    
    return Math.max(0, Math.min(1, similarity));
  }

  /**
   * Calculates content similarity using word overlap
   */
  private calculateContentSimilarity(original: string, adapted: string): number {
    const originalWords = new Set(original.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    const adaptedWords = new Set(adapted.toLowerCase().split(/\s+/).filter(w => w.length > 3));
    
    if (originalWords.size === 0 && adaptedWords.size === 0) {
      return 1.0;
    }
    
    if (originalWords.size === 0 || adaptedWords.size === 0) {
      return 0.0;
    }
    
    // Calculate Jaccard similarity
    const intersection = new Set([...originalWords].filter(w => adaptedWords.has(w)));
    const union = new Set([...originalWords, ...adaptedWords]);
    
    return intersection.size / union.size;
  }

  /**
   * Calculates concept preservation score
   */
  private calculateConceptPreservation(
    originalConcepts: Array<{ name: string; confidence: number; category: string }>,
    adaptedConcepts: Array<{ name: string; confidence: number; category: string }>
  ): number {
    if (originalConcepts.length === 0 && adaptedConcepts.length === 0) {
      return 1.0;
    }
    
    if (originalConcepts.length === 0 || adaptedConcepts.length === 0) {
      return 0.5;
    }
    
    // Check how many original concepts are preserved
    const originalConceptNames = new Set(originalConcepts.map(c => c.name.toLowerCase()));
    const adaptedConceptNames = new Set(adaptedConcepts.map(c => c.name.toLowerCase()));
    
    const preservedConcepts = [...originalConceptNames].filter(c => adaptedConceptNames.has(c));
    
    return preservedConcepts.length / originalConceptNames.size;
  }

  /**
   * Calculates emotion preservation score
   */
  private calculateEmotionPreservation(
    original: { sentiment: EmotionType; intensity: number; tone: string; urgency: string },
    adapted: { sentiment: EmotionType; intensity: number; tone: string; urgency: string }
  ): number {
    let score = 0;
    
    // Sentiment preservation (most important)
    if (original.sentiment === adapted.sentiment) {
      score += 0.5;
    } else {
      // Partial credit if both are positive/negative/neutral
      score += 0.2;
    }
    
    // Intensity preservation
    const intensityDiff = Math.abs(original.intensity - adapted.intensity);
    score += (1 - intensityDiff) * 0.3;
    
    // Urgency preservation
    if (original.urgency === adapted.urgency) {
      score += 0.2;
    }
    
    return Math.max(0, Math.min(1, score));
  }

  /**
   * Calculates readability improvement
   */
  private calculateReadabilityImprovement(
    originalUnits: SemanticUnit[],
    adaptedUnits: AdaptedSemanticUnit[],
    profile: PersonalizationProfile
  ): number {
    // Positive score if complexity was appropriately adjusted
    const complexityAdjusted = adaptedUnits.filter(u => u.adaptations.complexity_adjusted).length;
    return complexityAdjusted / adaptedUnits.length;
  }

  /**
   * Predicts engagement based on adaptations
   */
  private predictEngagement(
    units: AdaptedSemanticUnit[],
    profile: PersonalizationProfile
  ): number {
    // Higher engagement predicted when content is well-adapted
    const adaptationScore = this.calculateAdaptationScore(units);
    const toneMatch = units.filter(u => u.adaptations.tone_modified).length / units.length;
    const platformOptimized = units.filter(u => u.adaptations.platform_optimized).length / units.length;
    
    return (adaptationScore * 0.4 + toneMatch * 0.3 + platformOptimized * 0.3);
  }

  /**
   * Calculates accessibility score
   */
  private calculateAccessibilityScore(
    units: AdaptedSemanticUnit[],
    profile: PersonalizationProfile
  ): number {
    // Higher score for simpler, clearer content
    const complexityAdjusted = units.filter(u => u.adaptations.complexity_adjusted).length;
    return Math.min(0.7 + (complexityAdjusted / units.length) * 0.3, 1.0);
  }

  /**
   * Generates personalization recommendations with enhanced analysis
   * Requirement 4.5: Create personalization recommendation engine
   */
  async generateRecommendations(
    genome: ContentGenome
  ): Promise<PersonalizationRecommendation[]> {
    const recommendations: PersonalizationRecommendation[] = [];

    // Analyze content complexity
    const avgComplexity = genome.metadata.complexity_score;
    if (avgComplexity > 0.7) {
      recommendations.push({
        type: 'complexity_reduction',
        description: 'Content complexity is high. Consider simplifying for broader audience reach.',
        confidence: 0.8,
        impact_prediction: 'high',
        suggested_changes: {
          target_complexity: 'moderate',
          simplification_areas: ['vocabulary', 'sentence_structure'],
          expected_improvement: 'Increase accessibility by 30-40%'
        }
      });
    } else if (avgComplexity < 0.3) {
      recommendations.push({
        type: 'complexity_reduction',
        description: 'Content complexity is very low. Consider adding depth for professional audiences.',
        confidence: 0.7,
        impact_prediction: 'medium',
        suggested_changes: {
          target_complexity: 'moderate',
          enhancement_areas: ['technical_depth', 'detailed_explanations'],
          expected_improvement: 'Increase engagement with expert audiences by 20-30%'
        }
      });
    }

    // Analyze tone consistency
    const tones = genome.semanticUnits.map(u => u.meaning.emotion.tone);
    const uniqueTones = new Set(tones);
    if (uniqueTones.size > 3) {
      recommendations.push({
        type: 'tone_adjustment',
        description: 'Tone varies significantly across content. Consider standardizing for consistency.',
        confidence: 0.7,
        impact_prediction: 'medium',
        suggested_changes: {
          recommended_tone: 'professional',
          inconsistent_sections: Array.from(uniqueTones),
          expected_improvement: 'Improve content coherence by 25%'
        }
      });
    }

    // Analyze sentiment distribution
    const sentiments = genome.semanticUnits.map(u => u.meaning.emotion.sentiment);
    const positiveSentiments = sentiments.filter(s => s === EmotionType.POSITIVE).length;
    const negativeSentiments = sentiments.filter(s => s === EmotionType.NEGATIVE).length;
    const sentimentRatio = positiveSentiments / (positiveSentiments + negativeSentiments || 1);

    if (sentimentRatio < 0.3) {
      recommendations.push({
        type: 'tone_adjustment',
        description: 'Content has predominantly negative sentiment. Consider balancing with positive elements.',
        confidence: 0.75,
        impact_prediction: 'high',
        suggested_changes: {
          sentiment_balance: 'Add constructive or solution-oriented framing',
          target_ratio: '40-60% positive sentiment',
          expected_improvement: 'Increase audience engagement by 35%'
        }
      });
    }

    // Analyze intent distribution
    const intents = genome.semanticUnits.map(u => u.meaning.intent.primary);
    const uniqueIntents = new Set(intents);
    
    if (uniqueIntents.size === 1 && intents.length > 5) {
      const primaryIntent = intents[0];
      recommendations.push({
        type: 'format_optimization',
        description: `Content is uniformly ${primaryIntent}. Consider varying intent for better engagement.`,
        confidence: 0.65,
        impact_prediction: 'medium',
        suggested_changes: {
          intent_variety: 'Mix informative content with persuasive or entertaining elements',
          suggested_intents: ['inform', 'persuade', 'entertain'],
          expected_improvement: 'Increase reader retention by 20%'
        }
      });
    }

    // Analyze content length and structure
    const wordCount = genome.metadata.word_count;
    if (wordCount > 2000) {
      recommendations.push({
        type: 'format_optimization',
        description: 'Content is lengthy. Consider creating summary versions for different platforms.',
        confidence: 0.8,
        impact_prediction: 'high',
        suggested_changes: {
          format_variants: ['full_article', 'summary', 'social_media_snippets'],
          platform_optimization: {
            twitter: 'Create 3-5 tweet thread',
            linkedin: 'Create 300-word summary',
            blog: 'Keep full version'
          },
          expected_improvement: 'Increase multi-platform reach by 50%'
        }
      });
    }

    // Analyze concept density
    const totalConcepts = genome.semanticUnits.reduce((sum, u) => sum + u.meaning.concepts.length, 0);
    const conceptDensity = totalConcepts / genome.semanticUnits.length;
    
    if (conceptDensity > 5) {
      recommendations.push({
        type: 'complexity_reduction',
        description: 'High concept density detected. Consider breaking down complex ideas.',
        confidence: 0.75,
        impact_prediction: 'medium',
        suggested_changes: {
          strategy: 'Break complex sections into smaller, focused units',
          target_density: '2-3 concepts per unit',
          expected_improvement: 'Improve comprehension by 30%'
        }
      });
    }

    // Analyze cultural adaptation opportunities
    const contexts = genome.semanticUnits.map(u => u.meaning.context.domain);
    const uniqueContexts = new Set(contexts);
    
    if (uniqueContexts.size > 1) {
      recommendations.push({
        type: 'cultural_adaptation',
        description: 'Content spans multiple domains. Consider domain-specific adaptations.',
        confidence: 0.7,
        impact_prediction: 'medium',
        suggested_changes: {
          domains: Array.from(uniqueContexts),
          adaptation_strategy: 'Create domain-specific versions with relevant examples',
          expected_improvement: 'Increase relevance for specialized audiences by 40%'
        }
      });
    }

    // Analyze platform optimization opportunities
    if (wordCount > 100 && wordCount < 500) {
      recommendations.push({
        type: 'format_optimization',
        description: 'Content length is ideal for social media. Consider platform-specific optimizations.',
        confidence: 0.85,
        impact_prediction: 'high',
        suggested_changes: {
          platforms: ['twitter', 'linkedin', 'facebook'],
          optimization_strategies: {
            twitter: 'Add hashtags and mentions',
            linkedin: 'Add professional framing',
            facebook: 'Add engaging questions'
          },
          expected_improvement: 'Increase social media engagement by 60%'
        }
      });
    }

    // Analyze accessibility opportunities
    const formalityLevels = genome.semanticUnits.map(u => u.meaning.context.formality);
    const highFormality = formalityLevels.filter(f => f === 'formal').length;
    const formalityRatio = highFormality / formalityLevels.length;

    if (formalityRatio > 0.8) {
      recommendations.push({
        type: 'complexity_reduction',
        description: 'Content is highly formal. Consider creating accessible versions for general audiences.',
        confidence: 0.75,
        impact_prediction: 'high',
        suggested_changes: {
          accessibility_strategy: 'Create simplified version with casual tone',
          target_audiences: ['general_public', 'students', 'non_experts'],
          expected_improvement: 'Expand audience reach by 70%'
        }
      });
    }

    return recommendations;
  }

  /**
   * Validates personalized content with enhanced quality control
   * Requirement 4.5: Maintain semantic accuracy during personalization
   */
  async validatePersonalization(
    content: PersonalizedContent
  ): Promise<PersonalizationValidation> {
    const issues: Array<{
      type: string;
      severity: 'low' | 'medium' | 'high';
      description: string;
      suggested_fix?: string;
    }> = [];

    // Enhanced semantic accuracy check with quality control
    const semanticAccuracy = content.personalizedMetadata.semantic_preservation_score;
    if (semanticAccuracy < 0.7) {
      issues.push({
        type: 'semantic_drift',
        severity: 'high',
        description: `Semantic meaning has drifted significantly from original content (score: ${semanticAccuracy.toFixed(2)})`,
        suggested_fix: 'Reduce adaptation intensity or review adapted units for meaning preservation'
      });
    } else if (semanticAccuracy < 0.8) {
      issues.push({
        type: 'semantic_drift',
        severity: 'medium',
        description: `Semantic accuracy is below optimal threshold (score: ${semanticAccuracy.toFixed(2)})`,
        suggested_fix: 'Consider reviewing key concepts and intent preservation'
      });
    }

    // Enhanced tone consistency check
    const tones = content.adaptedUnits.map(u => u.meaning.emotion.tone);
    const uniqueTones = new Set(tones);
    const toneConsistency = 1 - (uniqueTones.size / tones.length);
    
    if (toneConsistency < 0.6) {
      issues.push({
        type: 'tone_inconsistency',
        severity: 'medium',
        description: `Tone varies significantly across adapted content (consistency: ${toneConsistency.toFixed(2)})`,
        suggested_fix: 'Apply consistent tone modifications across all semantic units'
      });
    }

    // Quality control: Check adaptation confidence
    const lowConfidenceUnits = content.adaptedUnits.filter(u => u.adaptation_confidence < 0.6);
    if (lowConfidenceUnits.length > content.adaptedUnits.length * 0.3) {
      issues.push({
        type: 'low_adaptation_confidence',
        severity: 'medium',
        description: `${lowConfidenceUnits.length} units have low adaptation confidence`,
        suggested_fix: 'Review and improve adaptation strategies for low-confidence units'
      });
    }

    // Quality control: Check concept preservation
    const conceptPreservationIssues = this.checkConceptPreservation(content);
    if (conceptPreservationIssues) {
      issues.push(conceptPreservationIssues);
    }

    // Quality control: Check intent preservation
    const intentPreservationIssues = this.checkIntentPreservation(content);
    if (intentPreservationIssues) {
      issues.push(intentPreservationIssues);
    }

    // Check complexity appropriateness
    const complexityScore = this.assessComplexityAppropriateness(content);
    if (complexityScore < 0.6) {
      issues.push({
        type: 'complexity_mismatch',
        severity: 'low',
        description: 'Content complexity may not match target audience profile',
        suggested_fix: 'Review complexity adjustments for better audience alignment'
      });
    }
    
    // Check platform compliance
    const platformCompliance = this.checkPlatformCompliance(content);
    if (!platformCompliance) {
      issues.push({
        type: 'platform_violation',
        severity: 'high',
        description: 'Content does not meet platform requirements',
        suggested_fix: 'Review platform constraints and re-adapt content to meet requirements'
      });
    }

    // Quality control: Check readability
    const readabilityIssues = this.checkReadability(content);
    if (readabilityIssues) {
      issues.push(readabilityIssues);
    }

    const validation: PersonalizationValidation = {
      is_valid: issues.filter(i => i.severity === 'high').length === 0,
      semantic_accuracy: semanticAccuracy,
      tone_consistency: toneConsistency,
      complexity_appropriateness: complexityScore,
      platform_compliance: platformCompliance,
      issues,
      validated_at: new Date()
    };

    return validation;
  }

  /**
   * Quality control: Check concept preservation across adapted units
   */
  private checkConceptPreservation(content: PersonalizedContent): {
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    suggested_fix?: string;
  } | null {
    // Check if key concepts are preserved
    let totalConceptLoss = 0;
    let unitsChecked = 0;

    for (const adaptedUnit of content.adaptedUnits) {
      // We can't directly compare without original units, but we can check if concepts exist
      if (adaptedUnit.meaning.concepts.length === 0) {
        totalConceptLoss++;
      }
      unitsChecked++;
    }

    const conceptLossRatio = totalConceptLoss / unitsChecked;
    
    if (conceptLossRatio > 0.5) {
      return {
        type: 'concept_loss',
        severity: 'high',
        description: `Significant concept loss detected in ${Math.round(conceptLossRatio * 100)}% of units`,
        suggested_fix: 'Ensure key concepts are preserved during adaptation'
      };
    } else if (conceptLossRatio > 0.3) {
      return {
        type: 'concept_loss',
        severity: 'medium',
        description: `Moderate concept loss detected in ${Math.round(conceptLossRatio * 100)}% of units`,
        suggested_fix: 'Review concept preservation in adapted units'
      };
    }

    return null;
  }

  /**
   * Quality control: Check intent preservation across adapted units
   */
  private checkIntentPreservation(content: PersonalizedContent): {
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    suggested_fix?: string;
  } | null {
    // Check if intents are consistent and appropriate
    const intents = content.adaptedUnits.map(u => u.meaning.intent.primary);
    const uniqueIntents = new Set(intents);

    // If there are too many different intents, it might indicate inconsistency
    if (uniqueIntents.size > intents.length * 0.7) {
      return {
        type: 'intent_inconsistency',
        severity: 'low',
        description: 'Intent varies significantly across adapted units',
        suggested_fix: 'Ensure consistent intent throughout personalized content'
      };
    }

    return null;
  }

  /**
   * Quality control: Check readability of adapted content
   */
  private checkReadability(content: PersonalizedContent): {
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    suggested_fix?: string;
  } | null {
    if (!content.generated_text) {
      return null;
    }

    const text = content.generated_text;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    if (sentences.length === 0) {
      return null;
    }

    // Calculate average sentence length
    const avgSentenceLength = text.split(/\s+/).length / sentences.length;
    
    // Check if sentences are too long for the target complexity
    const targetComplexity = content.personalizationProfile.complexity_preference;
    
    if (targetComplexity === 'simple' && avgSentenceLength > 20) {
      return {
        type: 'readability_issue',
        severity: 'medium',
        description: `Average sentence length (${Math.round(avgSentenceLength)} words) is too high for simple complexity`,
        suggested_fix: 'Break long sentences into shorter, more digestible ones'
      };
    } else if (targetComplexity === 'moderate' && avgSentenceLength > 30) {
      return {
        type: 'readability_issue',
        severity: 'low',
        description: `Average sentence length (${Math.round(avgSentenceLength)} words) may be challenging for moderate complexity`,
        suggested_fix: 'Consider simplifying some longer sentences'
      };
    }

    return null;
  }

  /**
   * Assesses if complexity matches profile
   */
  private assessComplexityAppropriateness(content: PersonalizedContent): number {
    const profile = content.personalizationProfile;
    const complexityAdjusted = content.adaptedUnits.filter(u => u.adaptations.complexity_adjusted).length;
    const adjustmentRatio = complexityAdjusted / content.adaptedUnits.length;
    
    // Higher score if complexity was adjusted when needed
    return adjustmentRatio > 0.5 ? 0.9 : 0.7;
  }

  /**
   * Checks platform compliance
   */
  private checkPlatformCompliance(content: PersonalizedContent): boolean {
    const platformReqs = content.personalizationProfile.platform_requirements;
    
    if (!platformReqs) {
      return true;
    }

    // Check length constraints
    if (platformReqs.max_length && content.generated_text) {
      if (content.generated_text.length > platformReqs.max_length) {
        return false;
      }
    }

    return true;
  }
}

export default new PersonalizationService();
