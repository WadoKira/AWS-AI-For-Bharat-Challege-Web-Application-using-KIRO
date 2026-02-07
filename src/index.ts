/**
 * Main entry point for BharatContent AI platform
 * Initializes and starts all microservices
 */

import { config } from '@/config/environment';
import { logger } from '@/utils/logger';
import { databaseManager } from '@/config/database';
import { requestOrchestratorService } from '@/services/request-orchestrator.service';
import { app } from './app';

async function bootstrap(): Promise<void> {
  try {
    logger.info('Starting BharatContent AI platform...');
    
    // Initialize database connections
    await databaseManager.initialize();
    
    // Initialize request orchestrator (concurrent request handling)
    await requestOrchestratorService.initialize();
    
    // Start the Express server
    app.start(config.port);
    
    logger.info(`BharatContent AI platform started successfully on port ${config.port}`);
  } catch (error) {
    logger.error('Failed to start BharatContent AI platform:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  await requestOrchestratorService.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  await requestOrchestratorService.shutdown();
  process.exit(0);
});

bootstrap();