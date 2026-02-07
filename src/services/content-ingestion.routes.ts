/**
 * Content Ingestion API Routes
 * Defines the HTTP routes for content upload and validation endpoints
 */

import { Router } from 'express';
import { ContentIngestionController } from './content-ingestion.controller';
import { errorHandler } from '@/utils/error-handler';
import { requestLogger } from '@/utils/request-logger';

export class ContentIngestionRoutes {
  private router: Router;
  private controller: ContentIngestionController;

  constructor() {
    this.router = Router();
    this.controller = new ContentIngestionController();
    this.setupRoutes();
  }

  private setupRoutes(): void {
    // Apply request logging middleware to all routes
    this.router.use(requestLogger);

    // Health check endpoint
    this.router.get('/health', this.controller.healthCheck);

    // File validation endpoint
    this.router.post(
      '/validate',
      this.controller.getValidationMiddleware(),
      this.controller.validateFile
    );

    // Single file upload endpoint
    this.router.post(
      '/upload',
      this.controller.getSingleUploadMiddleware(),
      this.controller.uploadSingle
    );

    // Batch file upload endpoint
    this.router.post(
      '/upload/batch',
      this.controller.getBatchUploadMiddleware(),
      this.controller.uploadBatch
    );

    // Upload progress tracking endpoint
    this.router.get('/upload/:uploadId/progress', this.controller.getUploadProgress);

    // Get processed content with extracted metadata
    this.router.get('/:contentId/processed', this.controller.getProcessedContent);

    // Apply error handling middleware
    this.router.use(errorHandler);
  }

  getRouter(): Router {
    return this.router;
  }
}

export const contentIngestionRoutes = new ContentIngestionRoutes().getRouter();