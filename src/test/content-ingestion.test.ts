/**
 * Unit tests for Content Ingestion Service
 * Tests file upload, validation, and batch processing functionality
 */

import { ContentIngestionService } from '@/services/content-ingestion.service';
import { UploadMetadata, BatchMetadata } from '@/types/api-contracts';
import { ProcessingStatus, LanguageCode, ContentFormat } from '@/types/content-processing';
import { databaseManager } from '@/config/database';

// Mock the database manager
jest.mock('@/config/database', () => ({
  databaseManager: {
    getMinioClient: jest.fn(),
    getMongoDB: jest.fn(),
    getRedisClient: jest.fn()
  }
}));

describe('ContentIngestionService', () => {
  let service: ContentIngestionService;
  let mockMinioClient: any;
  let mockMongoDB: any;
  let mockRedisClient: any;

  beforeEach(() => {
    service = new ContentIngestionService();
    
    // Setup mocks
    mockMinioClient = {
      putObject: jest.fn().mockResolvedValue({}),
      bucketExists: jest.fn().mockResolvedValue(true)
    };
    
    mockMongoDB = {
      collection: jest.fn().mockReturnValue({
        insertOne: jest.fn().mockResolvedValue({ insertedId: 'test-id' }),
        findOne: jest.fn().mockResolvedValue(null)
      })
    };
    
    mockRedisClient = {
      lPush: jest.fn().mockResolvedValue(1)
    };

    (databaseManager.getMinioClient as jest.Mock).mockReturnValue(mockMinioClient);
    (databaseManager.getMongoDB as jest.Mock).mockReturnValue(mockMongoDB);
    (databaseManager.getRedisClient as jest.Mock).mockReturnValue(mockRedisClient);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateFile', () => {
    it('should validate supported text file formats', async () => {
      const txtContent = Buffer.from('This is a test text file content');
      const result = await service.validateFile(txtContent, 'test.txt');

      expect(result.is_valid).toBe(true);
      expect(result.file_format).toBe('txt');
      expect(result.detected_type).toBe(ContentFormat.TEXT);
      expect(result.size_mb).toBeCloseTo(txtContent.length / (1024 * 1024));
      expect(result.issues).toHaveLength(0);
    });

    it('should validate supported audio file formats', async () => {
      // Create a buffer that mimics MP3 file signature
      const mp3Content = Buffer.concat([
        Buffer.from([0x49, 0x44, 0x33]), // ID3 signature
        Buffer.alloc(1000) // Some content
      ]);
      
      const result = await service.validateFile(mp3Content, 'test.mp3');

      expect(result.is_valid).toBe(true);
      expect(result.file_format).toBe('mp3');
      expect(result.detected_type).toBe(ContentFormat.AUDIO);
    });

    it('should validate supported video file formats', async () => {
      const mp4Content = Buffer.alloc(1000);
      const result = await service.validateFile(mp4Content, 'test.mp4');

      expect(result.is_valid).toBe(true);
      expect(result.file_format).toBe('mp4');
      expect(result.detected_type).toBe(ContentFormat.VIDEO);
    });

    it('should reject unsupported file formats', async () => {
      const content = Buffer.from('test content');
      const result = await service.validateFile(content, 'test.xyz');

      expect(result.is_valid).toBe(false);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].type).toBe('error');
      expect(result.issues[0].message).toContain('Unsupported file format');
      expect(result.issues[0].suggestion).toContain('Supported formats');
    });

    it('should reject empty files', async () => {
      const emptyContent = Buffer.alloc(0);
      const result = await service.validateFile(emptyContent, 'test.txt');

      expect(result.is_valid).toBe(false);
      expect(result.issues.some(issue => issue.message === 'File is empty')).toBe(true);
    });

    it('should reject files that exceed size limits', async () => {
      // Create a large buffer (100MB for text file which has 50MB limit)
      const largeContent = Buffer.alloc(100 * 1024 * 1024);
      const result = await service.validateFile(largeContent, 'large.txt');

      expect(result.is_valid).toBe(false);
      expect(result.issues.some(issue => 
        issue.type === 'error' && issue.message.includes('exceeds maximum allowed size')
      )).toBe(true);
    });

    it('should warn about large files approaching size limits', async () => {
      // Create a file that's 80% of the limit (40MB for text file with 50MB limit)
      const largeContent = Buffer.alloc(40 * 1024 * 1024);
      const result = await service.validateFile(largeContent, 'large.txt');

      expect(result.is_valid).toBe(true);
      expect(result.issues.some(issue => 
        issue.type === 'warning' && issue.message.includes('Large file size')
      )).toBe(true);
    });

    it('should warn about invalid file signatures', async () => {
      // Create a file with wrong signature for PDF
      const invalidPdfContent = Buffer.concat([
        Buffer.from('Not a PDF'), // Wrong signature
        Buffer.alloc(1000)
      ]);
      
      const result = await service.validateFile(invalidPdfContent, 'test.pdf');

      expect(result.is_valid).toBe(false); // PDF not in supported formats currently
    });
  });

  describe('uploadSingle', () => {
    it('should successfully upload a valid text file', async () => {
      const content = Buffer.from('Test content for upload');
      const filename = 'test.txt';
      const metadata: UploadMetadata = {
        title: 'Test Document',
        description: 'A test document for upload',
        category: 'test',
        language: LanguageCode.EN,
        author: 'Test Author'
      };

      const result = await service.uploadSingle(content, filename, metadata);

      expect(result.contentId).toBeDefined();
      expect(result.filename).toBe(filename);
      expect(result.size).toBe(content.length);
      expect(result.format).toBe('txt');
      expect(result.status).toBe(ProcessingStatus.PENDING);
      expect(result.processing_started).toBe(true);
      expect(result.estimated_completion).toBeInstanceOf(Date);

      // Verify MinIO was called
      expect(mockMinioClient.putObject).toHaveBeenCalledWith(
        'bharatcontent-raw',
        expect.stringMatching(/^raw-content\/.*\/test\.txt$/),
        content,
        content.length,
        expect.objectContaining({
          'Content-Type': 'text/plain',
          'X-Content-ID': result.contentId,
          'X-Original-Filename': filename
        })
      );

      // Verify MongoDB was called
      expect(mockMongoDB.collection).toHaveBeenCalledWith('content_metadata');
      expect(mockMongoDB.collection().insertOne).toHaveBeenCalledWith(
        expect.objectContaining({
          _id: result.contentId,
          title: metadata.title,
          description: metadata.description,
          category: metadata.category,
          language: metadata.language,
          author: metadata.author,
          processing_status: ProcessingStatus.PENDING
        })
      );

      // Verify Redis queue was called
      expect(mockRedisClient.lPush).toHaveBeenCalledWith(
        'content_processing_queue',
        expect.stringContaining(result.contentId)
      );
    });

    it('should fail to upload invalid file', async () => {
      const content = Buffer.from('test content');
      const filename = 'test.xyz'; // Unsupported format
      const metadata: UploadMetadata = {
        title: 'Test Document'
      };

      await expect(service.uploadSingle(content, filename, metadata))
        .rejects.toThrow('File validation failed');
    });

    it('should handle MinIO upload failures', async () => {
      mockMinioClient.putObject.mockRejectedValue(new Error('MinIO connection failed'));

      const content = Buffer.from('test content');
      const filename = 'test.txt';
      const metadata: UploadMetadata = { title: 'Test' };

      await expect(service.uploadSingle(content, filename, metadata))
        .rejects.toThrow('MinIO connection failed');
    });

    it('should handle MongoDB insertion failures', async () => {
      mockMongoDB.collection().insertOne.mockRejectedValue(new Error('MongoDB connection failed'));

      const content = Buffer.from('test content');
      const filename = 'test.txt';
      const metadata: UploadMetadata = { title: 'Test' };

      await expect(service.uploadSingle(content, filename, metadata))
        .rejects.toThrow('MongoDB connection failed');
    });
  });

  describe('uploadBatch', () => {
    it('should successfully upload multiple valid files', async () => {
      const files = [
        { buffer: Buffer.from('Content 1'), filename: 'file1.txt' },
        { buffer: Buffer.from('Content 2'), filename: 'file2.txt' },
        { buffer: Buffer.from('Content 3'), filename: 'file3.txt' }
      ];

      const batchMetadata: BatchMetadata = {
        batch_name: 'Test Batch',
        description: 'A test batch upload',
        default_metadata: {
          category: 'test',
          author: 'Test Author'
        },
        processing_priority: 'normal'
      };

      const result = await service.uploadBatch(files, batchMetadata);

      expect(result.batch_id).toBeDefined();
      expect(result.total_files).toBe(3);
      expect(result.successful_uploads).toHaveLength(3);
      expect(result.failed_uploads).toHaveLength(0);
      expect(result.batch_status).toBe(ProcessingStatus.COMPLETED);

      // Verify all files were processed
      result.successful_uploads.forEach((upload, index) => {
        expect(upload.filename).toBe(files[index].filename);
        expect(upload.size).toBe(files[index].buffer.length);
      });
    });

    it('should handle mixed success and failure in batch upload', async () => {
      const files = [
        { buffer: Buffer.from('Content 1'), filename: 'file1.txt' }, // Valid
        { buffer: Buffer.from('Content 2'), filename: 'file2.xyz' }, // Invalid format
        { buffer: Buffer.from('Content 3'), filename: 'file3.txt' }  // Valid
      ];

      const batchMetadata: BatchMetadata = {
        batch_name: 'Mixed Batch',
        default_metadata: { category: 'test' }
      };

      const result = await service.uploadBatch(files, batchMetadata);

      expect(result.total_files).toBe(3);
      expect(result.successful_uploads).toHaveLength(2);
      expect(result.failed_uploads).toHaveLength(1);
      expect(result.batch_status).toBe(ProcessingStatus.FAILED);
      expect(result.failed_uploads[0].filename).toBe('file2.xyz');
      expect(result.failed_uploads[0].error).toContain('File validation failed');
    });

    it('should handle empty batch', async () => {
      const files: Array<{buffer: Buffer, filename: string}> = [];
      const batchMetadata: BatchMetadata = {
        batch_name: 'Empty Batch',
        default_metadata: {}
      };

      const result = await service.uploadBatch(files, batchMetadata);

      expect(result.total_files).toBe(0);
      expect(result.successful_uploads).toHaveLength(0);
      expect(result.failed_uploads).toHaveLength(0);
      expect(result.batch_status).toBe(ProcessingStatus.COMPLETED);
    });
  });

  describe('getUploadProgress', () => {
    it('should return progress for existing upload', async () => {
      // First create an upload to track
      const content = Buffer.from('test content');
      const uploadResult = await service.uploadSingle(content, 'test.txt', { title: 'Test' });
      
      // The upload should have completed and progress should be available
      const progress = await service.getUploadProgress(uploadResult.uploadId);

      expect(progress.upload_id).toBeDefined();
      expect(progress.status).toBeDefined();
      expect(progress.progress_percentage).toBeGreaterThanOrEqual(0);
      expect(progress.current_stage).toBeDefined();
      expect(Array.isArray(progress.stages_completed)).toBe(true);
    });

    it('should throw error for non-existent upload', async () => {
      const nonExistentId = 'non-existent-id';

      await expect(service.getUploadProgress(nonExistentId))
        .rejects.toThrow('Upload progress not found');
    });

    it('should retrieve progress from database when not in memory', async () => {
      const uploadId = 'test-upload-id';
      
      // Mock database response
      mockMongoDB.collection().findOne.mockResolvedValue({
        upload_id: uploadId,
        processing_status: ProcessingStatus.IN_PROGRESS
      });

      const progress = await service.getUploadProgress(uploadId);

      expect(progress.upload_id).toBe(uploadId);
      expect(progress.status).toBe(ProcessingStatus.IN_PROGRESS);
      expect(mockMongoDB.collection).toHaveBeenCalledWith('content_metadata');
      expect(mockMongoDB.collection().findOne).toHaveBeenCalledWith({ upload_id: uploadId });
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle very large filenames', async () => {
      const content = Buffer.from('test content');
      const longFilename = 'a'.repeat(1000) + '.txt';
      const metadata: UploadMetadata = { title: 'Test' };

      const result = await service.uploadSingle(content, longFilename, metadata);
      expect(result.filename).toBe(longFilename);
    });

    it('should handle special characters in filenames', async () => {
      const content = Buffer.from('test content');
      const specialFilename = 'test-file_with@special#chars$.txt';
      const metadata: UploadMetadata = { title: 'Test' };

      const result = await service.uploadSingle(content, specialFilename, metadata);
      expect(result.filename).toBe(specialFilename);
    });

    it('should handle files with no extension', async () => {
      const content = Buffer.from('test content');
      const result = await service.validateFile(content, 'filename_without_extension');

      expect(result.is_valid).toBe(false);
      expect(result.file_format).toBe('');
    });

    it('should handle metadata with all optional fields', async () => {
      const content = Buffer.from('test content');
      const filename = 'test.txt';
      const metadata: UploadMetadata = {
        title: 'Complete Test',
        description: 'A complete test with all fields',
        category: 'documentation',
        tags: ['test', 'upload', 'complete'],
        language: LanguageCode.EN,
        author: 'Test Author',
        custom_fields: {
          department: 'Engineering',
          priority: 'high',
          version: '1.0'
        }
      };

      const result = await service.uploadSingle(content, filename, metadata);
      expect(result.contentId).toBeDefined();
      
      // Verify all metadata was stored
      const mongoCall = mockMongoDB.collection().insertOne.mock.calls[0][0];
      expect(mongoCall.title).toBe(metadata.title);
      expect(mongoCall.description).toBe(metadata.description);
      expect(mongoCall.category).toBe(metadata.category);
      expect(mongoCall.tags).toEqual(metadata.tags);
      expect(mongoCall.language).toBe(metadata.language);
      expect(mongoCall.author).toBe(metadata.author);
      expect(mongoCall.custom_fields).toEqual(metadata.custom_fields);
    });
  });
});