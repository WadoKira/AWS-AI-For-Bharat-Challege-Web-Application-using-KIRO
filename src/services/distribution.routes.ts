/**
 * Distribution Routes
 * Defines API endpoints for content distribution
 */

import { Router } from 'express';
import distributionController from './distribution.controller';

const router = Router();

// Export endpoints
router.post('/export', (req, res) => distributionController.exportContent(req, res));
router.get('/exports/:exportId/status', (req, res) => distributionController.getExportStatus(req, res));
router.get('/exports/:exportId/download', (req, res) => distributionController.downloadExport(req, res));
router.post('/export/schedule', (req, res) => distributionController.scheduleExport(req, res));

// Delivery endpoints
router.post('/deliver', (req, res) => distributionController.deliverContent(req, res));
router.post('/deliver/schedule', (req, res) => distributionController.scheduleDelivery(req, res));
router.get('/deliveries/:deliveryId/status', (req, res) => distributionController.getDeliveryStatus(req, res));
router.get('/deliveries/:deliveryId/analytics', (req, res) => distributionController.getDeliveryAnalytics(req, res));
router.post('/deliveries/:deliveryId/retry', (req, res) => distributionController.retryDelivery(req, res));

// Analytics and reporting endpoints
router.post('/deliveries/report', (req, res) => distributionController.getDeliveryReport(req, res));
router.post('/deliveries/:deliveryId/failure', (req, res) => distributionController.handleDistributionFailure(req, res));
router.get('/analytics/failures', (req, res) => distributionController.getFailureStatistics(req, res));

export default router;
