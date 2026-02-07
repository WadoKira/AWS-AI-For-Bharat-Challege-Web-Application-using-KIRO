/**
 * Validation Controller
 * Handles HTTP requests for content quality validation and recommendations
 * 
 * Requirements: 8.4, 8.5
 */

import { Request, Response } from 'express';
import { ValidationService } from './validation.service';
import { ContentGenomeStorageService } from './content-genome-storage.service';
import { PersonalizationService } from './personalization.service';
import { logger } from '../utils/logger';

export class ValidationController {
  private validationService: ValidationService;
  private genomeStorage: ContentGenomeStorageService;
  private personalizationService: PersonalizationService;

  constructor() {
    this.validationService = new ValidationService();
    this.genomeStorage = new ContentGenomeStorageService();
    this.personalizationService = new PersonalizationService();
  }

  /**
   * Validate content genome against quality standards
   * POST /api/validation/genome/:contentId
   */
  async validateGenome(req: Request, res: Response): Promise<void> {
    try {
      const contentId = Array.isArray(req.params.contentId) 
        ? req.params.contentId[0] 
        : req.params.contentId;
      const { quality_standards } = req.body;

      logger.info(`Validation request for content genome ${contentId}`);

      // Retrieve genome from storage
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

      // Validate genome
      const validation = await this.validationService.validateContentGenome(
        contentId,
        genome,
        quality_standards
      );

      res.status(200).json({
        success: true,
        data: validation,
        metadata: {
          timestamp: new Date(),
          request_id: req.headers['x-request-id'] || 'unknown',
          processing_time_ms: queryResult.query_time_ms
        }
      });
    } catch (error) {
      logger.error('Error validating genome:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Validate personalized content
   * POST /api/validation/personalized/:contentId
   */
  async validatePersonalizedContent(req: Request, res: Response): Promise<void> {
    try {
      const contentId = Array.isArray(req.params.contentId) 
        ? req.params.contentId[0] 
        : req.params.contentId;
      const { personalization_id, quality_standards } = req.body;

      if (!personalization_id) {
        res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_PARAMETER',
            message: 'personalization_id is required in request body'
          }
        });
        return;
      }

      logger.info(`Validation request for personalized content ${contentId}, personalization ${personalization_id}`);

      // Retrieve original genome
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

      const originalGenome = queryResult.genomes[0];

      // In a real implementation, retrieve personalized content from storage
      // For now, we'll return an error indicating this needs integration
      res.status(501).json({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Personalized content validation requires integration with personalization storage'
        }
      });
    } catch (error) {
      logger.error('Error validating personalized content:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Get quality standards
   * GET /api/validation/standards
   */
  async getQualityStandards(req: Request, res: Response): Promise<void> {
    try {
      logger.info('Quality standards request');

      // Return default quality standards
      const standards = {
        min_semantic_accuracy: 0.75,
        min_coherence_score: 0.70,
        min_completeness_score: 0.65,
        min_readability_score: 0.60,
        min_accessibility_score: 0.80,
        min_engagement_score: 0.65
      };

      res.status(200).json({
        success: true,
        data: {
          standards,
          description: 'Default quality standards for content validation',
          customizable: true
        },
        metadata: {
          timestamp: new Date(),
          request_id: req.headers['x-request-id'] || 'unknown'
        }
      });
    } catch (error) {
      logger.error('Error getting quality standards:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'STANDARDS_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Batch validate multiple content items
   * POST /api/validation/batch
   */
  async batchValidate(req: Request, res: Response): Promise<void> {
    try {
      const { content_ids, quality_standards } = req.body;

      if (!content_ids || !Array.isArray(content_ids) || content_ids.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_REQUEST',
            message: 'content_ids must be a non-empty array'
          }
        });
        return;
      }

      logger.info(`Batch validation request for ${content_ids.length} content items`);

      const validations = [];
      const errors = [];

      for (const contentId of content_ids) {
        try {
          // Retrieve genome
          const queryResult = await this.genomeStorage.queryGenome({ contentId });

          if (!queryResult || queryResult.genomes.length === 0) {
            errors.push({
              content_id: contentId,
              error: 'Genome not found'
            });
            continue;
          }

          const genome = queryResult.genomes[0];

          // Validate
          const validation = await this.validationService.validateContentGenome(
            contentId,
            genome,
            quality_standards
          );

          validations.push(validation);
        } catch (error) {
          errors.push({
            content_id: contentId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        }
      }

      res.status(200).json({
        success: true,
        data: {
          validations,
          summary: {
            total: content_ids.length,
            validated: validations.length,
            errors: errors.length,
            valid_count: validations.filter(v => v.is_valid).length,
            invalid_count: validations.filter(v => !v.is_valid).length
          },
          errors: errors.length > 0 ? errors : undefined
        },
        metadata: {
          timestamp: new Date(),
          request_id: req.headers['x-request-id'] || 'unknown'
        }
      });
    } catch (error) {
      logger.error('Error in batch validation:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'BATCH_VALIDATION_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }

  /**
   * Get validation report with detailed recommendations
   * GET /api/validation/report/:validationId
   */
  async getValidationReport(req: Request, res: Response): Promise<void> {
    try {
      const { validationId } = req.params;

      logger.info(`Validation report request for ${validationId}`);

      // In a real implementation, retrieve validation from storage
      // For now, return structure
      res.status(501).json({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Validation report retrieval requires integration with validation storage'
        }
      });
    } catch (error) {
      logger.error('Error getting validation report:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'REPORT_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
  }
}
