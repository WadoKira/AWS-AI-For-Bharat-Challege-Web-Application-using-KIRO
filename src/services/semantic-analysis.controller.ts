/**
 * Semantic Analysis Controller
 * Handles HTTP requests for semantic analysis operations
 */

import { Request, Response } from 'express';
import { SemanticAnalysisService } from './semantic-analysis.service';
import { logger } from '@/utils/logger';
import { ProcessedContent } from '@/types/content-processing';

export class SemanticAnalysisController {
  private semanticAnalysisService: SemanticAnalysisService;

  constructor() {
    this.semanticAnalysisService = new SemanticAnalysisService();
  }

  /**
   * Analyze content semantically
   * POST /api/v1/semantic/analyze
   */
  public analyzeContent = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content } = req.body;

      if (!content || !content.extractedText) {
        res.status(400).json({
          success: false,
          error: 'Missing required field: content with extractedText'
        });
        return;
      }

      logger.info(`Starting semantic analysis for content ${content.id}`);

      const analysis = await this.semanticAnalysisService.analyzeContent(content as ProcessedContent);

      res.json({
        success: true,
        data: analysis
      });

    } catch (error) {
      logger.error('Semantic analysis failed:', error);
      res.status(500).json({
        success: false,
        error: 'Semantic analysis failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  /**
   * Extract entities from content
   * POST /api/v1/semantic/entities
   */
  public extractEntities = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content } = req.body;

      if (!content || !content.extractedText) {
        res.status(400).json({
          success: false,
          error: 'Missing required field: content with extractedText'
        });
        return;
      }

      logger.info(`Extracting entities for content ${content.id}`);

      const entities = await this.semanticAnalysisService.extractEntities(content as ProcessedContent);

      res.json({
        success: true,
        data: entities
      });

    } catch (error) {
      logger.error('Entity extraction failed:', error);
      res.status(500).json({
        success: false,
        error: 'Entity extraction failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  /**
   * Analyze sentiment of content
   * POST /api/v1/semantic/sentiment
   */
  public analyzeSentiment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content } = req.body;

      if (!content || !content.extractedText) {
        res.status(400).json({
          success: false,
          error: 'Missing required field: content with extractedText'
        });
        return;
      }

      logger.info(`Analyzing sentiment for content ${content.id}`);

      const sentiment = await this.semanticAnalysisService.analyzeSentiment(content as ProcessedContent);

      res.json({
        success: true,
        data: sentiment
      });

    } catch (error) {
      logger.error('Sentiment analysis failed:', error);
      res.status(500).json({
        success: false,
        error: 'Sentiment analysis failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  /**
   * Generate semantic embeddings for content
   * POST /api/v1/semantic/embeddings
   */
  public generateEmbeddings = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content } = req.body;

      if (!content || !content.extractedText) {
        res.status(400).json({
          success: false,
          error: 'Missing required field: content with extractedText'
        });
        return;
      }

      logger.info(`Generating embeddings for content ${content.id}`);

      const embeddings = await this.semanticAnalysisService.generateEmbeddings(content as ProcessedContent);

      res.json({
        success: true,
        data: embeddings
      });

    } catch (error) {
      logger.error('Embedding generation failed:', error);
      res.status(500).json({
        success: false,
        error: 'Embedding generation failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  /**
   * Set analysis model for specific type
   * PUT /api/v1/semantic/model
   */
  public setAnalysisModel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { modelType, modelId } = req.body;

      if (!modelType || !modelId) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: modelType and modelId'
        });
        return;
      }

      logger.info(`Setting analysis model: ${modelType} -> ${modelId}`);

      await this.semanticAnalysisService.setAnalysisModel(modelType, modelId);

      res.json({
        success: true,
        message: `Analysis model updated: ${modelType} -> ${modelId}`
      });

    } catch (error) {
      logger.error('Model update failed:', error);
      res.status(500).json({
        success: false,
        error: 'Model update failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  };

  /**
   * Health check for semantic analysis service
   * GET /api/v1/semantic/health
   */
  public healthCheck = async (req: Request, res: Response): Promise<void> => {
    try {
      res.json({
        success: true,
        data: {
          service: 'semantic-analysis',
          status: 'healthy',
          timestamp: new Date(),
          capabilities: [
            'semantic_analysis',
            'entity_extraction',
            'sentiment_analysis',
            'embedding_generation',
            'intent_classification',
            'emotion_detection',
            'topic_categorization'
          ]
        }
      });
    } catch (error) {
      logger.error('Semantic analysis health check failed:', error);
      res.status(500).json({
        success: false,
        error: 'Health check failed'
      });
    }
  };
}