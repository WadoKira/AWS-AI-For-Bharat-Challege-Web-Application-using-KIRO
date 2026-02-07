/**
 * Types for content distribution and delivery
 */

import { AccessibilityId } from './accessibility';

export type DistributionId = string;
export type DeliveryId = string;
export type ExportId = string;

// Platform types
export enum PlatformType {
  SOCIAL_MEDIA = 'social_media',
  WEB = 'web',
  MOBILE = 'mobile',
  EMAIL = 'email',
  API = 'api',
  PRINT = 'print'
}

// Export formats
export interface ExportFormat {
  format: string;
  quality: 'low' | 'medium' | 'high' | 'lossless';
  compression?: boolean;
  metadata_included: boolean;
  custom_settings?: Record<string, any>;
}

// Platform configuration
export interface PlatformConfig {
  platform_id: string;
  platform_type: PlatformType;
  api_credentials?: Record<string, string>;
  format_requirements: {
    max_file_size?: number;
    supported_formats: string[];
    dimension_constraints?: {
      min_width?: number;
      max_width?: number;
      min_height?: number;
      max_height?: number;
    };
    duration_limits?: {
      min_duration?: number;
      max_duration?: number;
    };
  };
  content_guidelines: {
    character_limits?: Record<string, number>;
    prohibited_content?: string[];
    required_tags?: string[];
  };
  scheduling_options: {
    timezone: string;
    optimal_times?: string[];
    batch_posting: boolean;
  };
}

// Platform adaptation
export interface PlatformAdaptation {
  platform_id: string;
  adapted_content: string | Buffer;
  format_adjustments: string[];
  metadata_modifications: Record<string, any>;
  compliance_checks: Array<{
    rule: string;
    status: 'passed' | 'failed' | 'warning';
    details?: string;
  }>;
}

// Delivery options
export interface DeliveryOption {
  delivery_method: 'immediate' | 'scheduled' | 'batch';
  schedule?: {
    delivery_time: Date;
    timezone: string;
    recurring?: {
      frequency: 'daily' | 'weekly' | 'monthly';
      end_date?: Date;
    };
  };
  priority: 'low' | 'normal' | 'high' | 'urgent';
  retry_policy: {
    max_attempts: number;
    backoff_strategy: 'linear' | 'exponential';
    retry_delay_ms: number;
  };
}

// Distribution metadata
export interface DistributionMetadata {
  content_title: string;
  content_description?: string;
  target_audience: string[];
  content_tags: string[];
  seo_keywords?: string[];
  analytics_tracking: boolean;
  performance_tracking: boolean;
}

// Distributable content
export interface DistributableContent {
  id: DistributionId;
  sourceContentId: AccessibilityId;
  distributionMetadata: DistributionMetadata;
  platformAdaptations: PlatformAdaptation[];
  deliveryOptions: DeliveryOption[];
  created_at: Date;
  expires_at?: Date;
}

// Export result
export interface ExportResult {
  exportId: ExportId;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  formats: ExportFormat[];
  file_paths: string[];
  total_size: number;
  created_at: Date;
  completed_at?: Date;
  download_url?: string;
  expires_at: Date;
}

// Export status
export interface ExportStatus {
  exportId: ExportId;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress_percentage: number;
  current_stage: string;
  estimated_completion?: Date;
  error_message?: string;
}

// Export package
export interface ExportPackage {
  package_id: string;
  files: Array<{
    filename: string;
    format: string;
    size: number;
    checksum: string;
    content: Buffer;
  }>;
  manifest: {
    created_at: Date;
    total_files: number;
    total_size: number;
    formats_included: string[];
  };
}

// Delivery result
export interface DeliveryResult {
  deliveryId: DeliveryId;
  platform_id: string;
  status: 'pending' | 'delivered' | 'failed' | 'scheduled';
  delivery_time?: Date;
  platform_response?: Record<string, any>;
  error_message?: string;
  retry_count: number;
  retry_metadata?: {
    last_retry_at: Date;
    retry_delay_ms: number;
    next_retry_at: Date;
  };
  failure_metadata?: {
    error_type: 'network' | 'authentication' | 'rate_limit' | 'content_policy' | 'unknown';
    timestamp: Date;
    platform_response?: any;
  };
}

// Delivery status
export interface DeliveryStatus {
  deliveryId: DeliveryId;
  status: 'pending' | 'in_progress' | 'delivered' | 'failed' | 'cancelled';
  progress_percentage: number;
  current_stage: string;
  estimated_delivery?: Date;
  actual_delivery?: Date;
  error_details?: string;
}

// Delivery analytics
export interface DeliveryAnalytics {
  deliveryId: DeliveryId;
  platform_id: string;
  performance_metrics: {
    reach: number;
    impressions: number;
    engagement_rate: number;
    click_through_rate?: number;
    conversion_rate?: number;
  };
  audience_insights: {
    demographics: Record<string, number>;
    geographic_distribution: Record<string, number>;
    device_breakdown: Record<string, number>;
  };
  content_performance: {
    view_duration?: number;
    completion_rate?: number;
    interaction_points: Array<{
      timestamp: number;
      interaction_type: string;
      count: number;
    }>;
  };
  collected_at: Date;
}