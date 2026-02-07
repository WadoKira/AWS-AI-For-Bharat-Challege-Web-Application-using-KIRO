/**
 * Request logging middleware
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from './logger';
import crypto from 'crypto';

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const requestId = req.headers['x-request-id'] as string || crypto.randomUUID();
  
  // Add request ID to headers for tracking
  req.headers['x-request-id'] = requestId;
  res.setHeader('X-Request-ID', requestId);

  // Log incoming request
  logger.info('Incoming request', {
    requestId,
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip,
    contentLength: req.get('Content-Length'),
    contentType: req.get('Content-Type')
  });

  // Override res.json to log response
  const originalJson = res.json;
  res.json = function(body: any) {
    const processingTime = Date.now() - startTime;
    
    // Update processing time in response metadata if it exists
    if (body && body.metadata) {
      body.metadata.processing_time_ms = processingTime;
    }

    // Log response
    logger.info('Outgoing response', {
      requestId,
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      processingTime,
      responseSize: JSON.stringify(body).length
    });

    return originalJson.call(this, body);
  };

  next();
};