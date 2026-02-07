/**
 * Language Detection API Routes
 * Provides REST endpoints for language detection services
 */

import { Router, Request, Response } from 'express';
import { languageDetectionService } from './language-detection.service';
import { languageDetectionCacheService } from './language-detection-cache.service';
import { ApiResponse } from '@/types/api-contracts';
import { LanguageCode } from '@/types/content-processing';
import { logger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * POST /detect
 * Detect the primary language of text content
 */
router.post('/detect', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { content } = req.body;

    // Validate request
    if (!content || typeof content !== 'string') {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Content must be provided as a non-empty string',
          details: { received_type: typeof content }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Perform language detection
    const result = await languageDetectionService.detectLanguage(content);

    const response: ApiResponse = {
      success: true,
      data: result,
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Language detection request completed', {
      requestId,
      primaryLanguage: result.primaryLanguage,
      confidence: result.confidence,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Language detection request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'DETECTION_FAILED',
        message: 'Language detection failed due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * POST /detect-multiple
 * Detect multiple languages in mixed-language content
 */
router.post('/detect-multiple', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { content } = req.body;

    // Validate request
    if (!content || typeof content !== 'string') {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Content must be provided as a non-empty string',
          details: { received_type: typeof content }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Perform multi-language detection
    const result = await languageDetectionService.detectMultipleLanguages(content);

    const response: ApiResponse = {
      success: true,
      data: result,
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Multi-language detection request completed', {
      requestId,
      languagesDetected: result.languages.length,
      dominantLanguage: result.dominantLanguage,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Multi-language detection request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'MULTI_DETECTION_FAILED',
        message: 'Multi-language detection failed due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * POST /confidence
 * Get confidence score for a specific language hypothesis
 */
router.post('/confidence', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { content, language } = req.body;

    // Validate request
    if (!content || typeof content !== 'string') {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Content must be provided as a non-empty string',
          details: { received_content_type: typeof content }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    if (!language || !Object.values(LanguageCode).includes(language)) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_LANGUAGE',
          message: 'Language must be a valid language code',
          details: { 
            received_language: language,
            valid_languages: Object.values(LanguageCode)
          }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Get confidence score
    const confidence = await languageDetectionService.getDetectionConfidence(content, language);

    const response: ApiResponse = {
      success: true,
      data: {
        language,
        confidence,
        content_length: content.length,
        calculated_at: new Date()
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Language confidence request completed', {
      requestId,
      language,
      confidence,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Language confidence request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'CONFIDENCE_CALCULATION_FAILED',
        message: 'Confidence calculation failed due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * POST /model
 * Set custom language detection model
 */
router.post('/model', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { modelId } = req.body;

    // Validate request
    if (!modelId || typeof modelId !== 'string') {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_MODEL_ID',
          message: 'Model ID must be provided as a non-empty string',
          details: { received_type: typeof modelId }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Set custom model
    await languageDetectionService.setCustomModel(modelId);

    const response: ApiResponse = {
      success: true,
      data: {
        modelId,
        set_at: new Date(),
        message: 'Custom model preference stored successfully'
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Custom model set successfully', {
      requestId,
      modelId,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Set custom model request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'MODEL_SET_FAILED',
        message: 'Failed to set custom model due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * GET /health
 * Health check endpoint for language detection service
 */
router.get('/health', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    // Test basic functionality with a simple detection
    const testResult = await languageDetectionService.detectLanguage('Hello world');
    
    const response: ApiResponse = {
      success: true,
      data: {
        service: 'language-detection',
        status: 'healthy',
        test_detection: {
          language: testResult.primaryLanguage,
          confidence: testResult.confidence
        },
        supported_languages: Object.values(LanguageCode),
        features: [
          'single_language_detection',
          'multi_language_detection',
          'confidence_scoring',
          'custom_model_support',
          'batch_processing',
          'caching'
        ]
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Language detection health check failed', {
      requestId,
      error: errorMessage
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'HEALTH_CHECK_FAILED',
        message: 'Language detection service health check failed',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(503).json(response);
  }
});

/**
 * POST /batch/detect
 * Batch process multiple content items for language detection
 */
router.post('/batch/detect', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { items, options = {} } = req.body;

    // Validate request
    if (!items || !Array.isArray(items)) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Items must be provided as an array',
          details: { received_type: typeof items }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Validate each item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.id || !item.content || typeof item.content !== 'string') {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'INVALID_ITEM',
            message: `Item at index ${i} must have 'id' and 'content' (string) properties`,
            details: { item_index: i, item }
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        return res.status(400).json(response);
      }
    }

    // Limit batch size
    if (items.length > 100) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'BATCH_TOO_LARGE',
          message: 'Batch size cannot exceed 100 items',
          details: { received_count: items.length, max_allowed: 100 }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Process batch
    const results = await languageDetectionService.detectLanguageBatch(items, options);

    const response: ApiResponse = {
      success: true,
      data: {
        results,
        summary: {
          total_items: items.length,
          successful_items: results.filter(r => !r.error).length,
          failed_items: results.filter(r => r.error).length,
          processing_options: options
        }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Batch language detection request completed', {
      requestId,
      totalItems: items.length,
      successfulItems: results.filter(r => !r.error).length,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Batch language detection request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'BATCH_DETECTION_FAILED',
        message: 'Batch language detection failed due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * POST /batch/detect-multiple
 * Batch process multiple content items for multi-language detection
 */
router.post('/batch/detect-multiple', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const { items, options = {} } = req.body;

    // Validate request
    if (!items || !Array.isArray(items)) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'Items must be provided as an array',
          details: { received_type: typeof items }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Validate each item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (!item.id || !item.content || typeof item.content !== 'string') {
        const response: ApiResponse = {
          success: false,
          error: {
            code: 'INVALID_ITEM',
            message: `Item at index ${i} must have 'id' and 'content' (string) properties`,
            details: { item_index: i, item }
          },
          metadata: {
            timestamp: new Date(),
            request_id: requestId,
            processing_time_ms: Date.now() - startTime
          }
        };
        return res.status(400).json(response);
      }
    }

    // Limit batch size (smaller for multi-language detection)
    if (items.length > 50) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: 'BATCH_TOO_LARGE',
          message: 'Multi-language batch size cannot exceed 50 items',
          details: { received_count: items.length, max_allowed: 50 }
        },
        metadata: {
          timestamp: new Date(),
          request_id: requestId,
          processing_time_ms: Date.now() - startTime
        }
      };
      return res.status(400).json(response);
    }

    // Process batch
    const results = await languageDetectionService.detectMultipleLanguagesBatch(items, options);

    const response: ApiResponse = {
      success: true,
      data: {
        results,
        summary: {
          total_items: items.length,
          successful_items: results.filter(r => !r.error).length,
          failed_items: results.filter(r => r.error).length,
          processing_options: options
        }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Batch multi-language detection request completed', {
      requestId,
      totalItems: items.length,
      successfulItems: results.filter(r => !r.error).length,
      processingTimeMs: Date.now() - startTime
    });

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    logger.error('Batch multi-language detection request failed', {
      requestId,
      error: errorMessage,
      stack: errorStack
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'BATCH_MULTI_DETECTION_FAILED',
        message: 'Batch multi-language detection failed due to an internal error',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * GET /cache/stats
 * Get cache performance statistics
 */
router.get('/cache/stats', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    const stats = await languageDetectionCacheService.getCacheStats();
    const cacheInfo = languageDetectionCacheService.getCacheInfo();

    const response: ApiResponse = {
      success: true,
      data: {
        statistics: stats,
        configuration: cacheInfo,
        performance_metrics: {
          hit_rate_percentage: Math.round(stats.hitRate * 100),
          cache_efficiency: stats.hitRate > 0.5 ? 'good' : stats.hitRate > 0.2 ? 'moderate' : 'low'
        }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Cache stats request failed', {
      requestId,
      error: errorMessage
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'CACHE_STATS_FAILED',
        message: 'Failed to retrieve cache statistics',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

/**
 * DELETE /cache
 * Clear language detection cache
 */
router.delete('/cache', async (req: Request, res: Response) => {
  const requestId = uuidv4();
  const startTime = Date.now();

  try {
    await languageDetectionCacheService.clearCache();

    const response: ApiResponse = {
      success: true,
      data: {
        message: 'Language detection cache cleared successfully',
        cleared_at: new Date()
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    logger.info('Cache cleared successfully', { requestId });
    res.json(response);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Cache clear request failed', {
      requestId,
      error: errorMessage
    });

    const response: ApiResponse = {
      success: false,
      error: {
        code: 'CACHE_CLEAR_FAILED',
        message: 'Failed to clear cache',
        details: { request_id: requestId }
      },
      metadata: {
        timestamp: new Date(),
        request_id: requestId,
        processing_time_ms: Date.now() - startTime
      }
    };

    res.status(500).json(response);
  }
});

export { router as languageDetectionRoutes };