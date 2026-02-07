/**
 * Accessibility Controller
 * Handles HTTP requests for accessibility enhancement operations
 */

import { Request, Response } from 'express';
import { AccessibilityService } from './accessibility.service';
import { logger } from '@/utils/logger';
import { TransformedContent } from '@/types/transformation';
import { AccessibleContent } from '@/types/accessibility';

export class AccessibilityController {
  private accessibilityService: AccessibilityService;

  constructor() {
    this.accessibilityService = new AccessibilityService();
  }

  /**
   * Enhance content with accessibility features
   * POST /api/v1/accessibility/enhance
   */
  async enhanceAccessibility(req: Request, res: Response): Promise<void> {
    try {
      const transformedContent: TransformedContent = req.body;

      if (!transformedContent || !transformedContent.id) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'TransformedContent with id is required'
        });
        return;
      }

      logger.info(`Enhancing accessibility for content ${transformedContent.id}`);

      const accessibleContent = await this.accessibilityService.enhanceAccessibility(
        transformedContent
      );

      res.status(200).json({
        success: true,
        data: accessibleContent
      });

    } catch (error) {
      logger.error('Accessibility enhancement failed:', error);
      res.status(500).json({
        error: 'Accessibility enhancement failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Validate accessibility compliance
   * POST /api/v1/accessibility/validate
   */
  async validateCompliance(req: Request, res: Response): Promise<void> {
    try {
      const accessibleContent: AccessibleContent = req.body;

      if (!accessibleContent || !accessibleContent.id) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'AccessibleContent with id is required'
        });
        return;
      }

      logger.info(`Validating compliance for content ${accessibleContent.id}`);

      const complianceReport = await this.accessibilityService.validateCompliance(
        accessibleContent
      );

      res.status(200).json({
        success: true,
        data: complianceReport
      });

    } catch (error) {
      logger.error('Compliance validation failed:', error);
      res.status(500).json({
        error: 'Compliance validation failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Generate remediation guidance
   * POST /api/v1/accessibility/remediation
   */
  async generateRemediationGuidance(req: Request, res: Response): Promise<void> {
    try {
      const { report } = req.body;

      if (!report) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'AccessibilityReport is required'
        });
        return;
      }

      logger.info('Generating remediation guidance');

      const guidance = await this.accessibilityService.generateRemediationGuidance(report);

      res.status(200).json({
        success: true,
        data: guidance
      });

    } catch (error) {
      logger.error('Remediation guidance generation failed:', error);
      res.status(500).json({
        error: 'Remediation guidance generation failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Optimize content for bandwidth
   * POST /api/v1/accessibility/optimize-bandwidth
   */
  async optimizeForBandwidth(req: Request, res: Response): Promise<void> {
    try {
      const accessibleContent: AccessibleContent = req.body;

      if (!accessibleContent || !accessibleContent.id) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'AccessibleContent with id is required'
        });
        return;
      }

      logger.info(`Optimizing bandwidth for content ${accessibleContent.id}`);

      const optimizedContent = await this.accessibilityService.optimizeForBandwidth(
        accessibleContent
      );

      res.status(200).json({
        success: true,
        data: optimizedContent
      });

    } catch (error) {
      logger.error('Bandwidth optimization failed:', error);
      res.status(500).json({
        error: 'Bandwidth optimization failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
