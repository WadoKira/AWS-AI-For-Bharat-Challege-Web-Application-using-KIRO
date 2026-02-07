/**
 * Types for content personalization and adaptation
 */

import { ContentId, GenomeId, SemanticUnit } from './content-genome';
import { LanguageCode } from './content-processing';

export type ProfileId = string;
export type PersonalizationId = string;

// Audience demographics
export interface Demographics {
  age_range?: {
    min: number;
    max: number;
  };
  education_level?: 'elementary' | 'high_school' | 'undergraduate' | 'graduate' | 'professional';
  profession?: string;
  interests?: string[];
  location?: {
    country: string;
    region?: string;
    city?: string;
  };
}

// Platform requirements
export interface PlatformRequirements {
  platform: string;
  max_length?: number;
  format_constraints?: string[];
  style_guidelines?: Record<string, any>;
  accessibility_requirements?: string[];
}

// Personalization profile
export interface PersonalizationProfile {
  id: ProfileId;
  name: string;
  description?: string;
  demographics: Demographics;
  language_preferences: {
    primary: LanguageCode;
    secondary?: LanguageCode[];
  };
  complexity_preference: 'simple' | 'moderate' | 'advanced' | 'expert';
  tone_preference: 'formal' | 'casual' | 'friendly' | 'professional' | 'academic';
  platform_requirements?: PlatformRequirements;
  custom_preferences?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

// Adapted semantic units
export interface AdaptedSemanticUnit extends SemanticUnit {
  original_unit_id: string;
  adaptations: {
    complexity_adjusted: boolean;
    tone_modified: boolean;
    language_adapted: boolean;
    platform_optimized: boolean;
  };
  adaptation_confidence: number;
}

// Personalized content metadata
export interface PersonalizedMetadata {
  profile_id: ProfileId;
  adaptation_score: number;
  semantic_preservation_score: number;
  readability_improvement: number;
  engagement_prediction: number;
  accessibility_score: number;
  personalized_at: Date;
}

// Personalized content
export interface PersonalizedContent {
  id: PersonalizationId;
  baseGenomeId: GenomeId;
  personalizationProfile: PersonalizationProfile;
  adaptedUnits: AdaptedSemanticUnit[];
  personalizedMetadata: PersonalizedMetadata;
  generated_text?: string;
  quality_metrics: {
    coherence_score: number;
    fluency_score: number;
    relevance_score: number;
    engagement_score: number;
  };
}

// Personalization recommendations
export interface PersonalizationRecommendation {
  type: 'tone_adjustment' | 'complexity_reduction' | 'format_optimization' | 'cultural_adaptation';
  description: string;
  confidence: number;
  impact_prediction: 'low' | 'medium' | 'high';
  suggested_changes: Record<string, any>;
}

// Personalization validation
export interface PersonalizationValidation {
  is_valid: boolean;
  semantic_accuracy: number;
  tone_consistency: number;
  complexity_appropriateness: number;
  platform_compliance: boolean;
  issues: Array<{
    type: string;
    severity: 'low' | 'medium' | 'high';
    description: string;
    suggested_fix?: string;
  }>;
  validated_at: Date;
}