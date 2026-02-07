/**
 * Preview Controller
 * Handles HTTP requests for content preview and validation
 */

import { Request, Response } from 'express';
import { PreviewService } from './preview.service';
import { ContentGenomeStorageService } from './content-genome-storage.service';
import { PersonalizationService } from './personalization.service';
import { logger } from '../utils/logger';
import { ContentFormat } from '../types/content-processing';

export class PreviewController {
  private previewService: PreviewService;
  private genomeStorage: ContentGenomeStorageService;

  constructor() {
    this.previewService = new PreviewService();
    this.genomeStorage = new ContentGenomeStorageService();
  }

  /**
   * Get content preview
   * GET /api/preview/:contentId
   */
  async getPreview(req: Request, res: Response): Promise<void> {
    try {
      const { contentId } = req.params;
      const { format, preview_length, include_metadata } = req.query;

      logger.info(`Preview request for content ${contentId}`);

      // Validate format
      const contentFormat = (format as string)?.toUpperCase() as ContentFormat;
      if (format && !Object.values(ContentFormat).includes(contentFormat)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_FORMAT',
            message: `Invalid format: ${format}. Supported formats: ${Object.values(ContentFormat).join(', ')}`
          }
        });
        return;
      }

      // For this implementation, we'll need to retrieve the content
      // In a real system, this would fetch from storage
      // For now, return a mock response structure
      res.status(501).json({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Preview retrieval requires integration with content storage'
        }
      });
    } catch (error) {
      logger.error('Error getting preview:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'PREVIEW_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Get semantic metrics
   * GET /api/preview/:contentId/semantic-metrics
   */
  async getSemanticMetrics(req: Request, res: Response): Promise<void> {
    try {
      const contentId = Array.isArray(req.params.contentId) 
        ? req.params.contentId[0] 
        : req.params.contentId;

      logger.info(`Semantic metrics request for content ${contentId}`);

      // Retrieve genome from storage using query
      const queryResult = await this.genomeStorage.queryGenome({ contentId });

      if (!queryResult || queryResult.genomes.length === 0) {
        res.status(404).json({
          success: false,
          error: {
            code: 'GENOME_NOT_FOUND',
            message: `Content genome not found for ID: ${contentId}`
          }
        });
        return;
      }

      const genome = queryResult.genomes[0];

      // Calculate semantic metrics
      const metrics = await this.previewService.getSemanticMetrics(contentId, genome);

      res.status(200).json({
        success: true,
        data: metrics,
        metadata: {
          timestamp: new Date(),
          request_id: req.headers['x-request-id'] || 'unknown',
          processing_time_ms: queryResult.query_time_ms
        }
      });
    } catch (error) {
      logger.error('Error getting semantic metrics:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'METRICS_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Get personalization scores
   * GET /api/preview/:contentId/personalization-scores
   */
  async getPersonalizationScores(req: Request, res: Response): Promise<void> {
    try {
      const { contentId } = req.params;
      const { personalization_id } = req.query;

      logger.info(`Personalization scores request for content ${contentId}`);

      if (!personalization_id) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_PARAMETER',
            message: 'personalization_id query parameter is required'
          }
        });
        return;
      }

      // In a real implementation, retrieve personalized content and original genome
      // For now, return structure
      res.status(501).json({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Personalization scores require integration with personalization storage'
        }
      });
    } catch (error) {
      logger.error('Error getting personalization scores:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'SCORES_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Compare content versions
   * POST /api/preview/compare
   */
  async compareVersions(req: Request, res: Response): Promise<void> {
    try {
      const { content_ids } = req.body;

      if (!content_ids || !Array.isArray(content_ids) || content_ids.length < 2) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'content_ids must be an array with at least 2 content IDs'
          }
        });
        return;
      }

      logger.info(`Comparing ${content_ids.length} content versions`);

      // Retrieve all content versions
      const contents = [];
      for (const id of content_ids) {
        const queryResult = await this.genomeStorage.queryGenome({ contentId: id });
        if (queryResult && queryResult.genomes.length > 0) {
          contents.push({ id, genome: queryResult.genomes[0] });
        }
      }

      if (contents.length < 2) {
        res.status(404).json({
          success: false,
          error: {
            code: 'INSUFFICIENT_CONTENT',
            message: 'At least 2 valid content items required for comparison'
          }
        });
        return;
      }

      // Perform comparison
      const comparison = await this.previewService.compareVersions(content_ids, contents);

      res.status(200).json({
        success: true,
        data: comparison,
        metadata: {
          timestamp: new Date(),
          request_id: req.headers['x-request-id'] || 'unknown',
          processing_time_ms: 0
        }
      });
    } catch (error) {
      logger.error('Error comparing versions:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'COMPARISON_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }
}
