/**
 * Content Preview Service
 * Implements preview generation for all supported formats with semantic accuracy metrics
 * and personalization effectiveness scoring
 * 
 * Requirements: 8.1, 8.2, 8.3
 */

import { v4 as uuidv4 } from 'uuid';
import {
  PreviewData,
  SemanticMetrics,
  PersonalizationScores,
  ComparisonResult
} from '../types/api-contracts';
import { ContentFormat } from '../types/content-processing';
import { ContentGenome, SemanticUnit } from '../types/content-genome';
import { PersonalizedContent } from '../types/personalization';
import { AccessibleContent } from '../types/accessibility';
import { logger } from '../utils/logger';

/**
 * PreviewService
 * Provides preview functionality for all output formats with quality metrics
 */
export class PreviewService {
  /**
   * Generate content preview for a specific format
   * Requirement 8.1: Provide preview functionality for all output formats
   */
  async getContentPreview(
    contentId: string,
    format: ContentFormat,
    content: string | Buffer,
    metadata?: Record<string, any>
  ): Promise<PreviewData> {
    logger.info(`Generating preview for content ${contentId} in format ${format}`);
    const startTime = Date.now();

    try {
      // Determine content length
      const fullLength = typeof content === 'string' ? content.length : content.length;
      
      // Generate preview based on format
      const previewContent = this.generateFormatSpecificPreview(content, format);
      const previewLength = typeof previewContent === 'string' 
        ? previewContent.length 
        : previewContent.length;

      // Calculate quality indicators
      const qualityIndicators = this.calculateQualityIndicators(content, format, metadata);

      const preview: PreviewData = {
        content_id: contentId,
        format,
        preview_content: typeof previewContent === 'string' 
          ? previewContent 
          : previewContent.toString('base64'),
        full_length: fullLength,
        preview_length: previewLength,
        metadata: metadata || {},
        quality_indicators: qualityIndicators
      };

      const processingTime = Date.now() - startTime;
      logger.info(`Preview generated in ${processingTime}ms`);

      return preview;
    } catch (error) {
      logger.error(`Failed to generate preview for content ${contentId}:`, error);
      throw new Error(
        `Preview generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get semantic accuracy metrics for content
   * Requirement 8.2: Display semantic accuracy metrics
   */
  async getSemanticMetrics(
    contentId: string,
    genome: ContentGenome
  ): Promise<SemanticMetrics> {
    logger.info(`Calculating semantic metrics for content ${contentId}`);

    try {
      // Count semantic units and relationships
      const semanticUnitsCount = genome.semanticUnits.length;
      const relationshipsCount = genome.relationships.length;

      // Calculate complexity score
      const complexityScore = this.calculateComplexityScore(genome);

      // Calculate coherence score (how well units connect)
      const coherenceScore = this.calculateCoherenceScore(genome);

      // Calculate completeness score (coverage of content)
      const completenessScore = this.calculateCompletenessScore(genome);

      // Calculate overall processing confidence
      const processingConfidence = this.calculateProcessingConfidence(genome);

      const metrics: SemanticMetrics = {
        content_id: contentId,
        genome_id: genome.id,
        semantic_units_count: semanticUnitsCount,
        relationships_count: relationshipsCount,
        complexity_score: complexityScore,
        coherence_score: coherenceScore,
        completeness_score: completenessScore,
        processing_confidence: processingConfidence,
        last_updated: new Date()
      };

      logger.info(
        `Semantic metrics calculated: complexity=${complexityScore.toFixed(2)}, ` +
        `coherence=${coherenceScore.toFixed(2)}, completeness=${completenessScore.toFixed(2)}`
      );

      return metrics;
    } catch (error) {
      logger.error(`Failed to calculate semantic metrics for ${contentId}:`, error);
      throw new Error(
        `Semantic metrics calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get personalization effectiveness scores
   * Requirement 8.3: Show personalization effectiveness scores
   */
  async getPersonalizationScores(
    contentId: string,
    personalizedContent: PersonalizedContent,
    originalGenome: ContentGenome
  ): Promise<PersonalizationScores> {
    logger.info(`Calculating personalization scores for content ${contentId}`);

    try {
      // Calculate adaptation effectiveness
      const adaptationEffectiveness = this.calculateAdaptationEffectiveness(personalizedContent);

      // Calculate semantic preservation
      const semanticPreservation = this.calculateSemanticPreservation(
        originalGenome,
        personalizedContent
      );

      // Calculate audience alignment
      const audienceAlignment = this.calculateAudienceAlignment(personalizedContent);

      // Calculate platform optimization
      const platformOptimization = this.calculatePlatformOptimization(personalizedContent);

      // Calculate overall quality score
      const overallQuality = (
        adaptationEffectiveness * 0.3 +
        semanticPreservation * 0.3 +
        audienceAlignment * 0.2 +
        platformOptimization * 0.2
      );

      // Generate improvement suggestions
      const improvementSuggestions = this.generateImprovementSuggestions(
        personalizedContent,
        {
          adaptationEffectiveness,
          semanticPreservation,
          audienceAlignment,
          platformOptimization
        }
      );

      const scores: PersonalizationScores = {
        personalization_id: personalizedContent.id,
        adaptation_effectiveness: adaptationEffectiveness,
        semantic_preservation: semanticPreservation,
        audience_alignment: audienceAlignment,
        platform_optimization: platformOptimization,
        overall_quality: overallQuality,
        improvement_suggestions: improvementSuggestions
      };

      logger.info(
        `Personalization scores calculated: overall=${overallQuality.toFixed(2)}, ` +
        `adaptation=${adaptationEffectiveness.toFixed(2)}, ` +
        `preservation=${semanticPreservation.toFixed(2)}`
      );

      return scores;
    } catch (error) {
      logger.error(`Failed to calculate personalization scores for ${contentId}:`, error);
      throw new Error(
        `Personalization scores calculation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Compare multiple content versions
   */
  async compareVersions(
    contentIds: string[],
    contents: Array<{
      id: string;
      genome?: ContentGenome;
      personalized?: PersonalizedContent;
      accessible?: AccessibleContent;
    }>
  ): Promise<ComparisonResult> {
    logger.info(`Comparing ${contentIds.length} content versions`);

    try {
      const comparisonMetrics: Array<{
        metric_name: string;
        values: Record<string, number>;
        best_performer: string;
      }> = [];

      // Compare complexity scores
      const complexityValues: Record<string, number> = {};
      for (const content of contents) {
        if (content.genome) {
          complexityValues[content.id] = this.calculateComplexityScore(content.genome);
        }
      }
      if (Object.keys(complexityValues).length > 0) {
        const bestComplexity = Object.entries(complexityValues).reduce((a, b) => 
          a[1] > b[1] ? a : b
        );
        comparisonMetrics.push({
          metric_name: 'Complexity Score',
          values: complexityValues,
          best_performer: bestComplexity[0]
        });
      }

      // Compare coherence scores
      const coherenceValues: Record<string, number> = {};
      for (const content of contents) {
        if (content.genome) {
          coherenceValues[content.id] = this.calculateCoherenceScore(content.genome);
        }
      }
      if (Object.keys(coherenceValues).length > 0) {
        const bestCoherence = Object.entries(coherenceValues).reduce((a, b) => 
          a[1] > b[1] ? a : b
        );
        comparisonMetrics.push({
          metric_name: 'Coherence Score',
          values: coherenceValues,
          best_performer: bestCoherence[0]
        });
      }

      // Compare personalization quality
      const personalizationValues: Record<string, number> = {};
      for (const content of contents) {
        if (content.personalized) {
          personalizationValues[content.id] = content.personalized.quality_metrics.engagement_score;
        }
      }
      if (Object.keys(personalizationValues).length > 0) {
        const bestPersonalization = Object.entries(personalizationValues).reduce((a, b) => 
          a[1] > b[1] ? a : b
        );
        comparisonMetrics.push({
          metric_name: 'Engagement Score',
          values: personalizationValues,
          best_performer: bestPersonalization[0]
        });
      }

      // Compare accessibility scores
      const accessibilityValues: Record<string, number> = {};
      for (const content of contents) {
        if (content.accessible) {
          accessibilityValues[content.id] = content.accessible.complianceReport.overall_score;
        }
      }
      if (Object.keys(accessibilityValues).length > 0) {
        const bestAccessibility = Object.entries(accessibilityValues).reduce((a, b) => 
          a[1] > b[1] ? a : b
        );
        comparisonMetrics.push({
          metric_name: 'Accessibility Score',
          values: accessibilityValues,
          best_performer: bestAccessibility[0]
        });
      }

      // Generate recommendations for each content
      const recommendations = contents.map(content => ({
        content_id: content.id,
        suggested_improvements: this.generateComparisonRecommendations(content, comparisonMetrics),
        priority: this.determinePriority(content, comparisonMetrics) as 'low' | 'medium' | 'high'
      }));

      const result: ComparisonResult = {
        comparison_id: uuidv4(),
        content_ids: contentIds,
        comparison_metrics: comparisonMetrics,
        recommendations
      };

      logger.info(`Comparison completed for ${contentIds.length} versions`);
      return result;
    } catch (error) {
      logger.error('Failed to compare content versions:', error);
      throw new Error(
        `Content comparison failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  // ============ Private Helper Methods ============

  /**
   * Generate format-specific preview
   */
  private generateFormatSpecificPreview(
    content: string | Buffer,
    format: ContentFormat
  ): string | Buffer {
    const PREVIEW_LENGTH = 500; // characters for text, bytes for binary

    switch (format) {
      case ContentFormat.TEXT:
        if (typeof content === 'string') {
          return this.generateTextPreview(content, PREVIEW_LENGTH);
        }
        return content.toString('utf-8').substring(0, PREVIEW_LENGTH);

      case ContentFormat.AUDIO:
        // For audio, return metadata or first few seconds info
        return typeof content === 'string' 
          ? content.substring(0, PREVIEW_LENGTH)
          : content.slice(0, PREVIEW_LENGTH);

      case ContentFormat.VIDEO:
        // For video, return metadata or thumbnail info
        return typeof content === 'string'
          ? content.substring(0, PREVIEW_LENGTH)
          : content.slice(0, PREVIEW_LENGTH);

      case ContentFormat.IMAGE:
        // For images, return thumbnail or metadata
        return typeof content === 'string'
          ? content.substring(0, PREVIEW_LENGTH)
          : content.slice(0, PREVIEW_LENGTH);

      case ContentFormat.INTERACTIVE:
        // For interactive content, return description
        return typeof content === 'string'
          ? content.substring(0, PREVIEW_LENGTH)
          : content.toString('utf-8').substring(0, PREVIEW_LENGTH);

      default:
        return typeof content === 'string'
          ? content.substring(0, PREVIEW_LENGTH)
          : content.slice(0, PREVIEW_LENGTH);
    }
  }

  /**
   * Generate text preview with smart truncation
   */
  private generateTextPreview(text: string, maxLength: number): string {
    if (text.length <= maxLength) {
      return text;
    }

    // Try to truncate at sentence boundary
    const truncated = text.substring(0, maxLength);
    const lastPeriod = truncated.lastIndexOf('.');
    const lastQuestion = truncated.lastIndexOf('?');
    const lastExclamation = truncated.lastIndexOf('!');
    
    const lastSentenceEnd = Math.max(lastPeriod, lastQuestion, lastExclamation);
    
    if (lastSentenceEnd > maxLength * 0.7) {
      return truncated.substring(0, lastSentenceEnd + 1);
    }
    
    // Otherwise truncate at word boundary
    const lastSpace = truncated.lastIndexOf(' ');
    if (lastSpace > 0) {
      return truncated.substring(0, lastSpace) + '...';
    }
    
    return truncated + '...';
  }

  /**
   * Calculate quality indicators for preview
   */
  private calculateQualityIndicators(
    content: string | Buffer,
    format: ContentFormat,
    metadata?: Record<string, any>
  ): {
    readability_score: number;
    engagement_prediction: number;
    accessibility_score: number;
  } {
    let readabilityScore = 0.75; // Default
    let engagementPrediction = 0.70; // Default
    let accessibilityScore = 0.80; // Default

    if (typeof content === 'string') {
      // Calculate readability based on text characteristics
      readabilityScore = this.calculateReadability(content);
      
      // Predict engagement based on content features
      engagementPrediction = this.predictEngagement(content);
    }

    // Use metadata if available
    if (metadata) {
      if (metadata.readability_score !== undefined) {
        readabilityScore = metadata.readability_score;
      }
      if (metadata.engagement_score !== undefined) {
        engagementPrediction = metadata.engagement_score;
      }
      if (metadata.accessibility_score !== undefined) {
        accessibilityScore = metadata.accessibility_score;
      }
    }

    return {
      readability_score: readabilityScore,
      engagement_prediction: engagementPrediction,
      accessibility_score: accessibilityScore
    };
  }

  /**
   * Calculate readability score
   */
  private calculateReadability(text: string): number {
    const words = text.split(/\s+/).filter(w => w.length > 0);
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    if (sentences.length === 0 || words.length === 0) {
      return 0.5;
    }

    // Average words per sentence
    const avgWordsPerSentence = words.length / sentences.length;
    
    // Average word length
    const avgWordLength = words.reduce((sum, w) => sum + w.length, 0) / words.length;
    
    // Simple readability score (inverse of complexity)
    // Lower values = more readable
    const complexityFactor = (avgWordsPerSentence / 20) + (avgWordLength / 10);
    const readability = Math.max(0, Math.min(1, 1 - (complexityFactor / 2)));
    
    return readability;
  }

  /**
   * Predict engagement score
   */
  private predictEngagement(text: string): number {
    const words = text.split(/\s+/).filter(w => w.length > 0);
    
    // Factors that increase engagement
    let engagementScore = 0.5; // Base score
    
    // Presence of questions increases engagement
    const questionMarks = (text.match(/\?/g) || []).length;
    engagementScore += Math.min(0.1, questionMarks * 0.02);
    
    // Moderate length is better for engagement
    if (words.length >= 100 && words.length <= 500) {
      engagementScore += 0.1;
    }
    
    // Presence of numbers/data increases engagement
    const numbers = (text.match(/\d+/g) || []).length;
    engagementScore += Math.min(0.1, numbers * 0.01);
    
    // Varied sentence length increases engagement
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length > 1) {
      const sentenceLengths = sentences.map(s => s.split(/\s+/).length);
      const variance = this.calculateVariance(sentenceLengths);
      engagementScore += Math.min(0.2, variance / 100);
    }
    
    return Math.max(0, Math.min(1, engagementScore));
  }

  /**
   * Calculate variance of an array
   */
  private calculateVariance(values: number[]): number {
    if (values.length === 0) return 0;
    
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    const squaredDiffs = values.map(v => Math.pow(v - mean, 2));
    return squaredDiffs.reduce((sum, v) => sum + v, 0) / values.length;
  }

  /**
   * Calculate complexity score from genome
   */
  private calculateComplexityScore(genome: ContentGenome): number {
    // Use existing metadata if available
    if (genome.metadata.complexity_score !== undefined) {
      return genome.metadata.complexity_score;
    }

    // Calculate based on semantic units
    const avgUnitComplexity = genome.semanticUnits.reduce((sum, unit) => {
      const wordCount = unit.content.split(/\s+/).length;
      const conceptCount = unit.meaning.concepts.length;
      return sum + (wordCount / 20) + (conceptCount / 10);
    }, 0) / genome.semanticUnits.length;

    return Math.max(0, Math.min(1, avgUnitComplexity / 2));
  }

  /**
   * Calculate coherence score from genome
   */
  private calculateCoherenceScore(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    // Coherence based on relationship density
    const relationshipDensity = genome.relationships.length / genome.semanticUnits.length;
    
    // Coherence based on confidence scores
    const avgConfidence = genome.semanticUnits.reduce((sum, unit) => {
      return sum + (isNaN(unit.confidence) ? 0.5 : unit.confidence);
    }, 0) / genome.semanticUnits.length;

    // Combined coherence score
    const coherence = (relationshipDensity / 5) * 0.4 + avgConfidence * 0.6;
    
    return Math.max(0, Math.min(1, coherence));
  }

  /**
   * Calculate completeness score from genome
   */
  private calculateCompletenessScore(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    // Check if all semantic components are present
    let completeness = 0;

    // Check for meaning units
    const hasMeaningUnits = genome.semanticUnits.some(u => u.meaning.concepts.length > 0);
    if (hasMeaningUnits) completeness += 0.25;

    // Check for intent patterns
    const hasIntents = genome.semanticUnits.some(u => u.meaning.intent.primary);
    if (hasIntents) completeness += 0.25;

    // Check for emotional context
    const hasEmotions = genome.semanticUnits.some(u => u.meaning.emotion.sentiment);
    if (hasEmotions) completeness += 0.25;

    // Check for relationships
    if (genome.relationships.length > 0) completeness += 0.25;

    return completeness;
  }

  /**
   * Calculate processing confidence from genome
   */
  private calculateProcessingConfidence(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    // Average confidence across all units
    const avgConfidence = genome.semanticUnits.reduce((sum, unit) => {
      return sum + (isNaN(unit.confidence) ? 0.5 : unit.confidence);
    }, 0) / genome.semanticUnits.length;

    return avgConfidence;
  }

  /**
   * Calculate adaptation effectiveness
   */
  private calculateAdaptationEffectiveness(personalizedContent: PersonalizedContent): number {
    const adaptedUnits = personalizedContent.adaptedUnits;
    
    if (adaptedUnits.length === 0) {
      return 0;
    }

    // Count how many units were adapted
    const adaptedCount = adaptedUnits.filter(unit => 
      Object.values(unit.adaptations).some(adapted => adapted)
    ).length;

    // Average adaptation confidence
    const avgConfidence = adaptedUnits.reduce((sum, unit) => 
      sum + unit.adaptation_confidence, 0
    ) / adaptedUnits.length;

    // Effectiveness is combination of adaptation coverage and confidence
    const coverage = adaptedCount / adaptedUnits.length;
    return (coverage * 0.4 + avgConfidence * 0.6);
  }

  /**
   * Calculate semantic preservation
   */
  private calculateSemanticPreservation(
    originalGenome: ContentGenome,
    personalizedContent: PersonalizedContent
  ): number {
    // Use the metadata score if available
    if (personalizedContent.personalizedMetadata.semantic_preservation_score !== undefined) {
      return personalizedContent.personalizedMetadata.semantic_preservation_score;
    }

    // Calculate based on concept preservation
    const originalConcepts = new Set(
      originalGenome.semanticUnits.flatMap(u => u.meaning.concepts.map(c => c.name))
    );
    
    const adaptedConcepts = new Set(
      personalizedContent.adaptedUnits.flatMap(u => u.meaning.concepts.map(c => c.name))
    );

    if (originalConcepts.size === 0) {
      return 1.0;
    }

    const preservedConcepts = [...originalConcepts].filter(c => adaptedConcepts.has(c));
    return preservedConcepts.length / originalConcepts.size;
  }

  /**
   * Calculate audience alignment
   */
  private calculateAudienceAlignment(personalizedContent: PersonalizedContent): number {
    const profile = personalizedContent.personalizationProfile;
    const adaptedUnits = personalizedContent.adaptedUnits;

    if (adaptedUnits.length === 0) {
      return 0;
    }

    // Check complexity alignment
    const complexityAligned = adaptedUnits.filter(u => 
      u.adaptations.complexity_adjusted
    ).length / adaptedUnits.length;

    // Check tone alignment
    const toneAligned = adaptedUnits.filter(u => 
      u.adaptations.tone_modified
    ).length / adaptedUnits.length;

    // Check demographic alignment
    const demographicAligned = adaptedUnits.filter(u => 
      u.adaptations.language_adapted
    ).length / adaptedUnits.length;

    return (complexityAligned * 0.4 + toneAligned * 0.3 + demographicAligned * 0.3);
  }

  /**
   * Calculate platform optimization
   */
  private calculatePlatformOptimization(personalizedContent: PersonalizedContent): number {
    const adaptedUnits = personalizedContent.adaptedUnits;

    if (adaptedUnits.length === 0) {
      return 0;
    }

    // Check platform-specific adaptations
    const platformOptimized = adaptedUnits.filter(u => 
      u.adaptations.platform_optimized
    ).length / adaptedUnits.length;

    // Check if length constraints are met
    const profile = personalizedContent.personalizationProfile;
    let lengthOptimized = 1.0;
    
    if (profile.platform_requirements?.max_length && personalizedContent.generated_text) {
      const actualLength = personalizedContent.generated_text.length;
      const maxLength = profile.platform_requirements.max_length;
      lengthOptimized = actualLength <= maxLength ? 1.0 : 0.5;
    }

    return (platformOptimized * 0.7 + lengthOptimized * 0.3);
  }

  /**
   * Generate improvement suggestions
   */
  private generateImprovementSuggestions(
    personalizedContent: PersonalizedContent,
    scores: {
      adaptationEffectiveness: number;
      semanticPreservation: number;
      audienceAlignment: number;
      platformOptimization: number;
    }
  ): string[] {
    const suggestions: string[] = [];

    if (scores.adaptationEffectiveness < 0.7) {
      suggestions.push(
        'Consider applying more comprehensive adaptations to better match the target audience'
      );
    }

    if (scores.semanticPreservation < 0.8) {
      suggestions.push(
        'Review adaptations to ensure core meaning and concepts are preserved'
      );
    }

    if (scores.audienceAlignment < 0.7) {
      suggestions.push(
        'Adjust complexity level and tone to better align with audience profile'
      );
    }

    if (scores.platformOptimization < 0.7) {
      suggestions.push(
        'Optimize content structure and length for the target platform'
      );
    }

    if (suggestions.length === 0) {
      suggestions.push('Content is well-optimized for the target audience and platform');
    }

    return suggestions;
  }

  /**
   * Generate comparison recommendations
   */
  private generateComparisonRecommendations(
    content: {
      id: string;
      genome?: ContentGenome;
      personalized?: PersonalizedContent;
      accessible?: AccessibleContent;
    },
    comparisonMetrics: Array<{
      metric_name: string;
      values: Record<string, number>;
      best_performer: string;
    }>
  ): string[] {
    const recommendations: string[] = [];

    for (const metric of comparisonMetrics) {
      const contentScore = metric.values[content.id];
      const bestScore = metric.values[metric.best_performer];

      if (contentScore !== undefined && bestScore !== undefined) {
        const gap = bestScore - contentScore;
        
        if (gap > 0.2) {
          recommendations.push(
            `Improve ${metric.metric_name} (currently ${contentScore.toFixed(2)}, ` +
            `best: ${bestScore.toFixed(2)})`
          );
        }
      }
    }

    if (recommendations.length === 0) {
      recommendations.push('Content performs well across all metrics');
    }

    return recommendations;
  }

  /**
   * Determine priority for recommendations
   */
  private determinePriority(
    content: {
      id: string;
      genome?: ContentGenome;
      personalized?: PersonalizedContent;
      accessible?: AccessibleContent;
    },
    comparisonMetrics: Array<{
      metric_name: string;
      values: Record<string, number>;
      best_performer: string;
    }>
  ): string {
    let totalGap = 0;
    let metricCount = 0;

    for (const metric of comparisonMetrics) {
      const contentScore = metric.values[content.id];
      const bestScore = metric.values[metric.best_performer];

      if (contentScore !== undefined && bestScore !== undefined) {
        totalGap += (bestScore - contentScore);
        metricCount++;
      }
    }

    if (metricCount === 0) {
      return 'low';
    }

    const avgGap = totalGap / metricCount;

    if (avgGap > 0.3) {
      return 'high';
    } else if (avgGap > 0.15) {
      return 'medium';
    } else {
      return 'low';
    }
  }
}
