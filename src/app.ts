/**
 * Express application setup
 * Configures middleware, routes, and error handling
 */

import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { contentIngestionRoutes } from '@/services/content-ingestion.routes';
import { languageDetectionRoutes } from '@/services/language-detection.routes';
import { semanticAnalysisRoutes } from '@/services/semantic-analysis.routes';
import contentGenomeRoutes from '@/services/content-genome.routes';
import personalizationRoutes from '@/services/personalization.routes';
import transformationRoutes from '@/services/format-transformation.routes';
import accessibilityRoutes from '@/services/accessibility.routes';
import previewRoutes from '@/services/preview.routes';
import validationRoutes from '@/services/validation.routes';
import distributionRoutes from '@/services/distribution.routes';
import { requestOrchestratorRoutes } from '@/services/request-orchestrator.routes';
import { errorHandler, notFoundHandler } from '@/utils/error-handler';
import { requestLogger } from '@/utils/request-logger';
import { logger } from '@/utils/logger';
import { config } from '@/config/environment';

export class App {
  private app: Application;

  constructor() {
    this.app = express();
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false
    }));

    // CORS configuration
    this.app.use(cors({
      origin: '*',
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID']
    }));

    // Body parsing middleware
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Serve static files from public directory
    this.app.use(express.static(path.join(__dirname, '../public')));

    // Global request logging
    this.app.use(requestLogger);

    // Health check endpoint for the entire application
    this.app.get('/health', (req, res) => {
      res.json({
        success: true,
        data: {
          service: 'bharatcontent-ai',
          status: 'healthy',
          timestamp: new Date(),
          version: process.env.npm_package_version || '1.0.0',
          environment: config.nodeEnv
        }
      });
    });

    // Serve UI at root
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, '../public/index.html'));
    });
  }

  private setupRoutes(): void {
    // API versioning
    const API_PREFIX = '/api/v1';

    // Content ingestion routes
    this.app.use(`${API_PREFIX}/content`, contentIngestionRoutes);

    // Language detection routes
    this.app.use(`${API_PREFIX}/language`, languageDetectionRoutes);

    // Semantic analysis routes
    this.app.use(`${API_PREFIX}/semantic`, semanticAnalysisRoutes);

    // Content Genome routes
    this.app.use(`${API_PREFIX}/genome`, contentGenomeRoutes);

    // Personalization routes
    this.app.use(`${API_PREFIX}/personalization`, personalizationRoutes);

    // Transformation routes
    this.app.use(`${API_PREFIX}/transformation`, transformationRoutes);

    // Accessibility routes
    this.app.use(`${API_PREFIX}/accessibility`, accessibilityRoutes);

    // Preview and validation routes
    this.app.use(`${API_PREFIX}/preview`, previewRoutes);

    // Validation routes
    this.app.use(`${API_PREFIX}/validation`, validationRoutes);

    // Distribution routes
    this.app.use(`${API_PREFIX}/distribution`, distributionRoutes);

    // Request Orchestrator routes (concurrent request handling)
    this.app.use(`${API_PREFIX}/orchestrator`, requestOrchestratorRoutes);

    // Future service routes can be added here
  }

  private setupErrorHandling(): void {
    // 404 handler for undefined routes
    this.app.use(notFoundHandler);

    // Global error handler
    this.app.use(errorHandler);
  }

  public getApp(): Application {
    return this.app;
  }

  public start(port: number = config.port): void {
    this.app.listen(port, () => {
      logger.info(`BharatContent AI server started on port ${port}`, {
        environment: config.nodeEnv,
        port,
        timestamp: new Date().toISOString()
      });
    });
  }
}

export const app = new App();