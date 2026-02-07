/**
 * API contract types for external interfaces
 */

import { ContentId, GenomeId } from './content-genome';
import { ProcessingStatus, LanguageCode, ContentFormat } from './content-processing';
import { ProfileId } from './personalization';

// Common API response structure
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, any>;
  };
  metadata?: {
    timestamp: Date;
    request_id: string;
    processing_time_ms: number;
  };
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    items_per_page: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

// Upload requests
export interface UploadMetadata {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  language?: LanguageCode;
  author?: string;
  custom_fields?: Record<string, any>;
}

export interface BatchMetadata {
  batch_name: string;
  description?: string;
  default_metadata: UploadMetadata;
  processing_priority?: 'low' | 'normal' | 'high';
}

export interface UploadResult {
  contentId: ContentId;
  uploadId: string;
  filename: string;
  size: number;
  format: string;
  status: ProcessingStatus;
  upload_url?: string;
  processing_started: boolean;
  estimated_completion?: Date;
}

export interface BatchUploadResult {
  batch_id: string;
  total_files: number;
  successful_uploads: UploadResult[];
  failed_uploads: Array<{
    filename: string;
    error: string;
  }>;
  batch_status: ProcessingStatus;
}

export interface ValidationResult {
  is_valid: boolean;
  file_format: string;
  detected_type: ContentFormat;
  size_mb: number;
  issues: Array<{
    type: 'error' | 'warning';
    message: string;
    suggestion?: string;
  }>;
}

export interface ProgressStatus {
  upload_id: string;
  status: ProcessingStatus;
  progress_percentage: number;
  current_stage: string;
  stages_completed: string[];
  estimated_completion?: Date;
  error_message?: string;
}

// Content processing requests
export interface ProcessingRequest {
  contentId: ContentId;
  processing_options?: {
    skip_language_detection?: boolean;
    skip_semantic_analysis?: boolean;
    custom_models?: Record<string, string>;
    quality_threshold?: number;
  };
  callback_url?: string;
}

export interface ProcessingResponse {
  processing_id: string;
  contentId: ContentId;
  status: ProcessingStatus;
  started_at: Date;
  estimated_completion?: Date;
  stages: Array<{
    name: string;
    status: ProcessingStatus;
    started_at?: Date;
    completed_at?: Date;
    error_message?: string;
  }>;
}

// Personalization requests
export interface PersonalizationRequest {
  genomeId: GenomeId;
  profile: ProfileId | {
    demographics: Record<string, any>;
    language_preferences: {
      primary: LanguageCode;
      secondary?: LanguageCode[];
    };
    complexity_preference: string;
    tone_preference: string;
    platform_requirements?: Record<string, any>;
  };
  output_formats: ContentFormat[];
  quality_level?: 'draft' | 'standard' | 'high' | 'premium';
}

export interface PersonalizationResponse {
  personalization_id: string;
  genomeId: GenomeId;
  profile_id: ProfileId;
  status: ProcessingStatus;
  generated_formats: ContentFormat[];
  quality_scores: Record<string, number>;
  preview_available: boolean;
  estimated_completion?: Date;
}

// Preview requests
export interface PreviewRequest {
  content_id: string;
  format: ContentFormat;
  preview_length?: number;
  include_metadata?: boolean;
}

export interface PreviewData {
  content_id: string;
  format: ContentFormat;
  preview_content: string;
  full_length: number;
  preview_length: number;
  metadata?: Record<string, any>;
  quality_indicators: {
    readability_score: number;
    engagement_prediction: number;
    accessibility_score: number;
  };
}

export interface SemanticMetrics {
  content_id: string;
  genome_id: GenomeId;
  semantic_units_count: number;
  relationships_count: number;
  complexity_score: number;
  coherence_score: number;
  completeness_score: number;
  processing_confidence: number;
  last_updated: Date;
}

export interface PersonalizationScores {
  personalization_id: string;
  adaptation_effectiveness: number;
  semantic_preservation: number;
  audience_alignment: number;
  platform_optimization: number;
  overall_quality: number;
  improvement_suggestions: string[];
}

export interface ComparisonResult {
  comparison_id: string;
  content_ids: string[];
  comparison_metrics: Array<{
    metric_name: string;
    values: Record<string, number>;
    best_performer: string;
  }>;
  recommendations: Array<{
    content_id: string;
    suggested_improvements: string[];
    priority: 'low' | 'medium' | 'high';
  }>;
}

// Distribution requests
export interface DistributionRequest {
  content_id: string;
  platforms: Array<{
    platform_id: string;
    custom_settings?: Record<string, any>;
    schedule?: {
      delivery_time: Date;
      timezone: string;
    };
  }>;
  distribution_options?: {
    priority: 'low' | 'normal' | 'high';
    retry_policy?: Record<string, any>;
    analytics_tracking: boolean;
  };
}

export interface DistributionResponse {
  distribution_id: string;
  content_id: string;
  platforms: Array<{
    platform_id: string;
    delivery_id: string;
    status: ProcessingStatus;
    scheduled_time?: Date;
  }>;
  overall_status: ProcessingStatus;
  tracking_enabled: boolean;
}