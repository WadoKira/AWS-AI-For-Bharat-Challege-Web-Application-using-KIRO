/**
 * Request Orchestrator Controller
 * Handles HTTP requests for concurrent request management
 */

import { Request, Response, NextFunction } from 'express';
import { 
  requestOrchestratorService, 
  OperationType,
  RequestSubmission 
} from './request-orchestrator.service';
import { RequestPriority } from './request-queue.service';
import { logger } from '@/utils/logger';

export class RequestOrchestratorController {
  /**
   * Submit a new request for processing
   * POST /api/v1/orchestrator/submit
   */
  async submitRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { userId, operation, payload, priority, maxRetries } = req.body;

      // Validate required fields
      if (!userId || !operation || !payload) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing required fields: userId, operation, payload'
          }
        });
        return;
      }

      // Validate operation type
      if (!Object.values(OperationType).includes(operation)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_OPERATION',
            message: `Invalid operation type. Must be one of: ${Object.values(OperationType).join(', ')}`
          }
        });
        return;
      }

      // Validate priority if provided
      if (priority !== undefined && !Object.values(RequestPriority).includes(priority)) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PRIORITY',
            message: `Invalid priority. Must be one of: ${Object.values(RequestPriority).join(', ')}`
          }
        });
        return;
      }

      const submission: RequestSubmission = {
        userId,
        operation,
        payload,
        priority,
        maxRetries
      };

      const request = await requestOrchestratorService.submitRequest(submission);

      res.status(202).json({
        success: true,
        data: {
          requestId: request.id,
          status: request.status,
          message: 'Request submitted successfully',
          estimatedWaitTime: 'Check status endpoint for updates'
        }
      });
    } catch (error: any) {
      logger.error('Error submitting request', { error: error.message });
      next(error);
    }
  }

  /**
   * Get request status
   * GET /api/v1/orchestrator/status/:requestId
   */
  async getRequestStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requestId = req.params.requestId as string;

      if (!requestId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request ID is required'
          }
        });
        return;
      }

      const status = await requestOrchestratorService.getRequestStatus(requestId);

      if (!status) {
        res.status(404).json({
          success: false,
          error: {
            code: 'REQUEST_NOT_FOUND',
            message: `Request ${requestId} not found`
          }
        });
        return;
      }

      res.json({
        success: true,
        data: status
      });
    } catch (error: any) {
      logger.error('Error getting request status', { error: error.message });
      next(error);
    }
  }

  /**
   * Cancel a request
   * POST /api/v1/orchestrator/cancel/:requestId
   */
  async cancelRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const requestId = req.params.requestId as string;

      if (!requestId) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request ID is required'
          }
        });
        return;
      }

      await requestOrchestratorService.cancelRequest(requestId);

      res.json({
        success: true,
        data: {
          requestId,
          message: 'Request cancelled successfully'
        }
      });
    } catch (error: any) {
      logger.error('Error cancelling request', { error: error.message });
      next(error);
    }
  }

  /**
   * Get system metrics
   * GET /api/v1/orchestrator/metrics
   */
  async getSystemMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      res.json({
        success: true,
        data: metrics
      });
    } catch (error: any) {
      logger.error('Error getting system metrics', { error: error.message });
      next(error);
    }
  }

  /**
   * Health check endpoint
   * GET /api/v1/orchestrator/health
   */
  async healthCheck(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const metrics = await requestOrchestratorService.getSystemMetrics();

      res.json({
        success: true,
        data: {
          status: metrics.systemHealth,
          timestamp: new Date(),
          details: {
            queueSize: metrics.queue.queuedCount,
            activeWorkers: metrics.pool.activeWorkers,
            cpuUsage: metrics.pool.cpuUsage,
            memoryUsage: metrics.pool.memoryUsage
          }
        }
      });
    } catch (error: any) {
      logger.error('Error in health check', { error: error.message });
      next(error);
    }
  }
}

export const requestOrchestratorController = new RequestOrchestratorController();
