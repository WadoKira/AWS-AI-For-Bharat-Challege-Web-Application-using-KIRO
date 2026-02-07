/**
 * Content Ingestion REST API Controller
 * Provides HTTP endpoints for content upload and validation
 */

import { Request, Response, NextFunction } from 'express';
import { ContentIngestionService } from './content-ingestion.service';
import { ApiResponse, UploadMetadata, BatchMetadata } from '@/types/api-contracts';
import { logger, logError } from '@/utils/logger';
import multer from 'multer';
import crypto from 'crypto';

export class ContentIngestionController {
  private contentIngestionService: ContentIngestionService;
  private upload: multer.Multer;

  constructor() {
    this.contentIngestionService = new ContentIngestionService();
    
    // Configure multer for file uploads
    this.upload = multer({
      storage: multer.memoryStorage(),
      limits: {
        fileSize: 2 * 1024 * 1024 * 1024, // 2GB max file size
        files: 50 // Max 50 files in batch
      },
      fileFilter: (req, file, cb) => {
        // Basic file filter - detailed validation happens in service
        const allowedExtensions = /\.(txt|docx|mp3|wav|mp4|mov)$/i;
        if (allowedExtensions.test(file.originalname)) {
          cb(null, true);
        } else {
          cb(new Error('Unsupported file format'));
        }
      }
    });
  }

  /**
   * Upload single file endpoint
   * POST /api/v1/content/upload
   */
  uploadSingle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      logger.info('Single file upload request received', { requestId });

      if (!req.file) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'NO_FILE_PROVIDED',
            message: 'No file provided in the request'
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(400).json(response);
        return;
      }

      // Parse metadata from request body
      const metadata: UploadMetadata = {
        title: req.body.title,
        description: req.body.description,
        category: req.body.category,
        tags: req.body.tags ? JSON.parse(req.body.tags) : undefined,
        language: req.body.language,
        author: req.body.author,
        custom_fields: req.body.custom_fields ? JSON.parse(req.body.custom_fields) : undefined
      };

      const result = await this.contentIngestionService.uploadSingle(
        req.file.buffer,
        req.file.originalname,
        metadata
      );

      const response: ApiResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(201).json(response);

    } catch (error) {
      logError('Single file upload failed', error as Error, { requestId });
      next(error);
    }
  };

  /**
   * Upload multiple files endpoint
   * POST /api/v1/content/upload/batch
   */
  uploadBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      logger.info('Batch file upload request received', { requestId, fileCount: req.files?.length || 0 });

      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'NO_FILES_PROVIDED',
            message: 'No files provided in the request'
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(400).json(response);
        return;
      }

      // Parse batch metadata from request body
      const batchMetadata: BatchMetadata = {
        batch_name: req.body.batch_name || `Batch_${new Date().toISOString()}`,
        description: req.body.description,
        default_metadata: {
          title: req.body.default_title,
          description: req.body.default_description,
          category: req.body.default_category,
          tags: req.body.default_tags ? JSON.parse(req.body.default_tags) : undefined,
          language: req.body.default_language,
          author: req.body.default_author,
          custom_fields: req.body.default_custom_fields ? JSON.parse(req.body.default_custom_fields) : undefined
        },
        processing_priority: req.body.processing_priority || 'normal'
      };

      const files = (req.files as Express.Multer.File[]).map(file => ({
        buffer: file.buffer,
        filename: file.originalname
      }));

      const result = await this.contentIngestionService.uploadBatch(files, batchMetadata);

      const response: ApiResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(201).json(response);

    } catch (error) {
      logError('Batch file upload failed', error as Error, { requestId });
      next(error);
    }
  };

  /**
   * Validate file endpoint
   * POST /api/v1/content/validate
   */
  validateFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      logger.info('File validation request received', { requestId });

      if (!req.file) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'NO_FILE_PROVIDED',
            message: 'No file provided for validation'
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(400).json(response);
        return;
      }

      const result = await this.contentIngestionService.validateFile(
        req.file.buffer,
        req.file.originalname
      );

      const response: ApiResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(200).json(response);

    } catch (error) {
      logError('File validation failed', error as Error, { requestId });
      next(error);
    }
  };

  /**
   * Get upload progress endpoint
   * GET /api/v1/content/upload/:uploadId/progress
   */
  getUploadProgress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      const { uploadId } = req.params;
      logger.info('Upload progress request received', { requestId, uploadId });

      if (!uploadId || Array.isArray(uploadId)) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'MISSING_UPLOAD_ID',
            message: 'Upload ID is required'
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(400).json(response);
        return;
      }

      const result = await this.contentIngestionService.getUploadProgress(uploadId as string);

      const response: ApiResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(200).json(response);

    } catch (error) {
      if ((error as Error).message.includes('not found')) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'UPLOAD_NOT_FOUND',
            message: (error as Error).message
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(404).json(response);
        return;
      }

      logError('Get upload progress failed', error as Error, { requestId });
      next(error);
    }
  };

  /**
   * Get processed content with extracted metadata
   * GET /api/v1/content/:contentId/processed
   */
  getProcessedContent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      const { contentId } = req.params;
      logger.info('Processed content request received', { requestId, contentId });

      if (!contentId || Array.isArray(contentId)) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'MISSING_CONTENT_ID',
            message: 'Content ID is required'
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(400).json(response);
        return;
      }

      const result = await this.contentIngestionService.getProcessedContent(contentId as string);

      const response: ApiResponse = {
        success: true,
        data: result,
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(200).json(response);

    } catch (error) {
      if ((error as Error).message.includes('not found')) {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'CONTENT_NOT_FOUND',
            message: (error as Error).message
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        res.status(404).json(response);
        return;
      }

      logError('Get processed content failed', error as Error, { requestId });
      next(error);
    }
  };
  healthCheck = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const requestId = crypto.randomUUID();
    const startTime = Date.now();

    try {
      // Basic health check - could be expanded to check dependencies
      const response: ApiResponse = {
        success: true,
        data: {
          service: 'content-ingestion',
          status: 'healthy',
          timestamp: new Date(),
          supported_formats: {
            text: ['txt', 'docx'],
            audio: ['mp3', 'wav'],
            video: ['mp4', 'mov']
          }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };

      res.status(200).json(response);

    } catch (error) {
      logError('Health check failed', error as Error, { requestId });
      next(error);
    }
  };

  // Multer middleware getters
  getSingleUploadMiddleware() {
    return this.upload.single('file');
  }

  getBatchUploadMiddleware() {
    return this.upload.array('files', 50);
  }

  getValidationMiddleware() {
    return this.upload.single('file');
  }
}