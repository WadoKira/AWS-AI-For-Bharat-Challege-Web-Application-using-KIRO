/**
 * Request Orchestrator Service
 * Coordinates concurrent request handling, queuing, and processing
 * Provides a unified interface for submitting and tracking content processing requests
 */

import { logger } from '@/utils/logger';
import { 
  requestQueueService, 
  RequestPriority, 
  QueuedRequest,
  QueueMetrics 
} from './request-queue.service';
import { 
  WorkerPoolService, 
  PoolMetrics,
  WorkerStats 
} from './worker-pool.service';
import { ContentIngestionService } from './content-ingestion.service';
import { LanguageDetectionService } from './language-detection.service';
import { SemanticAnalysisService } from './semantic-analysis.service';
import { ContentGenomeBuilderService } from './content-genome-builder.service';
import { PersonalizationService } from './personalization.service';
import { FormatTransformationService } from './format-transformation.service';
import { AccessibilityService } from './accessibility.service';
import { DistributionService } from './distribution.service';

export enum OperationType {
  CONTENT_INGESTION = 'content_ingestion',
  LANGUAGE_DETECTION = 'language_detection',
  SEMANTIC_ANALYSIS = 'semantic_analysis',
  GENOME_CREATION = 'genome_creation',
  PERSONALIZATION = 'personalization',
  FORMAT_TRANSFORMATION = 'format_transformation',
  ACCESSIBILITY_ENHANCEMENT = 'accessibility_enhancement',
  CONTENT_DISTRIBUTION = 'content_distribution',
  FULL_PIPELINE = 'full_pipeline'
}

export interface RequestSubmission {
  userId: string;
  operation: OperationType;
  payload: any;
  priority?: RequestPriority;
  maxRetries?: number;
}

export interface RequestTrackingInfo {
  requestId: string;
  status: string;
  progress: number;
  estimatedCompletionTime?: Date;
  result?: any;
  error?: string;
}

export interface SystemMetrics {
  queue: QueueMetrics;
  pool: PoolMetrics;
  workers: WorkerStats[];
  systemHealth: 'healthy' | 'degraded' | 'critical';
}

class RequestOrchestratorService {
  private workerPool: WorkerPoolService;
  private isInitialized: boolean = false;
  
  // Service instances
  private contentIngestionService: ContentIngestionService;
  private languageDetectionService: LanguageDetectionService;
  private semanticAnalysisService: SemanticAnalysisService;
  private contentGenomeBuilderService: ContentGenomeBuilderService;
  private personalizationService: PersonalizationService;
  private formatTransformationService: FormatTransformationService;
  private accessibilityService: AccessibilityService;
  private distributionService: DistributionService;

  constructor() {
    // Initialize service instances
    this.contentIngestionService = new ContentIngestionService();
    this.languageDetectionService = new LanguageDetectionService();
    this.semanticAnalysisService = new SemanticAnalysisService();
    this.contentGenomeBuilderService = new ContentGenomeBuilderService();
    this.personalizationService = new PersonalizationService();
    this.formatTransformationService = new FormatTransformationService();
    this.accessibilityService = new AccessibilityService();
    this.distributionService = new DistributionService();
    
    // Initialize worker pool with request processor
    this.workerPool = new WorkerPoolService(
      this.processRequest.bind(this),
      {
        minWorkers: 2,
        maxWorkers: 10,
        scaleUpThreshold: 10,
        scaleDownThreshold: 2,
        workerIdleTimeout: 300000,
        healthCheckInterval: 30000
      }
    );

    // Listen to worker pool events
    this.workerPool.on('requestCompleted', (data) => {
      logger.info('Request completed by worker pool', data);
    });

    this.workerPool.on('requestFailed', (data) => {
      logger.error('Request failed in worker pool', data);
    });
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    logger.info('Initializing RequestOrchestratorService');

    // Connect to request queue
    await requestQueueService.connect();

    // Start worker pool
    await this.workerPool.start();

    this.isInitialized = true;
    logger.info('RequestOrchestratorService initialized successfully');
  }

