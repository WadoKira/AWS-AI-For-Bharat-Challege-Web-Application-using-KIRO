/**
 * Content Quality Validation Service
 * Implements quality validation against standards and provides improvement recommendations
 * 
 * Requirements: 8.4, 8.5
 */

import { v4 as uuidv4 } from 'uuid';
import { ContentGenome } from '../types/content-genome';
import { PersonalizedContent } from '../types/personalization';
import { AccessibleContent } from '../types/accessibility';
import { logger } from '../utils/logger';

/**
 * Quality standards thresholds
 */
export interface QualityStandards {
  min_semantic_accuracy: number;
  min_coherence_score: number;
  min_completeness_score: number;
  min_readability_score: number;
  min_accessibility_score: number;
  min_engagement_score: number;
}

/**
 * Validation issue
 */
export interface ValidationIssue {
  type: 'error' | 'warning' | 'info';
  category: string;
  message: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  recommendation: string;
  affected_component?: string;
}

/**
 * Content validation result
 */
export interface ContentValidationResult {
  validation_id: string;
  content_id: string;
  is_valid: boolean;
  overall_quality_score: number;
  quality_checks: {
    semantic_accuracy: { passed: boolean; score: number; threshold: number };
    coherence: { passed: boolean; score: number; threshold: number };
    completeness: { passed: boolean; score: number; threshold: number };
    readability: { passed: boolean; score: number; threshold: number };
    accessibility: { passed: boolean; score: number; threshold: number };
    engagement: { passed: boolean; score: number; threshold: number };
  };
  issues: ValidationIssue[];
  improvement_recommendations: string[];
  validated_at: Date;
}

/**
 * Default quality standards
 */
const DEFAULT_QUALITY_STANDARDS: QualityStandards = {
  min_semantic_accuracy: 0.75,
  min_coherence_score: 0.70,
  min_completeness_score: 0.65,
  min_readability_score: 0.60,
  min_accessibility_score: 0.80,
  min_engagement_score: 0.65
};

/**
 * ValidationService
 * Validates content against quality standards and provides recommendations
 */
export class ValidationService {
  private qualityStandards: QualityStandards;

  constructor(customStandards?: Partial<QualityStandards>) {
    this.qualityStandards = {
      ...DEFAULT_QUALITY_STANDARDS,
      ...customStandards
    };
  }

