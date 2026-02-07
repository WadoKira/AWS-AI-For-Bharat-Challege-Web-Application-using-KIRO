/**
 * Service interfaces for all microservices
 * These interfaces define the contracts for each service component
 */

import {
  ContentId,
  GenomeId,
  ContentGenome,
  SemanticAnalysis,
  GenomeQuery,
  GenomeQueryResult,
  SimilarGenome,
  GenomeUpdate
} from '@/types/content-genome';

import {
  ProcessedContent,
  LanguageDetectionResult,
  MultiLanguageResult,
  EntityExtractionResult,
  SentimentAnalysis,
  SemanticEmbedding,
  LanguageCode,
  ContentFormat
} from '@/types/content-processing';

import {
  PersonalizationProfile,
  PersonalizedContent,
  PersonalizationRecommendation,
  PersonalizationValidation,
  ProfileId
} from '@/types/personalization';

import {
  TransformedContent,
  TranslatedContent,
  SummaryContent,
  TransformationParameters,
  TranslationParameters,
  SummaryType
} from '@/types/transformation';

import {
  AccessibleContent,
  RemediationGuidance,
  AccessibilityReport
} from '@/types/accessibility';

import {
  DistributableContent,
  ExportResult,
  ExportStatus,
  ExportPackage,
  DeliveryResult,
  DeliveryStatus,
  DeliveryAnalytics,
  PlatformConfig,
  ExportFormat,
  DeliveryOption
} from '@/types/distribution';

import {
  UploadResult,
  BatchUploadResult,
  ValidationResult,
  ProgressStatus,
  UploadMetadata,
  BatchMetadata
} from '@/types/api-contracts';

// Content Ingestion Service Interface
export interface IContentIngestionService {
  uploadSingle(file: Buffer, filename: string, metadata: UploadMetadata): Promise<UploadResult>;
  uploadBatch(files: Array<{buffer: Buffer, filename: string}>, metadata: BatchMetadata): Promise<BatchUploadResult>;
  validateFile(file: Buffer, filename: string): Promise<ValidationResult>;
  getUploadProgress(uploadId: string): Promise<ProgressStatus>;
  getProcessedContent(contentId: ContentId): Promise<ProcessedContent>;
}

// Language Detection Service Interface
export interface ILanguageDetectionService {
  detectLanguage(content: string): Promise<LanguageDetectionResult>;
  detectMultipleLanguages(content: string): Promise<MultiLanguageResult>;
  setCustomModel(modelId: string): Promise<void>;
  getDetectionConfidence(content: string, language: LanguageCode): Promise<number>;
  
  // Batch processing methods
  detectLanguageBatch(
    contentItems: Array<{ id: string; content: string }>,
    options?: {
      maxConcurrency?: number;
      includeAlternatives?: boolean;
      minConfidence?: number;
    }
  ): Promise<Array<{
    id: string;
    result: LanguageDetectionResult;
    error?: string;
  }>>;
  
  detectMultipleLanguagesBatch(
    contentItems: Array<{ id: string; content: string }>,
    options?: {
      maxConcurrency?: number;
      minConfidence?: number;
    }
  ): Promise<Array<{
    id: string;
    result: MultiLanguageResult;
    error?: string;
  }>>;
}

// Semantic Analysis Service Interface
export interface ISemanticAnalysisService {
  analyzeContent(content: ProcessedContent): Promise<SemanticAnalysis>;
  extractEntities(content: ProcessedContent): Promise<EntityExtractionResult>;
  analyzeSentiment(content: ProcessedContent): Promise<SentimentAnalysis>;
  generateEmbeddings(content: ProcessedContent): Promise<SemanticEmbedding[]>;
  setAnalysisModel(modelType: string, modelId: string): Promise<void>;
}

// Content Genome Service Interface
export interface IContentGenomeService {
  buildGenome(semanticAnalysis: SemanticAnalysis): Promise<ContentGenome>;
  updateGenome(genomeId: GenomeId, updates: GenomeUpdate): Promise<ContentGenome>;
  optimizeGenome(genomeId: GenomeId): Promise<{optimized: boolean, improvements: string[]}>;
  validateGenomeIntegrity(genomeId: GenomeId): Promise<{valid: boolean, issues: string[]}>;
  storeGenome(genome: ContentGenome): Promise<GenomeId>;
  queryGenome(query: GenomeQuery): Promise<GenomeQueryResult>;
  findSimilarGenomes(genomeId: GenomeId, threshold: number): Promise<SimilarGenome[]>;
}

// Personalization Service Interface
export interface IPersonalizationService {
  personalizeContent(genome: ContentGenome, profile: PersonalizationProfile): Promise<PersonalizedContent>;
  generateRecommendations(genome: ContentGenome): Promise<PersonalizationRecommendation[]>;
  validatePersonalization(content: PersonalizedContent): Promise<PersonalizationValidation>;
  setPersonalizationModel(modelId: string): Promise<void>;
  createProfile(profile: Omit<PersonalizationProfile, 'id' | 'created_at' | 'updated_at'>): Promise<ProfileId>;
  updateProfile(profileId: ProfileId, updates: Partial<PersonalizationProfile>): Promise<void>;
  getProfile(profileId: ProfileId): Promise<PersonalizationProfile>;
}

