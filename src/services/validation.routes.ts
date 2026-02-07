/**
 * Validation Routes
 * API routes for content quality validation and recommendations
 * 
 * Requirements: 8.4, 8.5
 */

import { Router } from 'express';
import { ValidationController } from './validation.controller';

const router = Router();
const validationController = new ValidationController();

/**
 * @route POST /api/validation/genome/:contentId
 * @desc Validate content genome against quality standards
 * @body quality_standards - Optional custom quality standards
 */
router.post('/genome/:contentId', (req, res) => 
  validationController.validateGenome(req, res)
);

/**
 * @route POST /api/validation/personalized/:contentId
 * @desc Validate personalized content
 * @body personalization_id - ID of the personalization to validate
 * @body quality_standards - Optional custom quality standards
 */
router.post('/personalized/:contentId', (req, res) => 
  validationController.validatePersonalizedContent(req, res)
);

/**
 * @route GET /api/validation/standards
 * @desc Get default quality standards
 */
router.get('/standards', (req, res) => 
  validationController.getQualityStandards(req, res)
);

/**
 * @route POST /api/validation/batch
 * @desc Batch validate multiple content items
 * @body content_ids - Array of content IDs to validate
 * @body quality_standards - Optional custom quality standards
 */
router.post('/batch', (req, res) => 
  validationController.batchValidate(req, res)
);

/**
 * @route GET /api/validation/report/:validationId
 * @desc Get detailed validation report with recommendations
 */
router.get('/report/:validationId', (req, res) => 
  validationController.getValidationReport(req, res)
);

export default router;
