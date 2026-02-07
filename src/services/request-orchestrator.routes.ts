/**
 * Request Orchestrator Routes
 * Defines API endpoints for concurrent request management
 */

import { Router } from 'express';
import { requestOrchestratorController } from './request-orchestrator.controller';

const router = Router();

/**
 * @route POST /api/v1/orchestrator/submit
 * @desc Submit a new request for processing
 * @access Public
 */
router.post('/submit', (req, res, next) => 
  requestOrchestratorController.submitRequest(req, res, next)
);

/**
 * @route GET /api/v1/orchestrator/status/:requestId
 * @desc Get request status and tracking information
 * @access Public
 */
router.get('/status/:requestId', (req, res, next) => 
  requestOrchestratorController.getRequestStatus(req, res, next)
);

/**
 * @route POST /api/v1/orchestrator/cancel/:requestId
 * @desc Cancel a pending request
 * @access Public
 */
router.post('/cancel/:requestId', (req, res, next) => 
  requestOrchestratorController.cancelRequest(req, res, next)
);

/**
 * @route GET /api/v1/orchestrator/metrics
 * @desc Get system metrics (queue, pool, workers)
 * @access Public
 */
router.get('/metrics', (req, res, next) => 
  requestOrchestratorController.getSystemMetrics(req, res, next)
);

/**
 * @route GET /api/v1/orchestrator/health
 * @desc Health check endpoint
 * @access Public
 */
router.get('/health', (req, res, next) => 
  requestOrchestratorController.healthCheck(req, res, next)
);

export const requestOrchestratorRoutes = router;
