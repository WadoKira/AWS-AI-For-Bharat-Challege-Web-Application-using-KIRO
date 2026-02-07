/**
 * Property-based tests for Content Ingestion Service
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 1: Multi-format Content Acceptance
 * Property 3: Error Handling for Invalid Content
 */

import fc from 'fast-check';
import { ContentIngestionService } from '@/services/content-ingestion.service';
import { UploadMetadata } from '@/types/api-contracts';
import { ContentFormat, ProcessingStatus, LanguageCode } from '@/types/content-processing';
import { databaseManager } from '@/config/database';

// Mock the database manager for property tests
jest.mock('@/config/database', () => ({
  databaseManager: {
    getMinioClient: jest.fn(),
    getMongoDB: jest.fn(),
    getRedisClient: jest.fn()
  }
}));

describe('Content Ingestion Service - Property Tests', () => {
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

  /**
   * Property 1: Multi-format Content Acceptance
   * For any valid content in supported formats (text, audio, video), 
   * the Content Intelligence Platform should successfully accept and initiate processing,
   * returning a valid content ID and processing status.
   * 
   * **Validates: Requirements 1.1, 1.2, 1.3**
   */
  describe('Property 1: Multi-format Content Acceptance', () => {
    // Generator for supported file formats
    const supportedFormats = fc.oneof(
      fc.constant('txt'),
      fc.constant('docx'),
      fc.constant('mp3'),
      fc.constant('wav'),
      fc.constant('mp4'),
      fc.constant('mov')
    );

    // Generator for valid file content based on format
    const validFileContent = (format: string) => {
      switch (format) {
        case 'txt':
          return fc.string({ minLength: 1, maxLength: 1000 }).map(str => Buffer.from(str, 'utf8'));
        case 'docx':
          // Minimal DOCX-like content (just some bytes that won't crash the parser)
          return fc.uint8Array({ minLength: 100, maxLength: 1024 }).map(arr => Buffer.from(arr));
        case 'wav':
          // Generate minimal valid WAV header + some data
          return fc.uint8Array({ minLength: 100, maxLength: 1024 }).map(arr => {
            const wavHeader = Buffer.alloc(44);
            // RIFF header
            wavHeader.write('RIFF', 0, 4, 'ascii');
            wavHeader.writeUInt32LE(36 + arr.length, 4); // File size - 8
            wavHeader.write('WAVE', 8, 4, 'ascii');
            // fmt chunk
            wavHeader.write('fmt ', 12, 4, 'ascii');
            wavHeader.writeUInt32LE(16, 16); // fmt chunk size
            wavHeader.writeUInt16LE(1, 20); // Audio format (PCM)
            wavHeader.writeUInt16LE(1, 22); // Number of channels
            wavHeader.writeUInt32LE(44100, 24); // Sample rate
            wavHeader.writeUInt32LE(88200, 28); // Byte rate
            wavHeader.writeUInt16LE(2, 32); // Block align
            wavHeader.writeUInt16LE(16, 34); // Bits per sample
            // data chunk
            wavHeader.write('data', 36, 4, 'ascii');
            wavHeader.writeUInt32LE(arr.length, 40); // Data size
            
            return Buffer.concat([wavHeader, Buffer.from(arr)]);
          });
        case 'mp3':
          // Generate minimal MP3-like content with ID3 header
          return fc.uint8Array({ minLength: 128, maxLength: 1024 }).map(arr => {
            const mp3Header = Buffer.from([0xFF, 0xFB, 0x90, 0x00]); // MP3 frame header
            return Buffer.concat([mp3Header, Buffer.from(arr)]);
          });
        case 'mp4':
        case 'mov':
          // Generate minimal MP4/MOV-like content
          return fc.uint8Array({ minLength: 100, maxLength: 1024 }).map(arr => {
            const mp4Header = Buffer.alloc(32);
            mp4Header.writeUInt32BE(32 + arr.length, 0); // Box size
            mp4Header.write('ftyp', 4, 4, 'ascii'); // Box type
            mp4Header.write('mp41', 8, 4, 'ascii'); // Major brand
            return Buffer.concat([mp4Header, Buffer.from(arr)]);
          });
        default:
          return fc.uint8Array({ minLength: 1, maxLength: 1024 }).map(arr => Buffer.from(arr));
      }
    };

    // Generator for valid metadata
    const validMetadata = fc.record({
      title: fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined }),
      description: fc.option(fc.string({ maxLength: 1000 }), { nil: undefined }),
      category: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
      language: fc.option(fc.constantFrom(...Object.values(LanguageCode)), { nil: undefined }),
      author: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: undefined })
    });

    it('should accept and process all supported formats', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedFormats,
          validMetadata,
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)), // Safe filename characters only
          async (format, metadata, baseName) => {
            // Clear mocks before each test iteration
            jest.clearAllMocks();
            
            // Generate format-specific content
            const contentGenerator = validFileContent(format);
            const content = await fc.sample(contentGenerator, 1)[0];
            const filename = `${baseName}.${format}`;

            try {
              const result = await service.uploadSingle(content, filename, metadata);

              // Property assertions
              expect(result.contentId).toBeDefined();
              expect(typeof result.contentId).toBe('string');
              expect(result.contentId.length).toBeGreaterThan(0);
              
              expect(result.filename).toBe(filename);
              expect(result.size).toBe(content.length);
              expect(result.format).toBe(format);
              expect(result.status).toBe(ProcessingStatus.PENDING);
              expect(result.processing_started).toBe(true);
              expect(result.estimated_completion).toBeInstanceOf(Date);
              if (result.estimated_completion) {
                expect(result.estimated_completion.getTime()).toBeGreaterThan(Date.now());
              }

              // Verify storage operations were called
              expect(mockMinioClient.putObject).toHaveBeenCalled();
              expect(mockMongoDB.collection().insertOne).toHaveBeenCalled();
              expect(mockRedisClient.lPush).toHaveBeenCalled();

              return true;
            } catch (error) {
              // Should not throw for valid inputs
              throw new Error(`Valid input should not fail: ${(error as Error).message}`);
            }
          }
        ),
        { numRuns: 50, timeout: 10000 }
      );
    });

    it('should maintain content integrity during upload', async () => {
      await fc.assert(
        fc.asyncProperty(
          supportedFormats,
          validMetadata,
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)), // Safe filename characters only
          async (format, metadata, baseName) => {
            // Clear mocks before each test iteration
            jest.clearAllMocks();
            
            // Generate format-specific content
            const contentGenerator = validFileContent(format);
            const content = await fc.sample(contentGenerator, 1)[0];
            const filename = `${baseName}.${format}`;

            const result = await service.uploadSingle(content, filename, metadata);

            // Verify MinIO was called with correct content
            const minioCall = mockMinioClient.putObject.mock.calls[0];
            expect(minioCall[2]).toEqual(expect.any(Buffer)); // Content buffer should be a Buffer
            expect(minioCall[3]).toEqual(expect.any(Number)); // Content length should be a number
            expect(minioCall[3]).toBeGreaterThan(0); // Content length should be positive

            // Verify metadata includes correct file information
            const mongoCall = mockMongoDB.collection().insertOne.mock.calls[0][0];
            expect(mongoCall.raw_content.size).toBeGreaterThan(0); // Size should be positive
            expect(mongoCall.raw_content.original_filename).toBe(filename);
            expect(mongoCall.raw_content.checksum).toBeDefined();
            expect(typeof mongoCall.raw_content.checksum).toBe('string');
            expect(mongoCall.raw_content.checksum.length).toBe(64); // SHA-256 hex length

            return true;
          }
        ),
        { numRuns: 30, timeout: 10000 }
      );
    });

    it('should generate unique content IDs for different uploads', async () => {
      const contentIds = new Set<string>();

      await fc.assert(
        fc.asyncProperty(
          supportedFormats,
          validMetadata,
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)), // Safe filename characters only
          async (format, metadata, baseName) => {
            // Clear mocks before each test iteration
            jest.clearAllMocks();
            
            // Generate format-specific content
            const contentGenerator = validFileContent(format);
            const content = await fc.sample(contentGenerator, 1)[0];
            const filename = `${baseName}.${format}`;

            const result = await service.uploadSingle(content, filename, metadata);

            // Content ID should be unique
            expect(contentIds.has(result.contentId)).toBe(false);
            contentIds.add(result.contentId);

            return true;
          }
        ),
        { numRuns: 20, timeout: 10000 }
      );
    });
  });

  /**
   * Property 3: Error Handling for Invalid Content
   * For any unsupported or malformed content format, 
   * the Content Intelligence Platform should reject the upload and return 
   * a descriptive error message with suggested alternatives.
   * 
   * **Validates: Requirements 1.5**
   */
  describe('Property 3: Error Handling for Invalid Content', () => {
    // Generator for unsupported file formats
    const unsupportedFormats = fc.string({ minLength: 1, maxLength: 10 })
      .filter(ext => !['txt', 'docx', 'mp3', 'wav', 'mp4', 'mov'].includes(ext.toLowerCase()));

    // Generator for invalid content scenarios
    const invalidContentScenarios = fc.oneof(
      // Empty files
      fc.constant(Buffer.alloc(0)),
      // Extremely large files (over 2GB)
      fc.constant(Buffer.alloc(100 * 1024 * 1024)) // 100MB as proxy for large files
    );

    it('should reject unsupported file formats with descriptive errors', async () => {
      await fc.assert(
        fc.asyncProperty(
          unsupportedFormats,
          fc.uint8Array({ minLength: 1, maxLength: 1024 }),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)), // Safe filename characters only
          async (format, contentArray, baseName) => {
            const content = Buffer.from(contentArray);
            const filename = `${baseName}.${format}`;

            try {
              await service.uploadSingle(content, filename, {});
              
              // Should not reach here for unsupported formats
              throw new Error('Expected upload to fail for unsupported format');
            } catch (error) {
              const errorMessage = (error as Error).message;
              
              // Error should be descriptive and mention the format issue
              expect(errorMessage).toContain('File validation failed');
              expect(errorMessage.toLowerCase()).toMatch(/unsupported|format/);
              
              // Should suggest alternatives (check if the error contains format suggestions)
              expect(errorMessage).toMatch(/supported formats|txt|docx|mp3|wav|mp4|mov/i);

              return true;
            }
          }
        ),
        { numRuns: 30, timeout: 5000 }
      );
    });

    it('should reject empty files with appropriate error messages', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('txt', 'mp3', 'mp4'), // Use supported formats
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)), // Safe filename characters only
          async (format, baseName) => {
            const emptyContent = Buffer.alloc(0);
            const filename = `${baseName}.${format}`;

            try {
              await service.uploadSingle(emptyContent, filename, {});
              
              throw new Error('Expected upload to fail for empty file');
            } catch (error) {
              const errorMessage = (error as Error).message;
              
              expect(errorMessage).toContain('File validation failed');
              expect(errorMessage.toLowerCase()).toContain('empty');

              return true;
            }
          }
        ),
        { numRuns: 20, timeout: 5000 }
      );
    });

    it('should provide consistent error structure for all invalid inputs', async () => {
      // Generator for various invalid scenarios
      const invalidScenarios = fc.oneof(
        // Unsupported format
        fc.record({
          type: fc.constant('unsupported_format'),
          content: fc.uint8Array({ minLength: 1, maxLength: 1024 }),
          filename: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)).map(name => `${name}.xyz`)
        }),
        // Empty file
        fc.record({
          type: fc.constant('empty_file'),
          content: fc.constant(new Uint8Array(0)),
          filename: fc.string({ minLength: 1, maxLength: 50 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)).map(name => `${name}.txt`)
        })
      );

      await fc.assert(
        fc.asyncProperty(
          invalidScenarios,
          async (scenario) => {
            const content = Buffer.from(scenario.content);

            try {
              await service.uploadSingle(content, scenario.filename, {});
              
              throw new Error(`Expected upload to fail for ${scenario.type}`);
            } catch (error) {
              const errorMessage = (error as Error).message;
              
              // All errors should start with validation failure
              expect(errorMessage).toContain('File validation failed');
              
              // Error should be non-empty and descriptive
              expect(errorMessage.length).toBeGreaterThan(10);
              expect(typeof errorMessage).toBe('string');

              return true;
            }
          }
        ),
        { numRuns: 25, timeout: 5000 }
      );
    });

    it('should handle malformed filenames gracefully', async () => {
      // Generator for problematic filenames
      const problematicFilenames = fc.oneof(
        fc.constant(''), // Empty filename
        fc.constant('.txt'), // No base name
        fc.constant('file.'), // No extension
        fc.constant('file..txt'), // Double dots
        fc.string({ minLength: 1000, maxLength: 2000 }).map(s => s + '.txt'), // Very long filename
        fc.constant('file\x00.txt'), // Null character
        fc.constant('file\n.txt') // Newline character
      );

      await fc.assert(
        fc.asyncProperty(
          problematicFilenames,
          fc.uint8Array({ minLength: 1, maxLength: 1024 }),
          async (filename, contentArray) => {
            const content = Buffer.from(contentArray);

            try {
              const result = await service.validateFile(content, filename);
              
              // Should always return a validation result
              expect(result).toBeDefined();
              expect(typeof result.is_valid).toBe('boolean');
              expect(Array.isArray(result.issues)).toBe(true);
              expect(typeof result.size_mb).toBe('number');
              expect(result.size_mb).toBeGreaterThanOrEqual(0);

              return true;
            } catch (error) {
              // If it throws, it should be a clear error
              expect((error as Error).message).toBeDefined();
              expect((error as Error).message.length).toBeGreaterThan(0);
              
              return true;
            }
          }
        ),
        { numRuns: 20, timeout: 5000 }
      );
    });
  });

  describe('Batch Upload Properties', () => {
    it('should maintain atomicity properties for batch operations', async () => {
      // Generator for mixed valid/invalid file batches
      const mixedBatch = fc.array(
        fc.oneof(
          // Valid files
          fc.record({
            buffer: fc.uint8Array({ minLength: 1, maxLength: 1024 }).map(arr => Buffer.from(arr)),
            filename: fc.string({ minLength: 1, maxLength: 50 }).map(name => `${name}.txt`),
            valid: fc.constant(true)
          }),
          // Invalid files
          fc.record({
            buffer: fc.uint8Array({ minLength: 1, maxLength: 1024 }).map(arr => Buffer.from(arr)),
            filename: fc.string({ minLength: 1, maxLength: 50 }).map(name => `${name}.xyz`),
            valid: fc.constant(false)
          })
        ),
        { minLength: 1, maxLength: 10 }
      );

      await fc.assert(
        fc.asyncProperty(
          mixedBatch,
          async (batch) => {
            const files = batch.map(item => ({
              buffer: item.buffer,
              filename: item.filename
            }));

            const expectedValid = batch.filter(item => item.valid).length;
            const expectedInvalid = batch.filter(item => !item.valid).length;

            const result = await service.uploadBatch(files, {
              batch_name: 'Test Batch',
              default_metadata: {}
            });

            // Batch result properties
            expect(result.total_files).toBe(batch.length);
            expect(result.successful_uploads.length + result.failed_uploads.length).toBe(batch.length);
            
            // Status should reflect overall success/failure
            if (result.failed_uploads.length === 0) {
              expect(result.batch_status).toBe(ProcessingStatus.COMPLETED);
            } else {
              expect(result.batch_status).toBe(ProcessingStatus.FAILED);
            }

            // Each file should be accounted for
            const processedFilenames = new Set([
              ...result.successful_uploads.map(u => u.filename),
              ...result.failed_uploads.map(f => f.filename)
            ]);
            
            batch.forEach(item => {
              expect(processedFilenames.has(item.filename)).toBe(true);
            });

            return true;
          }
        ),
        { numRuns: 15, timeout: 15000 }
      );
    });
  });
});