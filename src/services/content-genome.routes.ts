/**
 * Content Genome Routes
 * Defines API endpoints for Content Genome operations
 */

import { Router } from 'express';
import { ContentGenomeController } from './content-genome.controller';

const router = Router();
const controller = new ContentGenomeController();

/**
 * @route POST /api/genome/create
 * @desc Create a Content Genome from processed content
 * @access Public
 */
router.post('/create', (req, res) => controller.createGenome(req, res));

/**
 * @route GET /api/genome/:genomeId
 * @desc Get a Content Genome by ID
 * @access Public
 */
router.get('/:genomeId', (req, res) => controller.getGenome(req, res));

/**
 * @route POST /api/genome/query
 * @desc Query Content Genomes with filters
 * @access Public
 */
router.post('/query', (req, res) => controller.queryGenomes(req, res));

/**
 * @route PUT /api/genome/:genomeId
 * @desc Update a Content Genome
 * @access Public
 */
router.put('/:genomeId', (req, res) => controller.updateGenome(req, res));

/**
 * @route POST /api/genome/:genomeId/optimize
 * @desc Optimize a Content Genome for better performance
 * @access Public
 */
router.post('/:genomeId/optimize', (req, res) => controller.optimizeGenome(req, res));

/**
 * @route POST /api/genome/:genomeId/validate
 * @desc Validate Content Genome integrity
 * @access Public
 */
router.post('/:genomeId/validate', (req, res) => controller.validateGenome(req, res));

/**
 * @route GET /api/genome/:genomeId/history
 * @desc Get version history for a Content Genome
 * @access Public
 */
router.get('/:genomeId/history', (req, res) => controller.getVersionHistory(req, res));

/**
 * @route POST /api/genome/:genomeId/similar
 * @desc Find similar Content Genomes
 * @access Public
 */
router.post('/:genomeId/similar', (req, res) => controller.findSimilarGenomes(req, res));

/**
 * @route DELETE /api/genome/:genomeId
 * @desc Delete a Content Genome
 * @access Public
 */
router.delete('/:genomeId', (req, res) => controller.deleteGenome(req, res));

export default router;
