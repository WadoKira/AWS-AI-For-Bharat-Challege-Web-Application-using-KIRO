/**
 * Distribution Controller
 * Handles HTTP requests for content distribution
 */

import { Request, Response } from 'express';
import distributionService from './distribution.service';
import {
  TwitterAdapter,
  LinkedInAdapter,
  FacebookAdapter
} from './platform-adapters';
import { logger } from '@/utils/logger';

// Register platform adapters
distributionService.registerPlatformAdapter(new TwitterAdapter());
distributionService.registerPlatformAdapter(new LinkedInAdapter());
distributionService.registerPlatformAdapter(new FacebookAdapter());

export class DistributionController {
  /**
   * Export content in multiple formats
   * POST /api/distribution/export
   */
  async exportContent(req: Request, res: Response): Promise<void> {
    try {
      const { contentId, formats } = req.body;

      if (!contentId || !formats || !Array.isArray(formats)) {
        res.status(400).json({
          error: 'Missing required fields: contentId and formats array'
        });
        return;
      }

      const result = await distributionService.exportContent(contentId, formats);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Export content error:', error);
      res.status(500).json({
        error: 'Failed to export content',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get export status
   * GET /api/distribution/exports/:exportId/status
   */
  async getExportStatus(req: Request, res: Response): Promise<void> {
    try {
      const { exportId } = req.params;

      if (typeof exportId !== 'string') {
        res.status(400).json({
          error: 'Invalid exportId parameter'
        });
        return;
      }

      const status = await distributionService.getExportStatus(exportId);

      res.status(200).json({
        success: true,
        data: status
      });
    } catch (error) {
      logger.error('Get export status error:', error);
      res.status(404).json({
        error: 'Export not found',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Download export package
   * GET /api/distribution/exports/:exportId/download
   */
  async downloadExport(req: Request, res: Response): Promise<void> {
    try {
      const { exportId } = req.params;

      if (typeof exportId !== 'string') {
        res.status(400).json({
          error: 'Invalid exportId parameter'
        });
        return;
      }

      const exportPackage = await distributionService.downloadExport(exportId);

      res.status(200).json({
        success: true,
        data: exportPackage
      });
    } catch (error) {
      logger.error('Download export error:', error);
      res.status(404).json({
        error: 'Export not found or not ready',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Schedule export
   * POST /api/distribution/export/schedule
   */
  async scheduleExport(req: Request, res: Response): Promise<void> {
    try {
      const { contentId, deliveryTime, timezone } = req.body;

      if (!contentId || !deliveryTime || !timezone) {
        res.status(400).json({
          error: 'Missing required fields: contentId, deliveryTime, timezone'
        });
        return;
      }

      const scheduleId = await distributionService.scheduleExport(contentId, {
        deliveryTime: new Date(deliveryTime),
        timezone
      });

      res.status(200).json({
        success: true,
        data: {
          scheduleId,
          message: 'Export scheduled successfully'
        }
      });
    } catch (error) {
      logger.error('Schedule export error:', error);
      res.status(500).json({
        error: 'Failed to schedule export',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Deliver content to platform
   * POST /api/distribution/deliver
   */
  async deliverContent(req: Request, res: Response): Promise<void> {
    try {
      const { content, platform } = req.body;

      if (!content || !platform) {
        res.status(400).json({
          error: 'Missing required fields: content and platform'
        });
        return;
      }

      const result = await distributionService.deliverContent(content, platform);

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Deliver content error:', error);
      res.status(500).json({
        error: 'Failed to deliver content',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Schedule delivery
   * POST /api/distribution/deliver/schedule
   */
  async scheduleDelivery(req: Request, res: Response): Promise<void> {
    try {
      const { content, schedule } = req.body;

      if (!content || !schedule) {
        res.status(400).json({
          error: 'Missing required fields: content and schedule'
        });
        return;
      }

      // Convert delivery_time string to Date if needed
      if (schedule.schedule?.delivery_time) {
        schedule.schedule.delivery_time = new Date(schedule.schedule.delivery_time);
      }

      const deliveryId = await distributionService.scheduleDelivery(content, schedule);

      res.status(200).json({
        success: true,
        data: {
          deliveryId,
          message: 'Delivery scheduled successfully'
        }
      });
    } catch (error) {
      logger.error('Schedule delivery error:', error);
      res.status(500).json({
        error: 'Failed to schedule delivery',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get delivery status
   * GET /api/distribution/deliveries/:deliveryId/status
   */
  async getDeliveryStatus(req: Request, res: Response): Promise<void> {
    try {
      const { deliveryId } = req.params;

      if (typeof deliveryId !== 'string') {
        res.status(400).json({
          error: 'Invalid deliveryId parameter'
        });
        return;
      }

      const status = await distributionService.getDeliveryStatus(deliveryId);

      res.status(200).json({
        success: true,
        data: status
      });
    } catch (error) {
      logger.error('Get delivery status error:', error);
      res.status(404).json({
        error: 'Delivery not found',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get delivery analytics
   * GET /api/distribution/deliveries/:deliveryId/analytics
   */
  async getDeliveryAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const { deliveryId } = req.params;

      if (typeof deliveryId !== 'string') {
        res.status(400).json({
          error: 'Invalid deliveryId parameter'
        });
        return;
      }

      const analytics = await distributionService.getDeliveryAnalytics(deliveryId);

      res.status(200).json({
        success: true,
        data: analytics
      });
    } catch (error) {
      logger.error('Get delivery analytics error:', error);
      res.status(404).json({
        error: 'Delivery not found',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Retry failed delivery
   * POST /api/distribution/deliveries/:deliveryId/retry
   */
  async retryDelivery(req: Request, res: Response): Promise<void> {
    try {
      const { deliveryId } = req.params;

      if (typeof deliveryId !== 'string') {
        res.status(400).json({
          error: 'Invalid deliveryId parameter'
        });
        return;
      }

      const result = await distributionService.retryDelivery(deliveryId);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Delivery retry initiated'
      });
    } catch (error) {
      logger.error('Retry delivery error:', error);
      res.status(400).json({
        error: 'Failed to retry delivery',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get delivery report for multiple deliveries
   * POST /api/distribution/deliveries/report
   */
  async getDeliveryReport(req: Request, res: Response): Promise<void> {
    try {
      const { deliveryIds } = req.body;

      if (!deliveryIds || !Array.isArray(deliveryIds) || deliveryIds.length === 0) {
        res.status(400).json({
          error: 'Missing required field: deliveryIds array'
        });
        return;
      }

      const report = await distributionService.getDeliveryReport(deliveryIds);

      res.status(200).json({
        success: true,
        data: report
      });
    } catch (error) {
      logger.error('Get delivery report error:', error);
      res.status(500).json({
        error: 'Failed to generate delivery report',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Handle distribution failure
   * POST /api/distribution/deliveries/:deliveryId/failure
   */
  async handleDistributionFailure(req: Request, res: Response): Promise<void> {
    try {
      const { deliveryId } = req.params;
      const { error_type, error_message, platform_response } = req.body;

      if (typeof deliveryId !== 'string') {
        res.status(400).json({
          error: 'Invalid deliveryId parameter'
        });
        return;
      }

      if (!error_type || !error_message) {
        res.status(400).json({
          error: 'Missing required fields: error_type and error_message'
        });
        return;
      }

      const result = await distributionService.handleDistributionFailure(deliveryId, {
        error_type,
        error_message,
        platform_response,
        timestamp: new Date()
      });

      res.status(200).json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Handle distribution failure error:', error);
      res.status(500).json({
        error: 'Failed to handle distribution failure',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  /**
   * Get failure statistics
   * GET /api/distribution/analytics/failures
   */
  async getFailureStatistics(req: Request, res: Response): Promise<void> {
    try {
      const { start, end } = req.query;

      let timeRange: { start: Date; end: Date } | undefined;
      if (start && end) {
        timeRange = {
          start: new Date(start as string),
          end: new Date(end as string)
        };
      }

      const statistics = await distributionService.getFailureStatistics(timeRange);

      res.status(200).json({
        success: true,
        data: statistics
      });
    } catch (error) {
      logger.error('Get failure statistics error:', error);
      res.status(500).json({
        error: 'Failed to get failure statistics',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }
}

export default new DistributionController();
