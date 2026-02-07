/**
 * Global error handling middleware
 */

import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '@/types/api-contracts';
import { logger, logError } from './logger';
import crypto from 'crypto';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  details?: Record<string, any>;
}

export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const requestId = req.headers['x-request-id'] as string || crypto.randomUUID();
  
  // Log the error
  logError('Request error occurred', error, {
    requestId,
    method: req.method,
    url: req.url,
    userAgent: req.get('User-Agent'),
    ip: req.ip
  });

  // Determine status code
  let statusCode = error.statusCode || 500;
  let errorCode = error.code || 'INTERNAL_SERVER_ERROR';
  let message = error.message || 'An unexpected error occurred';

  // Handle specific error types
  if (error.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
  } else if (error.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_ID_FORMAT';
    message = 'Invalid ID format provided';
  } else if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    statusCode = 500;
    errorCode = 'DATABASE_ERROR';
    message = 'Database operation failed';
  } else if (error.message.includes('File too large')) {
    statusCode = 413;
    errorCode = 'FILE_TOO_LARGE';
    message = 'Uploaded file exceeds size limit';
  } else if (error.message.includes('Unsupported file format')) {
    statusCode = 400;
    errorCode = 'UNSUPPORTED_FORMAT';
  }

  // Don't expose internal errors in production
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Internal server error';
  }

  const response: ApiResponse = {
    success: false,
    error: {
      code: errorCode,
      message,
      details: process.env.NODE_ENV === 'development' ? error.details : undefined
    },
    metadata: {
      timestamp: new Date(),
      request_id: requestId,
      processing_time_ms: 0 // Will be calculated by response time middleware
    }
  };

  res.status(statusCode).json(response);
};

export const notFoundHandler = (req: Request, res: Response): void => {
  const requestId = crypto.randomUUID();
  
  const response: ApiResponse = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.url} not found`
    },
    metadata: {
      timestamp: new Date(),
      request_id: requestId,
      processing_time_ms: 0
    }
  };

  res.status(404).json(response);
};

export const createAppError = (
  message: string,
  statusCode: number = 500,
  code?: string,
  details?: Record<string, any>
): AppError => {
  const error = new Error(message) as AppError;
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  return error;
};