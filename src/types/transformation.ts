/**
 * Types for content transformation and format conversion
 */

import { ContentId } from './content-genome';
import { PersonalizationId } from './personalization';
import { ContentFormat, LanguageCode } from './content-processing';

export type TransformationId = string;
export type TranslationId = string;

// Summary types
export enum SummaryType {
  EXTRACTIVE = 'extractive',
  ABSTRACTIVE = 'abstractive',
  BULLET_POINTS = 'bullet_points',
  EXECUTIVE = 'executive',
  SOCIAL_MEDIA = 'social_media'
}

// Transformation parameters
export interface TransformationParameters {
  target_format: ContentFormat;
  target_length?: number;
  quality_level?: 'draft' | 'standard' | 'high' | 'premium';
  style_preferences?: Record<string, any>;
  accessibility_features?: string[];
  custom_parameters?: Record<string, any>;
}

// Transformed content
export interface TransformedContent {
  id: TransformationId;
  sourceContentId: PersonalizationId;
  targetFormat: ContentFormat;
  content: string | Buffer;
  metadata: {
    transformation_type: string;
    quality_score: number;
    processing_time_ms: number;
    file_size?: number;
    duration?: number; // for audio/video
    dimensions?: { width: number; height: number }; // for video/images
  };
  parameters: TransformationParameters;
  created_at: Date;
}

// Translation parameters
export interface TranslationParameters {
  target_language: LanguageCode;
  preserve_formatting: boolean;
  cultural_adaptation: boolean;
  domain_specific: boolean;
  quality_threshold: number;
}

// Translated content
export interface TranslatedContent {
  id: TranslationId;
  sourceContentId: PersonalizationId;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  translatedText: string;
  quality_metrics: {
    fluency_score: number;
    adequacy_score: number;
    semantic_similarity: number;
    cultural_appropriateness: number;
  };
  parameters: TranslationParameters;
  requires_human_review: boolean;
  created_at: Date;
}

// Summary content
export interface SummaryContent {
  id: string;
  sourceContentId: PersonalizationId;
  summaryType: SummaryType;
  summary: string;
  compression_ratio: number;
  key_points: string[];
  quality_metrics: {
    coherence_score: number;
    coverage_score: number;
    conciseness_score: number;
  };
  created_at: Date;
}

// Audio generation parameters
export interface AudioGenerationParams {
  voice_id?: string;
  speed: number; // 0.5 to 2.0
  pitch: number; // -20 to 20
  volume: number; // 0 to 100
  format: 'mp3' | 'wav' | 'aac';
  quality: 'low' | 'medium' | 'high';
}

// Video generation parameters
export interface VideoGenerationParams {
  template_id?: string;
  background_music?: boolean;
  subtitles: boolean;
  resolution: '720p' | '1080p' | '4k';
  aspect_ratio: '16:9' | '9:16' | '1:1' | '4:3';
  duration_limit?: number;
}

// Interactive content parameters
export interface InteractiveContentParams {
  interaction_type: 'quiz' | 'poll' | 'survey' | 'game' | 'infographic';
  complexity_level: 'simple' | 'moderate' | 'advanced';
  engagement_features: string[];
  responsive_design: boolean;
}