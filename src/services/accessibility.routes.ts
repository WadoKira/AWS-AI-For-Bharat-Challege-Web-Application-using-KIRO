/**
 * Accessibility Routes
 * Defines API endpoints for accessibility enhancement operations
 */

import { Router } from 'express';
import { AccessibilityController } from './accessibility.controller';

const router = Router();
const controller = new AccessibilityController();

/**
 * @route POST /api/v1/accessibility/enhance
 * @desc Enhance content with accessibility features
 * @access Public
 */
router.post('/enhance', (req, res) => controller.enhanceAccessibility(req, res));

/**
 * @route POST /api/v1/accessibility/validate
 * @desc Validate accessibility compliance
 * @access Public
 */
router.post('/validate', (req, res) => controller.validateCompliance(req, res));

/**
 * @route POST /api/v1/accessibility/remediation
 * @desc Generate remediation guidance for failed criteria
 * @access Public
 */
router.post('/remediation', (req, res) => controller.generateRemediationGuidance(req, res));

/**
 * @route POST /api/v1/accessibility/optimize-bandwidth
 * @desc Optimize content for low bandwidth consumption
 * @access Public
 */
router.post('/optimize-bandwidth', (req, res) => controller.optimizeForBandwidth(req, res));

export default router;
