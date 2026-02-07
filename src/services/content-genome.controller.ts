/**
 * Content Genome Controller
 * Handles HTTP requests for Content Genome operations
 */

import { Request, Response } from 'express';
import { ContentGenomeBuilderService } from './content-genome-builder.service';
import { ContentGenomeStorageService } from './content-genome-storage.service';
import { SemanticAnalysisService } from './semantic-analysis.service';
import { logger } from '@/utils/logger';
import { ProcessedContent } from '@/types/content-processing';
import { GenomeQuery, GenomeUpdate } from '@/types/content-genome';

export class ContentGenomeController {
  private genomeBuilder: ContentGenomeBuilderService;
  private genomeStorage: ContentGenomeStorageService;
  private semanticAnalysis: SemanticAnalysisService;

  constructor() {
    this.genomeBuilder = new ContentGenomeBuilderService();
    this.genomeStorage = new ContentGenomeStorageService();
    this.semanticAnalysis = new SemanticAnalysisService();
  }

  /**
   * Create a Content Genome from processed content
   * POST /api/genome/create
   */
  async createGenome(req: Request, res: Response): Promise<void> {
    try {
      const processedContent: ProcessedContent = req.body;

      if (!processedContent || !processedContent.id) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'ProcessedContent with id is required'
        });
        return;
      }

      logger.info(`Creating Content Genome for content ${processedContent.id}`);

      // Perform semantic analysis
      const semanticAnalysis = await this.semanticAnalysis.analyzeContent(processedContent);

      // Build the genome
      const genome = await this.genomeBuilder.buildGenome(semanticAnalysis);

      // Store the genome
      await this.genomeStorage.storeGenome(genome);

      res.status(201).json({
        success: true,
        genome: {
          id: genome.id,
          contentId: genome.contentId,
          version: genome.version,
          semanticUnitsCount: genome.semanticUnits.length,
          relationshipsCount: genome.relationships.length,
          metadata: genome.metadata
        }
      });
    } catch (error) {
      logger.error('Failed to create Content Genome', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get a Content Genome by ID
   * GET /api/genome/:genomeId
   */
  async getGenome(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const genome = await this.genomeBuilder.getGenome(genomeId);

      if (!genome) {
        res.status(404).json({
          error: 'Not found',
          message: `Content Genome not found: ${genomeId}`
        });
        return;
      }

      res.status(200).json({
        success: true,
        genome
      });
    } catch (error) {
      logger.error('Failed to retrieve Content Genome', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Query Content Genomes
   * POST /api/genome/query
   */
  async queryGenomes(req: Request, res: Response): Promise<void> {
    try {
      const query: GenomeQuery = req.body;

      const result = await this.genomeStorage.queryGenome(query);

      res.status(200).json({
        success: true,
        result
      });
    } catch (error) {
      logger.error('Failed to query Content Genomes', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Update a Content Genome
   * PUT /api/genome/:genomeId
   */
  async updateGenome(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;
      const updates: GenomeUpdate = req.body;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const updatedGenome = await this.genomeBuilder.updateGenome(genomeId, updates);
      await this.genomeStorage.updateGenome(genomeId, updatedGenome);

      res.status(200).json({
        success: true,
        genome: {
          id: updatedGenome.id,
          version: updatedGenome.version,
          updated_at: updatedGenome.updated_at
        }
      });
    } catch (error) {
      logger.error('Failed to update Content Genome', error);
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          error: 'Not found',
          message: error.message
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  /**
   * Optimize a Content Genome
   * POST /api/genome/:genomeId/optimize
   */
  async optimizeGenome(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const result = await this.genomeBuilder.optimizeGenome(genomeId);

      res.status(200).json({
        success: true,
        optimization: result
      });
    } catch (error) {
      logger.error('Failed to optimize Content Genome', error);
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          error: 'Not found',
          message: error.message
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  /**
   * Validate Content Genome integrity
   * POST /api/genome/:genomeId/validate
   */
  async validateGenome(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const report = await this.genomeBuilder.validateGenomeIntegrity(genomeId);

      res.status(200).json({
        success: true,
        validation: report
      });
    } catch (error) {
      logger.error('Failed to validate Content Genome', error);
      
      if (error instanceof Error && error.message.includes('not found')) {
        res.status(404).json({
          error: 'Not found',
          message: error.message
        });
      } else {
        res.status(500).json({
          error: 'Internal server error',
          message: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }
  }

  /**
   * Get version history for a Content Genome
   * GET /api/genome/:genomeId/history
   */
  async getVersionHistory(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const history = await this.genomeBuilder.getVersionHistory(genomeId);

      res.status(200).json({
        success: true,
        history
      });
    } catch (error) {
      logger.error('Failed to retrieve version history', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Find similar genomes
   * POST /api/genome/:genomeId/similar
   */
  async findSimilarGenomes(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;
      const { threshold = 0.7 } = req.body;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      const similar = await this.genomeStorage.findSimilarGenomes(genomeId, threshold);

      res.status(200).json({
        success: true,
        similar
      });
    } catch (error) {
      logger.error('Failed to find similar genomes', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Delete a Content Genome
   * DELETE /api/genome/:genomeId
   */
  async deleteGenome(req: Request, res: Response): Promise<void> {
    try {
      const genomeId = Array.isArray(req.params.genomeId) 
        ? req.params.genomeId[0] 
        : req.params.genomeId;

      if (!genomeId) {
        res.status(400).json({
          error: 'Invalid request',
          message: 'Genome ID is required'
        });
        return;
      }

      await this.genomeStorage.deleteGenome(genomeId);
      const deleted = await this.genomeBuilder.deleteGenome(genomeId);

      if (!deleted) {
        res.status(404).json({
          error: 'Not found',
          message: `Content Genome not found: ${genomeId}`
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Content Genome deleted successfully'
      });
    } catch (error) {
      logger.error('Failed to delete Content Genome', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}
