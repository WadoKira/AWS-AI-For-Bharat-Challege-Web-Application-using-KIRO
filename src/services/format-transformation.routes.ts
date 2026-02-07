/**
 * Format Transformation Routes
 * Defines API endpoints for content transformation operations
 */

import { Router } from 'express';
import { FormatTransformationController } from './format-transformation.controller';

const router = Router();
const controller = new FormatTransformationController();

/**
 * @route   POST /api/v1/transformation/transform
 * @desc    Transform content to target format (audio, video, interactive)
 * @access  Public
 */
router.post('/transform', controller.transformFormat);

/**
 * @route   POST /api/v1/transformation/summarize
 * @desc    Generate summary of content
 * @access  Public
 */
router.post('/summarize', controller.generateSummary);

/**
 * @route   POST /api/v1/transformation/translate
 * @desc    Translate content to target language
 * @access  Public
 */
router.post('/translate', controller.translateContent);

/**
 * @route   POST /api/v1/transformation/model
 * @desc    Set transformation model for specific format
 * @access  Public
 */
router.post('/model', controller.setTransformationModel);

/**
 * @route   GET /api/v1/transformation/formats
 * @desc    Get supported formats, summary types, and languages
 * @access  Public
 */
router.get('/formats', controller.getSupportedFormats);

export default router;