  async shutdown(): Promise<void> {
    if (!this.isInitialized) {
      return;
    }

    logger.info('Shutting down RequestOrchestratorService');

    // Stop worker pool
    await this.workerPool.stop();

    // Disconnect from request queue
    await requestQueueService.disconnect();

    this.isInitialized = false;
    logger.info('RequestOrchestratorService shut down successfully');
  }

  /**
   * Submit a new request for processing
   */
  async submitRequest(submission: RequestSubmission): Promise<QueuedRequest> {
    this.ensureInitialized();

    const { userId, operation, payload, priority, maxRetries } = submission;

    // Generate a content ID if not provided
    const contentId = payload.contentId || `content-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Enqueue the request
    const request = await requestQueueService.enqueueRequest(
      userId,
      contentId,
      operation,
      payload,
      priority || RequestPriority.NORMAL,
      maxRetries || 3
    );

    logger.info('Request submitted', {
      requestId: request.id,
      userId,
      operation,
      priority: request.priority
    });

    return request;
  }

  /**
   * Get request status and tracking information
   */
  async getRequestStatus(requestId: string): Promise<RequestTrackingInfo | null> {
    this.ensureInitialized();

    const request = await requestQueueService.getRequestStatus(requestId);

    if (!request) {
      return null;
    }

    // Calculate progress based on status
    let progress = 0;
    if (request.status === 'queued') {
      progress = 0;
    } else if (request.status === 'processing') {
      progress = 50;
    } else if (request.status === 'completed') {
      progress = 100;
    } else if (request.status === 'failed' || request.status === 'cancelled') {
      progress = 0;
    }

    // Estimate completion time based on queue metrics
    let estimatedCompletionTime: Date | undefined;
    if (request.status === 'queued' || request.status === 'processing') {
      const metrics = await requestQueueService.getMetrics();
      const avgProcessingTime = metrics.averageProcessingTime || 30000; // Default 30 seconds
      const queueSize = await requestQueueService.getQueueSize();
      const poolMetrics = this.workerPool.getMetrics();
      
      const estimatedWaitTime = (queueSize / Math.max(poolMetrics.activeWorkers, 1)) * avgProcessingTime;
      estimatedCompletionTime = new Date(Date.now() + estimatedWaitTime);
    }

    return {
      requestId: request.id,
      status: request.status,
      progress,
      estimatedCompletionTime,
      error: request.error
    };
  }

  /**
   * Cancel a pending request
   */
  async cancelRequest(requestId: string): Promise<void> {
    this.ensureInitialized();

    await requestQueueService.cancelRequest(requestId);

    logger.info('Request cancelled', { requestId });
  }

  /**
   * Get system metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    this.ensureInitialized();

    const queueMetrics = await requestQueueService.getMetrics();
    const poolMetrics = this.workerPool.getMetrics();
    const workerStats = this.workerPool.getWorkerStats();

    // Determine system health
    let systemHealth: 'healthy' | 'degraded' | 'critical' = 'healthy';
    
    if (queueMetrics.queuedCount > 100 || poolMetrics.cpuUsage > 90 || poolMetrics.memoryUsage > 90) {
      systemHealth = 'critical';
    } else if (queueMetrics.queuedCount > 50 || poolMetrics.cpuUsage > 70 || poolMetrics.memoryUsage > 70) {
      systemHealth = 'degraded';
    }

    return {
      queue: queueMetrics,
      pool: poolMetrics,
      workers: workerStats,
      systemHealth
    };
  }

  /**
   * Process a request (called by worker pool)
   */
  private async processRequest(request: QueuedRequest): Promise<any> {
    logger.info('Processing request', {
      requestId: request.id,
      operation: request.operation
    });

    try {
      switch (request.operation) {
        case OperationType.CONTENT_INGESTION:
          return await this.processContentIngestion(request);
        
        case OperationType.LANGUAGE_DETECTION:
          return await this.processLanguageDetection(request);
        
        case OperationType.SEMANTIC_ANALYSIS:
          return await this.processSemanticAnalysis(request);
        
        case OperationType.GENOME_CREATION:
          return await this.processGenomeCreation(request);
        
        case OperationType.PERSONALIZATION:
          return await this.processPersonalization(request);
        
        case OperationType.FORMAT_TRANSFORMATION:
          return await this.processFormatTransformation(request);
        
        case OperationType.ACCESSIBILITY_ENHANCEMENT:
          return await this.processAccessibilityEnhancement(request);
        
        case OperationType.CONTENT_DISTRIBUTION:
          return await this.processContentDistribution(request);
        
        case OperationType.FULL_PIPELINE:
          return await this.processFullPipeline(request);
        
        default:
          throw new Error(`Unknown operation type: ${request.operation}`);
      }
    } catch (error: any) {
      logger.error('Error processing request', {
        requestId: request.id,
        operation: request.operation,
        error: error.message
      });
      throw error;
    }
  }

  private async processContentIngestion(request: QueuedRequest): Promise<any> {
    const { file, filename, metadata } = request.payload;
    return await this.contentIngestionService.uploadSingle(file, filename, metadata);
  }

  private async processLanguageDetection(request: QueuedRequest): Promise<any> {
    const { content } = request.payload;
    return await this.languageDetectionService.detectLanguage(content);
  }

  private async processSemanticAnalysis(request: QueuedRequest): Promise<any> {
    const { content } = request.payload;
    return await this.semanticAnalysisService.analyzeContent(content);
  }

  private async processGenomeCreation(request: QueuedRequest): Promise<any> {
    const { semanticAnalysis } = request.payload;
    return await this.contentGenomeBuilderService.buildGenome(semanticAnalysis);
  }

  private async processPersonalization(request: QueuedRequest): Promise<any> {
    const { genome, profile } = request.payload;
    return await this.personalizationService.personalizeContent(genome, profile);
  }

  private async processFormatTransformation(request: QueuedRequest): Promise<any> {
    const { content, targetFormat } = request.payload;
    return await this.formatTransformationService.transformFormat(content, targetFormat as any);
  }

  private async processAccessibilityEnhancement(request: QueuedRequest): Promise<any> {
    const { content } = request.payload;
    return await this.accessibilityService.enhanceAccessibility(content);
  }

  private async processContentDistribution(request: QueuedRequest): Promise<any> {
    const { content, platform } = request.payload;
    return await this.distributionService.deliverContent(content, platform);
  }

  private async processFullPipeline(request: QueuedRequest): Promise<any> {
    // Process through the entire pipeline
    const { file, filename, metadata, profile, targetFormats, platform } = request.payload;

    // 1. Content Ingestion
    const uploadResult = await this.contentIngestionService.uploadSingle(file, filename, metadata);
    const processedContent = await this.contentIngestionService.getProcessedContent(uploadResult.contentId);

    // 2. Language Detection
    const languageResult = await this.languageDetectionService.detectLanguage(processedContent.extractedText);

    // 3. Semantic Analysis
    const semanticAnalysis = await this.semanticAnalysisService.analyzeContent(processedContent);

    // 4. Genome Creation
    const genome = await this.contentGenomeBuilderService.buildGenome(semanticAnalysis);

    // 5. Personalization
    const personalizedContent = await this.personalizationService.personalizeContent(genome, profile);

    // 6. Format Transformation
    const transformedContents = await Promise.all(
      targetFormats.map((format: any) => 
        this.formatTransformationService.transformFormat(personalizedContent, format)
      )
    );

    // 7. Accessibility Enhancement
    const accessibleContents = await Promise.all(
      transformedContents.map((content: any) => 
        this.accessibilityService.enhanceAccessibility(content)
      )
    );

    // 8. Distribution (simplified - convert accessible content to distributable)
    const distributableContent: any = {
      ...accessibleContents[0],
      distributionMetadata: {},
      platformAdaptations: [],
      deliveryOptions: []
    };
    
    const distributionResult = await this.distributionService.deliverContent(
      distributableContent, 
      platform
    );

    return {
      uploadResult,
      processedContent,
      languageResult,
      semanticAnalysis,
      genome,
      personalizedContent,
      transformedContents,
      accessibleContents,
      distributionResult
    };
  }

  private ensureInitialized(): void {
    if (!this.isInitialized) {
      throw new Error('RequestOrchestratorService not initialized. Call initialize() first.');
    }
  }
}

// Singleton instance
export const requestOrchestratorService = new RequestOrchestratorService();
