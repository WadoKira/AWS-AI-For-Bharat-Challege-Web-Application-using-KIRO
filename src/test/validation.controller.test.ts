/**
 * Unit tests for Validation Controller
 * Tests API endpoints for content quality validation and recommendations
 * 
 * Requirements: 8.4, 8.5
 */

import { Request, Response } from 'express';
import { ValidationController } from '@/services/validation.controller';
import { ValidationService } from '@/services/validation.service';
import { ContentGenomeStorageService } from '@/services/content-genome-storage.service';
import { ContentGenome, SemanticUnit, SemanticRelationship } from '@/types/content-genome';
import { v4 as uuidv4 } from 'uuid';

// Mock dependencies
jest.mock('@/services/validation.service');
jest.mock('@/services/content-genome-storage.service');
jest.mock('@/services/personalization.service');

describe('ValidationController', () => {
  let controller: ValidationController;
  let mockValidationService: jest.Mocked<ValidationService>;
  let mockGenomeStorage: jest.Mocked<ContentGenomeStorageService>;
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Create controller instance
    controller = new ValidationController();

    // Get mocked services
    mockValidationService = (controller as any).validationService;
    mockGenomeStorage = (controller as any).genomeStorage;

    // Setup mock request and response
    mockRequest = {
      params: {},
      body: {},
      query: {},
      headers: {}
    };

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis()
    };
  });

  // Helper function to create test genome
  const createTestGenome = (): ContentGenome => {
    const unit1: SemanticUnit = {
      id: uuidv4(),
      type: 'meaning' as any,
      content: 'Test content',
      meaning: {
        concepts: [{ name: 'test', confidence: 0.9, category: 'general' }],
        intent: { primary: 'inform' as any, confidence: 0.85, indicators: ['test'] },
        emotion: { sentiment: 'neutral' as any, intensity: 0.5, tone: 'professional', urgency: 'low' },
        context: { domain: 'technology', formality: 'formal', audience: 'general' }
      },
      confidence: 0.85,
      position: { start: 0, end: 12, paragraph: 0, sentence: 0 },
      relationships: []
    };

    const relationship: SemanticRelationship = {
      id: uuidv4(),
      sourceUnitId: unit1.id,
      targetUnitId: unit1.id,
      relationshipType: 'semantic_similarity' as any,
      strength: 0.8,
      metadata: {
        confidence: 0.8,
        created_at: new Date(),
        validated: true
      }
    };

    return {
      id: uuidv4(),
      contentId: 'test-content-123',
      semanticUnits: [unit1],
      relationships: [relationship],
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
      metadata: {
        language: 'en',
        word_count: 100,
        complexity_score: 0.75,
        quality_score: 0.85,
        processing_time_ms: 100
      }
    };
  };

  describe('validateGenome', () => {
    it('should validate content genome successfully', async () => {
      const contentId = 'test-content-123';
      const genome = createTestGenome();
      const validationResult = {
        validation_id: uuidv4(),
        content_id: contentId,
        is_valid: true,
        overall_quality_score: 0.85,
        quality_checks: {
          semantic_accuracy: { passed: true, score: 0.85, threshold: 0.75 },
          coherence: { passed: true, score: 0.80, threshold: 0.70 },
          completeness: { passed: true, score: 0.75, threshold: 0.65 },
          readability: { passed: true, score: 0.70, threshold: 0.60 },
          accessibility: { passed: true, score: 0.85, threshold: 0.80 },
          engagement: { passed: true, score: 0.70, threshold: 0.65 }
        },
        issues: [],
        improvement_recommendations: ['Content meets all quality standards'],
        validated_at: new Date()
      };

      mockRequest.params = { contentId };
      mockRequest.body = {};

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [genome],
        total_count: 1,
        query_time_ms: 50
      });

      mockValidationService.validateContentGenome.mockResolvedValue(validationResult);

      await controller.validateGenome(mockRequest as Request, mockResponse as Response);

      expect(mockGenomeStorage.queryGenome).toHaveBeenCalledWith({ contentId });
      expect(mockValidationService.validateContentGenome).toHaveBeenCalledWith(
        contentId,
        genome,
        undefined
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: validationResult,
        metadata: expect.objectContaining({
          timestamp: expect.any(Date),
          processing_time_ms: 50
        })
      });
    });

    it('should return 404 when genome not found', async () => {
      const contentId = 'nonexistent-content';
      mockRequest.params = { contentId };

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [],
        total_count: 0,
        query_time_ms: 10
      });

      await controller.validateGenome(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(404);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'GENOME_NOT_FOUND',
          message: `Content genome not found for ID: ${contentId}`
        }
      });
    });

    it('should handle validation errors', async () => {
      const contentId = 'test-content-123';
      const genome = createTestGenome();
      mockRequest.params = { contentId };

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [genome],
        total_count: 1,
        query_time_ms: 50
      });

      mockValidationService.validateContentGenome.mockRejectedValue(
        new Error('Validation failed')
      );

      await controller.validateGenome(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed'
        }
      });
    });

    it('should accept custom quality standards', async () => {
      const contentId = 'test-content-123';
      const genome = createTestGenome();
      const customStandards = {
        min_semantic_accuracy: 0.90,
        min_coherence_score: 0.85
      };

      mockRequest.params = { contentId };
      mockRequest.body = { quality_standards: customStandards };

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [genome],
        total_count: 1,
        query_time_ms: 50
      });

      mockValidationService.validateContentGenome.mockResolvedValue({
        validation_id: uuidv4(),
        content_id: contentId,
        is_valid: false,
        overall_quality_score: 0.75,
        quality_checks: {
          semantic_accuracy: { passed: false, score: 0.85, threshold: 0.90 },
          coherence: { passed: false, score: 0.80, threshold: 0.85 },
          completeness: { passed: true, score: 0.75, threshold: 0.65 },
          readability: { passed: true, score: 0.70, threshold: 0.60 },
          accessibility: { passed: true, score: 0.85, threshold: 0.80 },
          engagement: { passed: true, score: 0.70, threshold: 0.65 }
        },
        issues: [
          {
            type: 'error',
            category: 'semantic_accuracy',
            message: 'Semantic accuracy below threshold',
            severity: 'high',
            recommendation: 'Improve concept extraction'
          }
        ],
        improvement_recommendations: ['Improve semantic analysis'],
        validated_at: new Date()
      });

      await controller.validateGenome(mockRequest as Request, mockResponse as Response);

      expect(mockValidationService.validateContentGenome).toHaveBeenCalledWith(
        contentId,
        genome,
        customStandards
      );
      expect(mockResponse.status).toHaveBeenCalledWith(200);
    });
  });

  describe('getQualityStandards', () => {
    it('should return default quality standards', async () => {
      await controller.getQualityStandards(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: {
          standards: {
            min_semantic_accuracy: 0.75,
            min_coherence_score: 0.70,
            min_completeness_score: 0.65,
            min_readability_score: 0.60,
            min_accessibility_score: 0.80,
            min_engagement_score: 0.65
          },
          description: 'Default quality standards for content validation',
          customizable: true
        },
        metadata: expect.objectContaining({
          timestamp: expect.any(Date)
        })
      });
    });
  });

  describe('batchValidate', () => {
    it('should validate multiple content items', async () => {
      const contentIds = ['content-1', 'content-2', 'content-3'];
      const genome1 = createTestGenome();
      const genome2 = createTestGenome();
      const genome3 = createTestGenome();

      mockRequest.body = { content_ids: contentIds };

      mockGenomeStorage.queryGenome
        .mockResolvedValueOnce({
          genomes: [genome1],
          total_count: 1,
          query_time_ms: 50
        })
        .mockResolvedValueOnce({
          genomes: [genome2],
          total_count: 1,
          query_time_ms: 50
        })
        .mockResolvedValueOnce({
          genomes: [genome3],
          total_count: 1,
          query_time_ms: 50
        });

      mockValidationService.validateContentGenome
        .mockResolvedValueOnce({
          validation_id: uuidv4(),
          content_id: 'content-1',
          is_valid: true,
          overall_quality_score: 0.85,
          quality_checks: {} as any,
          issues: [],
          improvement_recommendations: [],
          validated_at: new Date()
        })
        .mockResolvedValueOnce({
          validation_id: uuidv4(),
          content_id: 'content-2',
          is_valid: false,
          overall_quality_score: 0.65,
          quality_checks: {} as any,
          issues: [],
          improvement_recommendations: [],
          validated_at: new Date()
        })
        .mockResolvedValueOnce({
          validation_id: uuidv4(),
          content_id: 'content-3',
          is_valid: true,
          overall_quality_score: 0.90,
          quality_checks: {} as any,
          issues: [],
          improvement_recommendations: [],
          validated_at: new Date()
        });

      await controller.batchValidate(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: {
          validations: expect.arrayContaining([
            expect.objectContaining({ content_id: 'content-1', is_valid: true }),
            expect.objectContaining({ content_id: 'content-2', is_valid: false }),
            expect.objectContaining({ content_id: 'content-3', is_valid: true })
          ]),
          summary: {
            total: 3,
            validated: 3,
            errors: 0,
            valid_count: 2,
            invalid_count: 1
          },
          errors: undefined
        },
        metadata: expect.any(Object)
      });
    });

    it('should return 400 for invalid request', async () => {
      mockRequest.body = { content_ids: [] };

      await controller.batchValidate(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'content_ids must be a non-empty array'
        }
      });
    });

    it('should handle partial failures in batch validation', async () => {
      const contentIds = ['content-1', 'content-2'];
      const genome1 = createTestGenome();

      mockRequest.body = { content_ids: contentIds };

      mockGenomeStorage.queryGenome
        .mockResolvedValueOnce({
          genomes: [genome1],
          total_count: 1,
          query_time_ms: 50
        })
        .mockResolvedValueOnce({
          genomes: [],
          total_count: 0,
          query_time_ms: 10
        });

      mockValidationService.validateContentGenome.mockResolvedValueOnce({
        validation_id: uuidv4(),
        content_id: 'content-1',
        is_valid: true,
        overall_quality_score: 0.85,
        quality_checks: {} as any,
        issues: [],
        improvement_recommendations: [],
        validated_at: new Date()
      });

      await controller.batchValidate(mockRequest as Request, mockResponse as Response);

      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: true,
        data: {
          validations: expect.arrayContaining([
            expect.objectContaining({ content_id: 'content-1' })
          ]),
          summary: {
            total: 2,
            validated: 1,
            errors: 1,
            valid_count: 1,
            invalid_count: 0
          },
          errors: [
            {
              content_id: 'content-2',
              error: 'Genome not found'
            }
          ]
        },
        metadata: expect.any(Object)
      });
    });
  });

  describe('validatePersonalizedContent', () => {
    it('should return 400 when personalization_id is missing', async () => {
      mockRequest.params = { contentId: 'test-content' };
      mockRequest.body = {};

      await controller.validatePersonalizedContent(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'MISSING_PARAMETER',
          message: 'personalization_id is required in request body'
        }
      });
    });

    it('should return 404 when genome not found', async () => {
      mockRequest.params = { contentId: 'nonexistent' };
      mockRequest.body = { personalization_id: 'pers-123' };

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [],
        total_count: 0,
        query_time_ms: 10
      });

      await controller.validatePersonalizedContent(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(404);
    });

    it('should return 501 for not implemented personalization storage', async () => {
      const genome = createTestGenome();
      mockRequest.params = { contentId: 'test-content' };
      mockRequest.body = { personalization_id: 'pers-123' };

      mockGenomeStorage.queryGenome.mockResolvedValue({
        genomes: [genome],
        total_count: 1,
        query_time_ms: 50
      });

      await controller.validatePersonalizedContent(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(501);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Personalized content validation requires integration with personalization storage'
        }
      });
    });
  });

  describe('getValidationReport', () => {
    it('should return 501 for not implemented report retrieval', async () => {
      mockRequest.params = { validationId: 'val-123' };

      await controller.getValidationReport(
        mockRequest as Request,
        mockResponse as Response
      );

      expect(mockResponse.status).toHaveBeenCalledWith(501);
      expect(mockResponse.json).toHaveBeenCalledWith({
        success: false,
        error: {
          code: 'NOT_IMPLEMENTED',
          message: 'Validation report retrieval requires integration with validation storage'
        }
      });
    });
  });
});
