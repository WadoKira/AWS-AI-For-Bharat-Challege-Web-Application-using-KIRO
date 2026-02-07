/**
 * Preview Routes
 * API routes for content preview and validation
 */

import { Router } from 'express';
import { PreviewController } from './preview.controller';

const router = Router();
const previewController = new PreviewController();

/**
 * @route GET /api/preview/:contentId
 * @desc Get content preview for a specific format
 * @query format - Content format (text, audio, video, etc.)
 * @query preview_length - Optional preview length
 * @query include_metadata - Optional flag to include metadata
 */
router.get('/:contentId', (req, res) => previewController.getPreview(req, res));

/**
 * @route GET /api/preview/:contentId/semantic-metrics
 * @desc Get semantic accuracy metrics for content
 */
router.get('/:contentId/semantic-metrics', (req, res) => 
  previewController.getSemanticMetrics(req, res)
);

/**
 * @route GET /api/preview/:contentId/personalization-scores
 * @desc Get personalization effectiveness scores
 * @query personalization_id - ID of the personalization to score
 */
router.get('/:contentId/personalization-scores', (req, res) => 
  previewController.getPersonalizationScores(req, res)
);

/**
 * @route POST /api/preview/compare
 * @desc Compare multiple content versions
 * @body content_ids - Array of content IDs to compare
 */
router.post('/compare', (req, res) => previewController.compareVersions(req, res));

export default router;
