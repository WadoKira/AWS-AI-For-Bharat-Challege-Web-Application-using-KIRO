/**
 * Personalization Routes
 * Defines API endpoints for content personalization
 */

import { Router } from 'express';
import * as personalizationController from './personalization.controller';

const router = Router();

/**
 * POST /api/personalization/personalize
 * Personalizes content based on audience profile
 * 
 * Request body:
 * {
 *   genomeId: string,
 *   profile: PersonalizationProfile
 * }
 */
router.post('/personalize', personalizationController.personalizeContent);

/**
 * POST /api/personalization/recommendations
 * Generates personalization recommendations for content
 * 
 * Request body:
 * {
 *   genomeId: string
 * }
 */
router.post('/recommendations', personalizationController.getRecommendations);

/**
 * POST /api/personalization/validate
 * Validates personalized content
 * 
 * Request body:
 * {
 *   personalizedContent: PersonalizedContent
 * }
 */
router.post('/validate', personalizationController.validatePersonalization);

export default router;
