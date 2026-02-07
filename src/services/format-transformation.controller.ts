/**
 * Format Transformation Controller
 * Handles HTTP requests for content transformation operations
 */

import { Request, Response } from 'express';
import { FormatTransformationService } from './format-transformation.service';
import { ContentFormat, LanguageCode } from '@/types/content-processing';
import { SummaryType } from '@/types/transformation';
import { logger } from '@/utils/logger';

export class FormatTransformationController {
  private transformationService: FormatTransformationService;

  constructor() {
    this.transformationService = new FormatTransformationService();
  }

  /**
   * Transform content to target format
   * POST /api/v1/transformation/transform
   */
  transformFormat = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content, targetFormat, parameters } = req.body;

      if (!content || !targetFormat) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: content and targetFormat'
        });
        return;
      }

      // Validate target format
      if (!Object.values(ContentFormat).includes(targetFormat)) {
        res.status(400).json({
          success: false,
          error: `Invalid target format. Must be one of: ${Object.values(ContentFormat).join(', ')}`
        });
        return;
      }

      const result = await this.transformationService.transformFormat(
        content,
        targetFormat,
        parameters
      );

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Error in transformFormat:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Transformation failed'
      });
    }
  };

  /**
   * Generate summary of content
   * POST /api/v1/transformation/summarize
   */
  generateSummary = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content, summaryType } = req.body;

      if (!content || !summaryType) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: content and summaryType'
        });
        return;
      }

      // Validate summary type
      if (!Object.values(SummaryType).includes(summaryType)) {
        res.status(400).json({
          success: false,
          error: `Invalid summary type. Must be one of: ${Object.values(SummaryType).join(', ')}`
        });
        return;
      }

      const result = await this.transformationService.generateSummary(
        content,
        summaryType
      );

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Error in generateSummary:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Summary generation failed'
      });
    }
  };

  /**
   * Translate content to target language
   * POST /api/v1/transformation/translate
   */
  translateContent = async (req: Request, res: Response): Promise<void> => {
    try {
      const { content, targetLanguage, parameters } = req.body;

      if (!content || !targetLanguage) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: content and targetLanguage'
        });
        return;
      }

      // Validate language code
      if (!Object.values(LanguageCode).includes(targetLanguage)) {
        res.status(400).json({
          success: false,
          error: `Invalid language code. Must be one of: ${Object.values(LanguageCode).join(', ')}`
        });
        return;
      }

      const result = await this.transformationService.translateContent(
        content,
        targetLanguage,
        parameters
      );

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Error in translateContent:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Translation failed'
      });
    }
  };

  /**
   * Set transformation model for specific format
   * POST /api/v1/transformation/model
   */
  setTransformationModel = async (req: Request, res: Response): Promise<void> => {
    try {
      const { formatType, modelId } = req.body;

      if (!formatType || !modelId) {
        res.status(400).json({
          success: false,
          error: 'Missing required fields: formatType and modelId'
        });
        return;
      }

      // Validate format type
      if (!Object.values(ContentFormat).includes(formatType)) {
        res.status(400).json({
          success: false,
          error: `Invalid format type. Must be one of: ${Object.values(ContentFormat).join(', ')}`
        });
        return;
      }

      await this.transformationService.setTransformationModel(formatType, modelId);

      res.status(200).json({
        success: true,
        message: `Transformation model for ${formatType} set to ${modelId}`
      });
    } catch (error) {
      logger.error('Error in setTransformationModel:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to set transformation model'
      });
    }
  };

  /**
   * Get supported formats
   * GET /api/v1/transformation/formats
   */
  getSupportedFormats = async (req: Request, res: Response): Promise<void> => {
    try {
      res.status(200).json({
        success: true,
        data: {
          formats: Object.values(ContentFormat),
          summaryTypes: Object.values(SummaryType),
          languages: Object.values(LanguageCode)
        }
      });
    } catch (error) {
      logger.error('Error in getSupportedFormats:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to retrieve supported formats'
      });
    }
  };
}
