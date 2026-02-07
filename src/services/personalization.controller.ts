/**
 * Personalization Controller
 * Handles HTTP requests for content personalization
 */

import { Request, Response } from 'express';
import personalizationService from './personalization.service';
import { ContentGenomeQueryService } from './content-genome-query.service';
import { PersonalizationProfile } from '../types/personalization';
import { logger } from '../utils/logger';

const genomeQueryService = new ContentGenomeQueryService();

/**
 * Personalizes content based on audience profile
 * POST /api/personalization/personalize
 */
export async function personalizeContent(req: Request, res: Response): Promise<void> {
  try {
    const { genomeId, profile } = req.body;

    // Validate input
    if (!genomeId || !profile) {
      res.status(400).json({
        error: 'Missing required fields',
        message: 'Both genomeId and profile are required'
      });
      return;
    }

    // Validate profile structure
    if (!profile.id || !profile.demographics || !profile.language_preferences || !profile.complexity_preference) {
      res.status(400).json({
        error: 'Invalid profile',
        message: 'Profile must include id, demographics, language_preferences, and complexity_preference'
      });
      return;
    }

    // Retrieve the content genome
    const genome = await genomeQueryService.getGenomeById(genomeId);
    if (!genome) {
      res.status(404).json({
        error: 'Genome not found',
        message: `No genome found with id: ${genomeId}`
      });
      return;
    }

    // Personalize the content
    const personalizedContent = await personalizationService.personalizeContent(genome, profile as PersonalizationProfile);

    res.status(200).json({
      success: true,
      data: personalizedContent
    });
  } catch (error) {
    logger.error('Error in personalizeContent controller:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Generates personalization recommendations
 * POST /api/personalization/recommendations
 */
export async function getRecommendations(req: Request, res: Response): Promise<void> {
  try {
    const { genomeId } = req.body;

    if (!genomeId) {
      res.status(400).json({
        error: 'Missing required field',
        message: 'genomeId is required'
      });
      return;
    }

    // Retrieve the content genome
    const genome = await genomeQueryService.getGenomeById(genomeId);
    if (!genome) {
      res.status(404).json({
        error: 'Genome not found',
        message: `No genome found with id: ${genomeId}`
      });
      return;
    }

    // Generate recommendations
    const recommendations = await personalizationService.generateRecommendations(genome);

    res.status(200).json({
      success: true,
      data: recommendations
    });
  } catch (error) {
    logger.error('Error in getRecommendations controller:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

/**
 * Validates personalized content
 * POST /api/personalization/validate
 */
export async function validatePersonalization(req: Request, res: Response): Promise<void> {
  try {
    const { personalizedContent } = req.body;

    if (!personalizedContent) {
      res.status(400).json({
        error: 'Missing required field',
        message: 'personalizedContent is required'
      });
      return;
    }

    // Validate the personalized content
    const validation = await personalizationService.validatePersonalization(personalizedContent);

    res.status(200).json({
      success: true,
      data: validation
    });
  } catch (error) {
    logger.error('Error in validatePersonalization controller:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}
