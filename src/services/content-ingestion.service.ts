/**
 * Content Ingestion Service Implementation
 * Handles multi-format content upload, validation, and initial processing
 */

import { IContentIngestionService } from './interfaces';
import {
  UploadResult,
  BatchUploadResult,
  ValidationResult,
  ProgressStatus,
  UploadMetadata,
  BatchMetadata
} from '@/types/api-contracts';
import {
  ContentFormat,
  FileFormat,
  ProcessingStatus,
  LanguageCode,
  RawContent,
  ContentMetadata,
  ProcessedContent
} from '@/types/content-processing';
import { ContentId } from '@/types/content-genome';
import { databaseManager } from '@/config/database';
import { logger, logError, logPerformance } from '@/utils/logger';
import { ContentMetadataExtractorService } from './content-metadata-extractor.service';
import crypto from 'crypto';

export class ContentIngestionService implements IContentIngestionService {
  private metadataExtractor: ContentMetadataExtractorService;

  constructor() {
    this.metadataExtractor = new ContentMetadataExtractorService();
  }
  // Supported file formats and their corresponding content types
  private readonly SUPPORTED_FORMATS = new Map<string, {
    contentFormat: ContentFormat;
    fileFormat: FileFormat;
    maxSizeMB: number;
    mimeTypes: string[];
  }>([
    // Text formats
    ['txt', {
      contentFormat: ContentFormat.TEXT,
      fileFormat: FileFormat.TXT,
      maxSizeMB: 50,
      mimeTypes: ['text/plain']
    }],
    ['docx', {
      contentFormat: ContentFormat.TEXT,
      fileFormat: FileFormat.DOCX,
      maxSizeMB: 100,
      mimeTypes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document']
    }],
    
    // Audio formats
    ['mp3', {
      contentFormat: ContentFormat.AUDIO,
      fileFormat: FileFormat.MP3,
      maxSizeMB: 500,
      mimeTypes: ['audio/mpeg', 'audio/mp3']
    }],
    ['wav', {
      contentFormat: ContentFormat.AUDIO,
      fileFormat: FileFormat.WAV,
      maxSizeMB: 1000,
      mimeTypes: ['audio/wav', 'audio/wave']
    }],
    
    // Video formats
    ['mp4', {
      contentFormat: ContentFormat.VIDEO,
      fileFormat: FileFormat.MP4,
      maxSizeMB: 2000,
      mimeTypes: ['video/mp4']
    }],
    ['mov', {
      contentFormat: ContentFormat.VIDEO,
      fileFormat: FileFormat.MOV,
      maxSizeMB: 2000,
      mimeTypes: ['video/quicktime']
    }]
  ]);

  private readonly uploadProgress = new Map<string, ProgressStatus>();

  async uploadSingle(file: Buffer, filename: string, metadata: UploadMetadata): Promise<UploadResult> {
    const startTime = Date.now();
    const uploadId = crypto.randomUUID();
    
    try {
      logger.info(`Starting single file upload: ${filename}`, { uploadId, size: file.length });
      
      // Initialize progress tracking
      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.IN_PROGRESS,
        progress_percentage: 0,
        current_stage: 'Validating file',
        stages_completed: []
      });