  /**
   * Validate content genome against quality standards
   * Requirement 8.4: Check content against quality standards
   */
  async validateContentGenome(
    contentId: string,
    genome: ContentGenome,
    standards?: Partial<QualityStandards>
  ): Promise<ContentValidationResult> {
    logger.info(`Validating content genome ${genome.id}`);
    const startTime = Date.now();

    try {
      const activeStandards = { ...this.qualityStandards, ...standards };
      const issues: ValidationIssue[] = [];

      // Calculate semantic accuracy
      const semanticAccuracy = this.calculateSemanticAccuracy(genome);
      const semanticCheck = {
        passed: semanticAccuracy >= activeStandards.min_semantic_accuracy,
        score: semanticAccuracy,
        threshold: activeStandards.min_semantic_accuracy
      };

      if (!semanticCheck.passed) {
        issues.push({
          type: 'error',
          category: 'semantic_accuracy',
          message: `Semantic accuracy (${semanticAccuracy.toFixed(2)}) below threshold (${activeStandards.min_semantic_accuracy})`,
          severity: 'high',
          recommendation: 'Review semantic decomposition and ensure all meaning units are properly extracted',
          affected_component: 'semantic_analysis'
        });
      }

      // Calculate coherence
      const coherence = this.calculateCoherence(genome);
      const coherenceCheck = {
        passed: coherence >= activeStandards.min_coherence_score,
        score: coherence,
        threshold: activeStandards.min_coherence_score
      };

      if (!coherenceCheck.passed) {
        issues.push({
          type: 'warning',
          category: 'coherence',
          message: `Content coherence (${coherence.toFixed(2)}) below threshold (${activeStandards.min_coherence_score})`,
          severity: 'medium',
          recommendation: 'Strengthen relationships between semantic units and improve logical flow',
          affected_component: 'content_structure'
        });
      }

      // Calculate completeness
      const completeness = this.calculateCompleteness(genome);
      const completenessCheck = {
        passed: completeness >= activeStandards.min_completeness_score,
        score: completeness,
        threshold: activeStandards.min_completeness_score
      };

      if (!completenessCheck.passed) {
        issues.push({
          type: 'warning',
          category: 'completeness',
          message: `Content completeness (${completeness.toFixed(2)}) below threshold (${activeStandards.min_completeness_score})`,
          severity: 'medium',
          recommendation: 'Ensure all semantic components (meaning, intent, emotion, context) are captured',
          affected_component: 'semantic_analysis'
        });
      }

      // Calculate readability (from metadata or estimate)
      const readability = genome.metadata.quality_score || 0.75;
      const readabilityCheck = {
        passed: readability >= activeStandards.min_readability_score,
        score: readability,
        threshold: activeStandards.min_readability_score
      };

      if (!readabilityCheck.passed) {
        issues.push({
          type: 'info',
          category: 'readability',
          message: `Content readability (${readability.toFixed(2)}) below threshold (${activeStandards.min_readability_score})`,
          severity: 'low',
          recommendation: 'Simplify sentence structure and use clearer language',
          affected_component: 'content_quality'
        });
      }

      // Placeholder for accessibility (would integrate with AccessibilityService)
      const accessibility = 0.85;
      const accessibilityCheck = {
        passed: accessibility >= activeStandards.min_accessibility_score,
        score: accessibility,
        threshold: activeStandards.min_accessibility_score
      };

      // Placeholder for engagement (would use ML model)
      const engagement = 0.70;
      const engagementCheck = {
        passed: engagement >= activeStandards.min_engagement_score,
        score: engagement,
        threshold: activeStandards.min_engagement_score
      };

      // Calculate overall quality score
      const overallQualityScore = (
        semanticAccuracy * 0.25 +
        coherence * 0.20 +
        completeness * 0.15 +
        readability * 0.15 +
        accessibility * 0.15 +
        engagement * 0.10
      );

      // Determine if content is valid (all critical checks pass)
      const isValid = semanticCheck.passed && coherenceCheck.passed;

      // Generate improvement recommendations
      const improvementRecommendations = this.generateRecommendations(issues, {
        semanticAccuracy,
        coherence,
        completeness,
        readability,
        accessibility,
        engagement
      });

      const result: ContentValidationResult = {
        validation_id: uuidv4(),
        content_id: contentId,
        is_valid: isValid,
        overall_quality_score: overallQualityScore,
        quality_checks: {
          semantic_accuracy: semanticCheck,
          coherence: coherenceCheck,
          completeness: completenessCheck,
          readability: readabilityCheck,
          accessibility: accessibilityCheck,
          engagement: engagementCheck
        },
        issues,
        improvement_recommendations: improvementRecommendations,
        validated_at: new Date()
      };

      const processingTime = Date.now() - startTime;
      logger.info(
        `Validation completed in ${processingTime}ms: ` +
        `valid=${isValid}, quality=${overallQualityScore.toFixed(2)}, issues=${issues.length}`
      );

      return result;
    } catch (error) {
      logger.error(`Failed to validate content ${contentId}:`, error);
      throw new Error(
        `Content validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Validate personalized content
   */
  async validatePersonalizedContent(
    contentId: string,
    personalizedContent: PersonalizedContent,
    originalGenome: ContentGenome,
    standards?: Partial<QualityStandards>
  ): Promise<ContentValidationResult> {
    logger.info(`Validating personalized content ${personalizedContent.id}`);

    try {
      const activeStandards = { ...this.qualityStandards, ...standards };
      const issues: ValidationIssue[] = [];

      // Check semantic preservation
      const semanticPreservation = personalizedContent.personalizedMetadata.semantic_preservation_score;
      const semanticCheck = {
        passed: semanticPreservation >= activeStandards.min_semantic_accuracy,
        score: semanticPreservation,
        threshold: activeStandards.min_semantic_accuracy
      };

      if (!semanticCheck.passed) {
        issues.push({
          type: 'error',
          category: 'semantic_preservation',
          message: `Semantic preservation (${semanticPreservation.toFixed(2)}) below threshold`,
          severity: 'critical',
          recommendation: 'Review personalization to ensure core meaning is preserved',
          affected_component: 'personalization'
        });
      }

      // Check quality metrics
      const coherence = personalizedContent.quality_metrics.coherence_score;
      const coherenceCheck = {
        passed: coherence >= activeStandards.min_coherence_score,
        score: coherence,
        threshold: activeStandards.min_coherence_score
      };

      const engagement = personalizedContent.quality_metrics.engagement_score;
      const engagementCheck = {
        passed: engagement >= activeStandards.min_engagement_score,
        score: engagement,
        threshold: activeStandards.min_engagement_score
      };

      const readability = personalizedContent.personalizedMetadata.readability_improvement + 0.7;
      const readabilityCheck = {
        passed: readability >= activeStandards.min_readability_score,
        score: readability,
        threshold: activeStandards.min_readability_score
      };

      const accessibility = personalizedContent.personalizedMetadata.accessibility_score;
      const accessibilityCheck = {
        passed: accessibility >= activeStandards.min_accessibility_score,
        score: accessibility,
        threshold: activeStandards.min_accessibility_score
      };

      // Completeness based on adaptation coverage
      const completeness = personalizedContent.personalizedMetadata.adaptation_score;
      const completenessCheck = {
        passed: completeness >= activeStandards.min_completeness_score,
        score: completeness,
        threshold: activeStandards.min_completeness_score
      };

      // Calculate overall quality
      const overallQualityScore = (
        semanticPreservation * 0.30 +
        coherence * 0.20 +
        completeness * 0.15 +
        readability * 0.15 +
        accessibility * 0.10 +
        engagement * 0.10
      );

      const isValid = semanticCheck.passed && coherenceCheck.passed;

      const improvementRecommendations = this.generateRecommendations(issues, {
        semanticAccuracy: semanticPreservation,
        coherence,
        completeness,
        readability,
        accessibility,
        engagement
      });

      return {
        validation_id: uuidv4(),
        content_id: contentId,
        is_valid: isValid,
        overall_quality_score: overallQualityScore,
        quality_checks: {
          semantic_accuracy: semanticCheck,
          coherence: coherenceCheck,
          completeness: completenessCheck,
          readability: readabilityCheck,
          accessibility: accessibilityCheck,
          engagement: engagementCheck
        },
        issues,
        improvement_recommendations: improvementRecommendations,
        validated_at: new Date()
      };
    } catch (error) {
      logger.error(`Failed to validate personalized content ${contentId}:`, error);
      throw new Error(
        `Personalized content validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Validate content against specific quality aspect
   * Provides focused validation for a single quality dimension
   */
  async validateQualityAspect(
    contentId: string,
    genome: ContentGenome,
    aspect: 'semantic_accuracy' | 'coherence' | 'completeness' | 'readability' | 'accessibility' | 'engagement'
  ): Promise<{
    aspect: string;
    passed: boolean;
    score: number;
    threshold: number;
    issues: ValidationIssue[];
    recommendations: string[];
  }> {
    logger.info(`Validating ${aspect} for content ${contentId}`);

    const issues: ValidationIssue[] = [];
    let score = 0;
    let threshold = 0;

    switch (aspect) {
      case 'semantic_accuracy':
        score = this.calculateSemanticAccuracy(genome);
        threshold = this.qualityStandards.min_semantic_accuracy;
        if (score < threshold) {
          issues.push({
            type: 'error',
            category: 'semantic_accuracy',
            message: `Semantic accuracy (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'high',
            recommendation: 'Improve concept extraction and ensure all meaning units are properly identified',
            affected_component: 'semantic_analysis'
          });
        }
        break;

      case 'coherence':
        score = this.calculateCoherence(genome);
        threshold = this.qualityStandards.min_coherence_score;
        if (score < threshold) {
          issues.push({
            type: 'warning',
            category: 'coherence',
            message: `Content coherence (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'medium',
            recommendation: 'Strengthen relationships between semantic units and improve logical flow',
            affected_component: 'content_structure'
          });
        }
        break;

      case 'completeness':
        score = this.calculateCompleteness(genome);
        threshold = this.qualityStandards.min_completeness_score;
        if (score < threshold) {
          issues.push({
            type: 'warning',
            category: 'completeness',
            message: `Content completeness (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'medium',
            recommendation: 'Ensure all semantic components (meaning, intent, emotion, context) are captured',
            affected_component: 'semantic_analysis'
          });
        }
        break;

      case 'readability':
        score = genome.metadata.quality_score || 0.75;
        threshold = this.qualityStandards.min_readability_score;
        if (score < threshold) {
          issues.push({
            type: 'info',
            category: 'readability',
            message: `Content readability (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'low',
            recommendation: 'Simplify sentence structure and use clearer language',
            affected_component: 'content_quality'
          });
        }
        break;

      case 'accessibility':
        score = 0.85; // Placeholder - would integrate with AccessibilityService
        threshold = this.qualityStandards.min_accessibility_score;
        if (score < threshold) {
          issues.push({
            type: 'error',
            category: 'accessibility',
            message: `Accessibility score (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'high',
            recommendation: 'Add required accessibility features and ensure WCAG 2.1 AA compliance',
            affected_component: 'accessibility'
          });
        }
        break;

      case 'engagement':
        score = 0.70; // Placeholder - would use ML model
        threshold = this.qualityStandards.min_engagement_score;
        if (score < threshold) {
          issues.push({
            type: 'info',
            category: 'engagement',
            message: `Engagement score (${score.toFixed(2)}) below threshold (${threshold})`,
            severity: 'low',
            recommendation: 'Add interactive elements, questions, or compelling narratives',
            affected_component: 'content_engagement'
          });
        }
        break;
    }

    const recommendations = issues.map(issue => issue.recommendation);

    return {
      aspect,
      passed: score >= threshold,
      score,
      threshold,
      issues,
      recommendations
    };
  }

  // ============ Private Helper Methods ============

  /**
   * Calculate semantic accuracy from genome
   */
  private calculateSemanticAccuracy(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    // Average confidence across all semantic units
    const avgConfidence = genome.semanticUnits.reduce((sum, unit) => {
      return sum + (isNaN(unit.confidence) ? 0.5 : unit.confidence);
    }, 0) / genome.semanticUnits.length;

    // Factor in concept coverage
    const avgConceptCount = genome.semanticUnits.reduce((sum, unit) => {
      return sum + unit.meaning.concepts.length;
    }, 0) / genome.semanticUnits.length;

    const conceptCoverage = Math.min(1, avgConceptCount / 3); // Expect ~3 concepts per unit

    return (avgConfidence * 0.7 + conceptCoverage * 0.3);
  }

  /**
   * Calculate coherence from genome
   */
  private calculateCoherence(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    // Relationship density
    const relationshipDensity = genome.relationships.length / genome.semanticUnits.length;
    const normalizedDensity = Math.min(1, relationshipDensity / 2); // Expect ~2 relationships per unit

    // Confidence consistency
    const confidences = genome.semanticUnits.map(u => u.confidence);
    const avgConfidence = confidences.reduce((sum, c) => sum + c, 0) / confidences.length;
    const variance = confidences.reduce((sum, c) => sum + Math.pow(c - avgConfidence, 2), 0) / confidences.length;
    const consistency = 1 - Math.min(1, variance * 4); // Lower variance = higher consistency

    return (normalizedDensity * 0.5 + consistency * 0.5);
  }

  /**
   * Calculate completeness from genome
   */
  private calculateCompleteness(genome: ContentGenome): number {
    if (genome.semanticUnits.length === 0) {
      return 0;
    }

    let completeness = 0;

    // Check for meaning units with concepts
    const hasConcepts = genome.semanticUnits.some(u => u.meaning.concepts.length > 0);
    if (hasConcepts) completeness += 0.25;

    // Check for intent patterns
    const hasIntents = genome.semanticUnits.some(u => u.meaning.intent.primary);
    if (hasIntents) completeness += 0.25;

    // Check for emotional context
    const hasEmotions = genome.semanticUnits.some(u => u.meaning.emotion.sentiment);
    if (hasEmotions) completeness += 0.25;

    // Check for contextual information
    const hasContext = genome.semanticUnits.some(u => u.meaning.context.domain);
    if (hasContext) completeness += 0.25;

    return completeness;
  }

  /**
   * Generate improvement recommendations based on issues and scores
   * Requirement 8.5: Provide specific improvement recommendations
   */
  private generateRecommendations(
    issues: ValidationIssue[],
    scores: {
      semanticAccuracy: number;
      coherence: number;
      completeness: number;
      readability: number;
      accessibility: number;
      engagement: number;
    }
  ): string[] {
    const recommendations: string[] = [];

    // Add recommendations based on issues
    const criticalIssues = issues.filter(i => i.severity === 'critical');
    const highIssues = issues.filter(i => i.severity === 'high');

    if (criticalIssues.length > 0) {
      recommendations.push(
        `Address ${criticalIssues.length} critical issue(s) immediately to meet quality standards`
      );
      // Add specific critical issue recommendations
      criticalIssues.forEach(issue => {
        recommendations.push(`CRITICAL: ${issue.recommendation}`);
      });
    }

    if (highIssues.length > 0) {
      recommendations.push(
        `Resolve ${highIssues.length} high-priority issue(s) to improve content quality`
      );
    }

    // Add score-specific recommendations with actionable steps
    if (scores.semanticAccuracy < 0.75) {
      recommendations.push(
        'Improve semantic analysis by refining concept extraction and intent detection'
      );
      if (scores.semanticAccuracy < 0.60) {
        recommendations.push(
          'ACTION: Review source content for clarity and ensure proper semantic decomposition'
        );
      }
    }

    if (scores.coherence < 0.70) {
      recommendations.push(
        'Enhance content coherence by strengthening logical connections between ideas'
      );
      if (scores.coherence < 0.50) {
        recommendations.push(
          'ACTION: Restructure content to improve flow and add transitional elements'
        );
      }
    }

    if (scores.completeness < 0.65) {
      recommendations.push(
        'Ensure all semantic components (meaning, intent, emotion, context) are fully captured'
      );
      const missingComponents = this.identifyMissingComponents(scores);
      if (missingComponents.length > 0) {
        recommendations.push(
          `ACTION: Add missing components: ${missingComponents.join(', ')}`
        );
      }
    }

    if (scores.readability < 0.60) {
      recommendations.push(
        'Simplify language and sentence structure to improve readability'
      );
      if (scores.readability < 0.45) {
        recommendations.push(
          'ACTION: Break down complex sentences and use simpler vocabulary'
        );
      }
    }

    if (scores.accessibility < 0.80) {
      recommendations.push(
        'Add accessibility features such as alt text, captions, and proper structure'
      );
      if (scores.accessibility < 0.70) {
        recommendations.push(
          'ACTION: Conduct WCAG 2.1 AA compliance audit and implement required fixes'
        );
      }
    }

    if (scores.engagement < 0.65) {
      recommendations.push(
        'Increase engagement by adding interactive elements, questions, or compelling narratives'
      );
      if (scores.engagement < 0.50) {
        recommendations.push(
          'ACTION: Revise content structure to include hooks, stories, or call-to-action elements'
        );
      }
    }

    // Add priority-based recommendations
    const priorityRecs = this.generatePriorityRecommendations(scores);
    recommendations.push(...priorityRecs);

    // If no specific recommendations, provide general guidance
    if (recommendations.length === 0) {
      recommendations.push(
        'Content meets all quality standards. Consider minor refinements for optimal performance.'
      );
    }

    return recommendations;
  }

  /**
   * Identify missing semantic components
   */
  private identifyMissingComponents(scores: {
    semanticAccuracy: number;
    coherence: number;
    completeness: number;
    readability: number;
    accessibility: number;
    engagement: number;
  }): string[] {
    const missing: string[] = [];
    
    if (scores.semanticAccuracy < 0.50) missing.push('meaning units');
    if (scores.coherence < 0.50) missing.push('relationships');
    if (scores.completeness < 0.50) missing.push('contextual information');
    if (scores.engagement < 0.50) missing.push('emotional markers');
    
    return missing;
  }

  /**
   * Generate priority-based recommendations
   */
  private generatePriorityRecommendations(scores: {
    semanticAccuracy: number;
    coherence: number;
    completeness: number;
    readability: number;
    accessibility: number;
    engagement: number;
  }): string[] {
    const recommendations: string[] = [];
    
    // Calculate which areas need most improvement
    const improvements = [
      { area: 'semantic accuracy', score: scores.semanticAccuracy, threshold: 0.75 },
      { area: 'coherence', score: scores.coherence, threshold: 0.70 },
      { area: 'completeness', score: scores.completeness, threshold: 0.65 },
      { area: 'readability', score: scores.readability, threshold: 0.60 },
      { area: 'accessibility', score: scores.accessibility, threshold: 0.80 },
      { area: 'engagement', score: scores.engagement, threshold: 0.65 }
    ];
    
    // Sort by gap from threshold (largest gap = highest priority)
    const sortedImprovements = improvements
      .map(item => ({ ...item, gap: item.threshold - item.score }))
      .filter(item => item.gap > 0)
      .sort((a, b) => b.gap - a.gap);
    
    if (sortedImprovements.length > 0) {
      const topPriority = sortedImprovements[0];
      recommendations.push(
        `PRIORITY: Focus on improving ${topPriority.area} (current: ${(topPriority.score * 100).toFixed(0)}%, target: ${(topPriority.threshold * 100).toFixed(0)}%)`
      );
    }
    
    return recommendations;
  }
}