// Format Transformation Service Interface
export interface IFormatTransformationService {
  transformFormat(content: PersonalizedContent, targetFormat: ContentFormat, params?: TransformationParameters): Promise<TransformedContent>;
  translateContent(content: PersonalizedContent, targetLanguage: LanguageCode, params?: TranslationParameters): Promise<TranslatedContent>;
  generateSummary(content: PersonalizedContent, summaryType: SummaryType): Promise<SummaryContent>;
  setTransformationModel(formatType: ContentFormat, modelId: string): Promise<void>;
}

// Accessibility Service Interface
export interface IAccessibilityService {
  enhanceAccessibility(content: TransformedContent): Promise<AccessibleContent>;
  validateCompliance(content: AccessibleContent): Promise<AccessibilityReport>;
  generateRemediationGuidance(report: AccessibilityReport): Promise<RemediationGuidance[]>;
  optimizeForBandwidth(content: AccessibleContent): Promise<AccessibleContent>;
}

// Distribution Service Interface
export interface IDistributionService {
  exportContent(contentId: string, formats: ExportFormat[]): Promise<ExportResult>;
  getExportStatus(exportId: string): Promise<ExportStatus>;
  downloadExport(exportId: string): Promise<ExportPackage>;
  scheduleExport(contentId: string, schedule: {deliveryTime: Date, timezone: string}): Promise<string>;
  deliverContent(content: DistributableContent, platform: PlatformConfig): Promise<DeliveryResult>;
  scheduleDelivery(content: DistributableContent, schedule: DeliveryOption): Promise<string>;
  getDeliveryStatus(deliveryId: string): Promise<DeliveryStatus>;
  getDeliveryAnalytics(deliveryId: string): Promise<DeliveryAnalytics>;
  retryDelivery(deliveryId: string): Promise<DeliveryResult>;
  getDeliveryReport(deliveryIds: string[]): Promise<{
    summary: {
      total_deliveries: number;
      successful_deliveries: number;
      failed_deliveries: number;
      pending_deliveries: number;
      average_retry_count: number;
      success_rate: number;
    };
    by_platform: Record<string, {
      total: number;
      successful: number;
      failed: number;
      average_retry_count: number;
    }>;
    detailed_analytics: DeliveryAnalytics[];
  }>;
  handleDistributionFailure(deliveryId: string, errorDetails: {
    error_type: 'network' | 'authentication' | 'rate_limit' | 'content_policy' | 'unknown';
    error_message: string;
    platform_response?: any;
    timestamp: Date;
  }): Promise<{
    deliveryId: string;
    failure_recorded: boolean;
    recommended_action: string;
    retry_eligible: boolean;
    next_steps: string[];
  }>;
  getFailureStatistics(timeRange?: { start: Date; end: Date }): Promise<{
    total_failures: number;
    failures_by_type: Record<string, number>;
    failures_by_platform: Record<string, number>;
    most_common_errors: Array<{ error_message: string; count: number }>;
    retry_success_rate: number;
  }>;
}

// Workflow Orchestration Service Interface
export interface IWorkflowOrchestrationService {
  initiateProcessing(contentId: ContentId, workflow: {steps: string[], options?: Record<string, any>}): Promise<string>;
  getProcessingStatus(processingId: string): Promise<{status: string, progress: number, currentStep: string}>;
  pauseProcessing(processingId: string): Promise<void>;
  resumeProcessing(processingId: string): Promise<void>;
  cancelProcessing(processingId: string): Promise<void>;
}

// Storage Service Interfaces
export interface IRawContentStorage {
  storeContent(content: Buffer, metadata: {filename: string, contentType: string}): Promise<string>;
  retrieveContent(storageId: string): Promise<{content: Buffer, metadata: Record<string, any>}>;
  deleteContent(storageId: string): Promise<void>;
  getContentMetadata(storageId: string): Promise<Record<string, any>>;
}

export interface IContentGenomeStorage {
  storeGenome(genome: ContentGenome): Promise<GenomeId>;
  queryGenome(query: GenomeQuery): Promise<GenomeQueryResult>;
  updateGenome(genomeId: GenomeId, updates: GenomeUpdate): Promise<void>;
  findSimilarGenomes(genomeId: GenomeId, threshold: number): Promise<SimilarGenome[]>;
}

export interface IGeneratedOutputStorage {
  storeOutput(output: {contentId: string, format: string, content: Buffer | string}): Promise<string>;
  retrieveOutput(outputId: string): Promise<{content: Buffer | string, metadata: Record<string, any>}>;
  listOutputs(contentId: string): Promise<Array<{id: string, format: string, createdAt: Date}>>;
  cleanupExpiredOutputs(): Promise<{deletedCount: number}>;
}