      // Validate file
      const validation = await this.validateFile(file, filename);
      if (!validation.is_valid) {
        const errorDetails = validation.issues.map(i => 
          i.suggestion ? `${i.message}. ${i.suggestion}` : i.message
        ).join('; ');
        
        this.updateProgress(uploadId, {
          upload_id: uploadId,
          status: ProcessingStatus.FAILED,
          progress_percentage: 0,
          current_stage: 'Validation failed',
          stages_completed: [],
          error_message: errorDetails
        });
        
        throw new Error(`File validation failed: ${errorDetails}`);
      }

      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.IN_PROGRESS,
        progress_percentage: 25,
        current_stage: 'Storing content',
        stages_completed: ['Validation']
      });

      // Generate content ID and checksum
      const contentId = crypto.randomUUID() as ContentId;
      const checksum = crypto.createHash('sha256').update(file).digest('hex');

      // Create raw content object
      const rawContent: RawContent = {
        id: contentId,
        originalFilename: filename,
        fileFormat: validation.file_format as FileFormat,
        contentType: this.getContentTypeFromFilename(filename),
        size: file.length,
        buffer: file,
        uploadedAt: new Date(),
        checksum
      };

      // Store in object storage (MinIO)
      const minioClient = databaseManager.getMinioClient();
      const objectKey = `raw-content/${contentId}/${filename}`;
      
      await minioClient.putObject(
        'bharatcontent-raw',
        objectKey,
        file,
        file.length,
        {
          'Content-Type': rawContent.contentType,
          'X-Content-ID': contentId,
          'X-Original-Filename': filename,
          'X-Checksum': checksum
        }
      );

      // Store metadata in MongoDB
      const mongoDB = databaseManager.getMongoDB();
      const contentMetadata: ContentMetadata = {
        title: metadata.title,
        description: metadata.description,
        author: metadata.author,
        category: metadata.category,
        tags: metadata.tags,
        language: metadata.language,
        created_at: new Date(),
        source: 'upload',
        custom_fields: metadata.custom_fields
      };

      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.IN_PROGRESS,
        progress_percentage: 50,
        current_stage: 'Extracting metadata',
        stages_completed: ['Validation', 'Content Storage']
      });

      // Extract technical properties and metadata
      const processedContent = await this.metadataExtractor.extractMetadata(rawContent, contentMetadata);

      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.IN_PROGRESS,
        progress_percentage: 65,
        current_stage: 'Storing metadata',
        stages_completed: ['Validation', 'Content Storage', 'Metadata Extraction']
      });

      await mongoDB.collection('content_metadata').insertOne({
        _id: contentId as any,
        ...contentMetadata,
        raw_content: {
          original_filename: rawContent.originalFilename,
          file_format: rawContent.fileFormat,
          content_type: rawContent.contentType,
          size: rawContent.size,
          uploaded_at: rawContent.uploadedAt,
          checksum: rawContent.checksum,
          storage_path: objectKey
        },
        processed_content: {
          extracted_text: processedContent.extractedText,
          extracted_audio: processedContent.extractedAudio,
          extracted_video: processedContent.extractedVideo,
          processing_status: processedContent.processingStatus,
          processing_started_at: processedContent.processingStartedAt,
          processing_completed_at: processedContent.processingCompletedAt,
          processing_errors: processedContent.processingErrors
        },
        processing_status: ProcessingStatus.PENDING,
        upload_id: uploadId
      });

      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.IN_PROGRESS,
        progress_percentage: 80,
        current_stage: 'Queuing for processing',
        stages_completed: ['Validation', 'Content Storage', 'Metadata Extraction', 'Metadata Storage']
      });

      // Queue for processing (using Redis)
      const redisClient = databaseManager.getRedisClient();
      await redisClient.lPush('content_processing_queue', JSON.stringify({
        contentId,
        uploadId,
        priority: 'normal',
        queuedAt: new Date().toISOString(),
        extractedMetadata: {
          hasText: !!processedContent.extractedText,
          hasAudio: !!processedContent.extractedAudio,
          hasVideo: !!processedContent.extractedVideo,
          processingStatus: processedContent.processingStatus
        }
      }));

      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.COMPLETED,
        progress_percentage: 100,
        current_stage: 'Upload completed',
        stages_completed: ['Validation', 'Content Storage', 'Metadata Extraction', 'Metadata Storage', 'Processing Queue']
      });

      const result: UploadResult = {
        contentId,
        uploadId,
        filename,
        size: file.length,
        format: validation.file_format,
        status: ProcessingStatus.PENDING,
        processing_started: true,
        estimated_completion: new Date(Date.now() + this.estimateProcessingTime(validation.detected_type, file.length))
      };

      logPerformance('single_file_upload', Date.now() - startTime, { 
        contentId, 
        filename, 
        size: file.length 
      });

      return result;

    } catch (error) {
      logError('Failed to upload single file', error as Error, { uploadId, filename });
      
      this.updateProgress(uploadId, {
        upload_id: uploadId,
        status: ProcessingStatus.FAILED,
        progress_percentage: 0,
        current_stage: 'Upload failed',
        stages_completed: [],
        error_message: (error as Error).message
      });

      throw error;
    }
  }

  async uploadBatch(
    files: Array<{buffer: Buffer, filename: string}>, 
    metadata: BatchMetadata
  ): Promise<BatchUploadResult> {
    const startTime = Date.now();
    const batchId = crypto.randomUUID();
    
    try {
      logger.info(`Starting batch upload: ${files.length} files`, { batchId });

      const successful_uploads: UploadResult[] = [];
      const failed_uploads: Array<{filename: string, error: string}> = [];

      // Process files concurrently with a limit
      const CONCURRENT_LIMIT = 5;
      const chunks = this.chunkArray(files, CONCURRENT_LIMIT);

      for (const chunk of chunks) {
        const promises = chunk.map(async (file) => {
          try {
            const result = await this.uploadSingle(
              file.buffer, 
              file.filename, 
              metadata.default_metadata
            );
            successful_uploads.push(result);
          } catch (error) {
            failed_uploads.push({
              filename: file.filename,
              error: (error as Error).message
            });
          }
        });

        await Promise.all(promises);
      }

      // Store batch metadata
      const mongoDB = databaseManager.getMongoDB();
      await mongoDB.collection('batch_uploads').insertOne({
        _id: batchId as any,
        batch_name: metadata.batch_name,
        description: metadata.description,
        total_files: files.length,
        successful_count: successful_uploads.length,
        failed_count: failed_uploads.length,
        processing_priority: metadata.processing_priority || 'normal',
        created_at: new Date(),
        successful_uploads: successful_uploads.map(u => u.contentId),
        failed_uploads
      });

      const result: BatchUploadResult = {
        batch_id: batchId,
        total_files: files.length,
        successful_uploads,
        failed_uploads,
        batch_status: failed_uploads.length === 0 ? ProcessingStatus.COMPLETED : ProcessingStatus.FAILED
      };

      logPerformance('batch_upload', Date.now() - startTime, { 
        batchId, 
        totalFiles: files.length,
        successful: successful_uploads.length,
        failed: failed_uploads.length
      });

      return result;

    } catch (error) {
      logError('Failed to process batch upload', error as Error, { batchId });
      throw error;
    }
  }

  async validateFile(file: Buffer, filename: string): Promise<ValidationResult> {
    const startTime = Date.now();
    
    try {
      const extension = this.getFileExtension(filename).toLowerCase();
      const sizeMB = file.length / (1024 * 1024);
      
      const issues: Array<{type: 'error' | 'warning', message: string, suggestion?: string}> = [];
      
      // Check if format is supported
      const formatConfig = this.SUPPORTED_FORMATS.get(extension);
      if (!formatConfig) {
        const supportedFormats = Array.from(this.SUPPORTED_FORMATS.keys()).join(', ');
        issues.push({
          type: 'error',
          message: `Unsupported file format: .${extension}`,
          suggestion: `Supported formats: ${supportedFormats}`
        });
        
        return {
          is_valid: false,
          file_format: extension,
          detected_type: ContentFormat.TEXT, // default
          size_mb: sizeMB,
          issues
        };
      }

      // Check file size
      if (sizeMB > formatConfig.maxSizeMB) {
        issues.push({
          type: 'error',
          message: `File size (${sizeMB.toFixed(2)}MB) exceeds maximum allowed size (${formatConfig.maxSizeMB}MB)`,
          suggestion: `Please reduce file size or split into smaller files`
        });
      } else if (sizeMB >= formatConfig.maxSizeMB * 0.8) {
        // Check for very large files that might cause processing issues
        issues.push({
          type: 'warning',
          message: `Large file size (${sizeMB.toFixed(2)}MB) may result in longer processing times`,
          suggestion: 'Consider optimizing file size for faster processing'
        });
      }

      // Check for empty files
      if (file.length === 0) {
        issues.push({
          type: 'error',
          message: 'File is empty',
          suggestion: 'Please upload a file with content'
        });
      }

      // Validate file signature/magic bytes (basic check)
      const isValidSignature = this.validateFileSignature(file, extension);
      if (!isValidSignature) {
        issues.push({
          type: 'warning',
          message: 'File signature does not match expected format',
          suggestion: 'File may be corrupted or have incorrect extension'
        });
      }

      const result: ValidationResult = {
        is_valid: issues.filter(i => i.type === 'error').length === 0,
        file_format: extension,
        detected_type: formatConfig.contentFormat,
        size_mb: sizeMB,
        issues
      };

      logPerformance('file_validation', Date.now() - startTime, { 
        filename, 
        size: file.length, 
        valid: result.is_valid 
      });

      return result;

    } catch (error) {
      logError('Failed to validate file', error as Error, { filename });
      throw error;
    }
  }

  async getUploadProgress(uploadId: string): Promise<ProgressStatus> {
    const progress = this.uploadProgress.get(uploadId);
    
    if (!progress) {
      // Try to get from database if not in memory
      const mongoDB = databaseManager.getMongoDB();
      const record = await mongoDB.collection('content_metadata').findOne({ upload_id: uploadId });
      
      if (!record) {
        throw new Error(`Upload progress not found for ID: ${uploadId}`);
      }

      return {
        upload_id: uploadId,
        status: record.processing_status,
        progress_percentage: record.processing_status === ProcessingStatus.COMPLETED ? 100 : 50,
        current_stage: record.processing_status === ProcessingStatus.COMPLETED ? 'Completed' : 'Processing',
        stages_completed: record.processing_status === ProcessingStatus.COMPLETED ? ['Upload', 'Processing'] : ['Upload']
      };
    }

    return progress;
  }

  async getProcessedContent(contentId: ContentId): Promise<ProcessedContent> {
    try {
      logger.info(`Retrieving processed content: ${contentId}`);

      const mongoDB = databaseManager.getMongoDB();
      const record = await mongoDB.collection('content_metadata').findOne({ _id: contentId as any });
      
      if (!record) {
        throw new Error(`Processed content not found for ID: ${contentId}`);
      }

      // Reconstruct the ProcessedContent object
      const processedContent: ProcessedContent = {
        id: contentId,
        originalContent: {
          id: contentId,
          originalFilename: record.raw_content.original_filename,
          fileFormat: record.raw_content.file_format,
          contentType: record.raw_content.content_type,
          size: record.raw_content.size,
          buffer: Buffer.alloc(0), // Buffer not stored in metadata, would need to fetch from MinIO
          uploadedAt: record.raw_content.uploaded_at,
          checksum: record.raw_content.checksum
        },
        extractedText: record.processed_content?.extracted_text || '',
        extractedAudio: record.processed_content?.extracted_audio,
        extractedVideo: record.processed_content?.extracted_video,
        metadata: {
          title: record.title,
          description: record.description,
          author: record.author,
          category: record.category,
          tags: record.tags,
          language: record.language,
          created_at: record.created_at,
          source: record.source,
          custom_fields: record.custom_fields
        },
        processingStatus: record.processed_content?.processing_status || ProcessingStatus.PENDING,
        processingStartedAt: record.processed_content?.processing_started_at,
        processingCompletedAt: record.processed_content?.processing_completed_at,
        processingErrors: record.processed_content?.processing_errors
      };

      return processedContent;

    } catch (error) {
      logError('Failed to retrieve processed content', error as Error, { contentId });
      throw error;
    }
  }

  // Private helper methods

  private updateProgress(uploadId: string, progress: ProgressStatus): void {
    this.uploadProgress.set(uploadId, progress);
    
    // Clean up old progress entries (keep only last 1000)
    if (this.uploadProgress.size > 1000) {
      const entries = Array.from(this.uploadProgress.entries());
      const toDelete = entries.slice(0, entries.length - 1000);
      toDelete.forEach(([id]) => this.uploadProgress.delete(id));
    }
  }

  private getFileExtension(filename: string): string {
    const lastDot = filename.lastIndexOf('.');
    return lastDot === -1 ? '' : filename.substring(lastDot + 1);
  }

  private getContentTypeFromFilename(filename: string): string {
    const extension = this.getFileExtension(filename).toLowerCase();
    const formatConfig = this.SUPPORTED_FORMATS.get(extension);
    return formatConfig?.mimeTypes[0] || 'application/octet-stream';
  }

  private validateFileSignature(file: Buffer, extension: string): boolean {
    if (file.length < 4) return false;

    const signatures: Record<string, Buffer[]> = {
      'pdf': [Buffer.from([0x25, 0x50, 0x44, 0x46])], // %PDF
      'mp3': [Buffer.from([0x49, 0x44, 0x33]), Buffer.from([0xFF, 0xFB])], // ID3 or MPEG
      'mp4': [Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70])], // ftyp
      'wav': [Buffer.from([0x52, 0x49, 0x46, 0x46])], // RIFF
      'docx': [Buffer.from([0x50, 0x4B, 0x03, 0x04])], // ZIP signature (DOCX is ZIP-based)
    };

    const expectedSignatures = signatures[extension];
    if (!expectedSignatures) return true; // No signature check for this format

    return expectedSignatures.some(signature => 
      file.subarray(0, signature.length).equals(signature)
    );
  }

  private estimateProcessingTime(contentType: ContentFormat, sizeBytes: number): number {
    // Estimate processing time in milliseconds based on content type and size
    const sizeMB = sizeBytes / (1024 * 1024);
    
    switch (contentType) {
      case ContentFormat.TEXT:
        return Math.max(30000, sizeMB * 5000); // 30s minimum, 5s per MB
      case ContentFormat.AUDIO:
        return Math.max(60000, sizeMB * 10000); // 1min minimum, 10s per MB
      case ContentFormat.VIDEO:
        return Math.max(120000, sizeMB * 15000); // 2min minimum, 15s per MB
      default:
        return 60000; // 1 minute default
    }
  }

  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }
}