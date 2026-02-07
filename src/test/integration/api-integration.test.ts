/**
 * API Integration Tests for Content Ingestion Service
 * Tests the REST API endpoints and routing without external dependencies
 */

import request from 'supertest';
import { App } from '@/app';

// Mock the database manager to avoid external dependencies
jest.mock('@/config/database', () => ({
  databaseManager: {
    initialize: jest.fn().mockResolvedValue(undefined),
    getMinioClient: jest.fn().mockReturnValue({
      putObject: jest.fn().mockResolvedValue({}),
      bucketExists: jest.fn().mockResolvedValue(true)
    }),
    getMongoDB: jest.fn().mockReturnValue({
      collection: jest.fn().mockReturnValue({
        insertOne: jest.fn().mockResolvedValue({ insertedId: 'test-id' }),
        findOne: jest.fn().mockResolvedValue(null)
      })
    }),
    getRedisClient: jest.fn().mockReturnValue({
      lPush: jest.fn().mockResolvedValue(1)
    })
  }
}));

describe('Content Ingestion API Integration', () => {
  let app: App;

  beforeAll(() => {
    app = new App();
  });

  describe('Health Check Endpoints', () => {
    it('should return application health status', async () => {
      const response = await request(app.getApp())
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          service: 'bharatcontent-ai',
          status: 'healthy',
          environment: 'test'
        }
      });
    });

    it('should return content ingestion service health', async () => {
      const response = await request(app.getApp())
        .get('/api/v1/content/health')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          service: 'content-ingestion',
          status: 'healthy',
          supported_formats: {
            text: ['txt', 'docx'],
            audio: ['mp3', 'wav'],
            video: ['mp4', 'mov']
          }
        }
      });
    });
  });

  describe('File Validation Endpoint', () => {
    it('should validate supported file formats', async () => {
      const testFile = Buffer.from('This is test content');
      
      const response = await request(app.getApp())
        .post('/api/v1/content/validate')
        .attach('file', testFile, 'test.txt')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          is_valid: true,
          file_format: 'txt',
          detected_type: 'text'
        }
      });
    });

    it('should reject unsupported file formats', async () => {
      const testFile = Buffer.from('test content');
      
      const response = await request(app.getApp())
        .post('/api/v1/content/validate')
        .attach('file', testFile, 'test.xyz')
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: 'Unsupported file format'
        }
      });
    });

    it('should handle missing file', async () => {
      const response = await request(app.getApp())
        .post('/api/v1/content/validate')
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          code: 'NO_FILE_PROVIDED',
          message: 'No file provided for validation'
        }
      });
    });
  });

  describe('File Upload Endpoint', () => {
    it('should accept valid file upload', async () => {
      const testFile = Buffer.from('This is test content for upload');
      
      const response = await request(app.getApp())
        .post('/api/v1/content/upload')
        .attach('file', testFile, 'test.txt')
        .field('title', 'Test Document')
        .field('description', 'A test document for upload')
        .field('category', 'test')
        .expect(201);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          contentId: expect.any(String),
          filename: 'test.txt',
          size: testFile.length,
          format: 'txt',
          status: 'pending',
          processing_started: true,
          estimated_completion: expect.any(String)
        }
      });
    });

    it('should handle batch upload', async () => {
      const testFile1 = Buffer.from('First test file content');
      const testFile2 = Buffer.from('Second test file content');
      
      const response = await request(app.getApp())
        .post('/api/v1/content/upload/batch')
        .attach('files', testFile1, 'test1.txt')
        .attach('files', testFile2, 'test2.txt')
        .field('batch_name', 'Test Batch')
        .field('default_title', 'Test Document')
        .field('default_category', 'test')
        .expect(201);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          batch_id: expect.any(String),
          total_files: 2,
          successful_uploads: expect.arrayContaining([
            expect.objectContaining({
              filename: 'test1.txt',
              format: 'txt'
            }),
            expect.objectContaining({
              filename: 'test2.txt',
              format: 'txt'
            })
          ]),
          failed_uploads: [],
          batch_status: 'completed'
        }
      });
    });

    it('should reject invalid file upload', async () => {
      const testFile = Buffer.from('test content');
      
      const response = await request(app.getApp())
        .post('/api/v1/content/upload')
        .attach('file', testFile, 'test.xyz')
        .field('title', 'Test Document')
        .expect(400);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          message: 'Unsupported file format'
        }
      });
    });
  });

  describe('Upload Progress Endpoint', () => {
    it('should handle non-existent upload ID', async () => {
      const response = await request(app.getApp())
        .get('/api/v1/content/upload/non-existent-id/progress')
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: expect.stringContaining('not found')
        }
      });
    });
  });

  describe('API Error Handling', () => {
    it('should handle 404 for undefined routes', async () => {
      const response = await request(app.getApp())
        .get('/api/v1/nonexistent')
        .expect(404);

      expect(response.body).toMatchObject({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: expect.stringContaining('not found')
        }
      });
    });

    it('should return basic health information', async () => {
      const response = await request(app.getApp())
        .get('/health')
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,
        data: {
          service: 'bharatcontent-ai',
          status: 'healthy',
          environment: 'test'
        }
      });
      
      // Health endpoint may or may not include metadata
      expect(response.body.data.timestamp).toBeDefined();
    });
  });

  describe('Content Type and CORS Headers', () => {
    it('should set correct content type for JSON responses', async () => {
      const response = await request(app.getApp())
        .get('/health')
        .expect(200);

      expect(response.headers['content-type']).toMatch(/application\/json/);
    });

    it('should handle preflight requests', async () => {
      const response = await request(app.getApp())
        .options('/api/v1/content/health');

      // CORS may be handled differently, just check that the request doesn't fail
      expect([200, 204]).toContain(response.status);
    });
  });
});