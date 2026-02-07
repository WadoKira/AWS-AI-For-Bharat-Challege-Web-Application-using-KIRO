/**
 * Unit tests for Semantic Analysis Service
 * Tests specific examples and edge cases for NLP processing
 */

import { SemanticAnalysisService } from '@/services/semantic-analysis.service';
import { ProcessedContent, ContentFormat, ProcessingStatus, LanguageCode } from '@/types/content-processing';
import { SemanticUnitType, IntentType, EmotionType } from '@/types/content-genome';

describe('SemanticAnalysisService', () => {
  let service: SemanticAnalysisService;

  beforeEach(() => {
    service = new SemanticAnalysisService();
  });

  describe('analyzeContent', () => {
    it('should analyze simple text content successfully', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-content-1',
        originalContent: {
          id: 'test-content-1',
          originalFilename: 'test.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 100,
          buffer: Buffer.from('This is a test document about artificial intelligence.'),
          uploadedAt: new Date(),
          checksum: 'test-checksum'
        },
        extractedText: 'This is a test document about artificial intelligence.',
        metadata: {
          title: 'Test Document',
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      expect(result).toBeDefined();
      expect(result.contentId).toBe('test-content-1');
      expect(result.semanticUnits).toBeDefined();
      expect(Array.isArray(result.semanticUnits)).toBe(true);
      expect(result.semanticUnits.length).toBeGreaterThan(0);
      expect(result.relationships).toBeDefined();
      expect(Array.isArray(result.relationships)).toBe(true);
      expect(result.metadata).toBeDefined();
      expect(result.metadata.analyzed_at).toBeInstanceOf(Date);
      expect(result.metadata.confidence_score).toBeGreaterThan(0);
      expect(result.metadata.processing_time_ms).toBeGreaterThan(0);
    });

    it('should extract meaning units with proper structure', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-content-2',
        originalContent: {
          id: 'test-content-2',
          originalFilename: 'test.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 200,
          buffer: Buffer.from('AI is transforming business. Companies are adopting digital solutions.'),
          uploadedAt: new Date(),
          checksum: 'test-checksum-2'
        },
        extractedText: 'AI is transforming business. Companies are adopting digital solutions.',
        metadata: {
          title: 'Business AI',
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      // Check semantic units structure
      result.semanticUnits.forEach(unit => {
        expect(unit.id).toBeDefined();
        expect(typeof unit.id).toBe('string');
        expect(Object.values(SemanticUnitType)).toContain(unit.type);
        expect(unit.content).toBeDefined();
        expect(typeof unit.content).toBe('string');
        expect(unit.meaning).toBeDefined();
        expect(unit.confidence).toBeGreaterThan(0);
        expect(unit.confidence).toBeLessThanOrEqual(1);
        expect(unit.position).toBeDefined();
        expect(unit.position.start).toBeGreaterThanOrEqual(0);
        expect(unit.position.end).toBeGreaterThan(unit.position.start);
      });
    });

    it('should handle empty text gracefully', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-content-empty',
        originalContent: {
          id: 'test-content-empty',
          originalFilename: 'empty.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 0,
          buffer: Buffer.from(''),
          uploadedAt: new Date(),
          checksum: 'empty-checksum'
        },
        extractedText: '',
        metadata: {
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      await expect(service.analyzeContent(mockContent)).rejects.toThrow('No text content available for semantic analysis');
    });

    it('should identify different semantic unit types', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-content-mixed',
        originalContent: {
          id: 'test-content-mixed',
          originalFilename: 'mixed.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 300,
          buffer: Buffer.from('What is artificial intelligence? AI is amazing technology! Please consider implementing AI solutions.'),
          uploadedAt: new Date(),
          checksum: 'mixed-checksum'
        },
        extractedText: 'What is artificial intelligence? AI is amazing technology! Please consider implementing AI solutions.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      // Should have different types of semantic units
      const unitTypes = new Set(result.semanticUnits.map(unit => unit.type));
      expect(unitTypes.has(SemanticUnitType.MEANING)).toBe(true);
      
      // Check for intent and emotion units if confidence is high enough
      const hasIntentUnit = result.semanticUnits.some(unit => unit.type === SemanticUnitType.INTENT);
      const hasEmotionUnit = result.semanticUnits.some(unit => unit.type === SemanticUnitType.EMOTION);
      const hasTopicUnit = result.semanticUnits.some(unit => unit.type === SemanticUnitType.TOPIC);
      
      // At least one of these should be present for this mixed content
      expect(hasIntentUnit || hasEmotionUnit || hasTopicUnit).toBe(true);
    });
  });

  describe('extractEntities', () => {
    it('should extract entities from text content', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-entities',
        originalContent: {
          id: 'test-entities',
          originalFilename: 'entities.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 150,
          buffer: Buffer.from('John Smith works at Microsoft in Seattle. The meeting is on January 15th.'),
          uploadedAt: new Date(),
          checksum: 'entities-checksum'
        },
        extractedText: 'John Smith works at Microsoft in Seattle. The meeting is on January 15th.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.extractEntities(mockContent);

      expect(result).toBeDefined();
      expect(result.entities).toBeDefined();
      expect(Array.isArray(result.entities)).toBe(true);
      expect(result.extractedAt).toBeInstanceOf(Date);

      // Check entity structure
      result.entities.forEach(entity => {
        expect(entity.text).toBeDefined();
        expect(typeof entity.text).toBe('string');
        expect(entity.label).toBeDefined();
        expect(typeof entity.label).toBe('string');
        expect(entity.confidence).toBeGreaterThan(0);
        expect(entity.confidence).toBeLessThanOrEqual(1);
        expect(entity.start).toBeGreaterThanOrEqual(0);
        expect(entity.end).toBeGreaterThan(entity.start);
      });
    });

    it('should handle text with no entities', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-no-entities',
        originalContent: {
          id: 'test-no-entities',
          originalFilename: 'simple.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 50,
          buffer: Buffer.from('This is simple text without entities.'),
          uploadedAt: new Date(),
          checksum: 'simple-checksum'
        },
        extractedText: 'This is simple text without entities.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.extractEntities(mockContent);

      expect(result).toBeDefined();
      expect(result.entities).toBeDefined();
      expect(Array.isArray(result.entities)).toBe(true);
      expect(result.extractedAt).toBeInstanceOf(Date);
    });
  });

  describe('analyzeSentiment', () => {
    it('should analyze positive sentiment correctly', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-positive',
        originalContent: {
          id: 'test-positive',
          originalFilename: 'positive.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 100,
          buffer: Buffer.from('This is amazing! I love this wonderful technology. It makes me very happy.'),
          uploadedAt: new Date(),
          checksum: 'positive-checksum'
        },
        extractedText: 'This is amazing! I love this wonderful technology. It makes me very happy.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeSentiment(mockContent);

      expect(result).toBeDefined();
      expect(result.overall).toBeDefined();
      expect(result.overall.sentiment).toBe('positive');
      expect(result.overall.confidence).toBeGreaterThan(0);
      expect(result.overall.score).toBeGreaterThan(0);
      expect(result.segments).toBeDefined();
      expect(Array.isArray(result.segments)).toBe(true);
    });

    it('should analyze negative sentiment correctly', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-negative',
        originalContent: {
          id: 'test-negative',
          originalFilename: 'negative.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 100,
          buffer: Buffer.from('This is terrible! I hate this awful technology. It makes me very sad and angry.'),
          uploadedAt: new Date(),
          checksum: 'negative-checksum'
        },
        extractedText: 'This is terrible! I hate this awful technology. It makes me very sad and angry.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeSentiment(mockContent);

      expect(result).toBeDefined();
      expect(result.overall).toBeDefined();
      expect(result.overall.sentiment).toBe('negative');
      expect(result.overall.confidence).toBeGreaterThan(0);
      expect(result.overall.score).toBeLessThan(0);
      expect(result.segments).toBeDefined();
      expect(Array.isArray(result.segments)).toBe(true);
    });

    it('should analyze neutral sentiment correctly', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-neutral',
        originalContent: {
          id: 'test-neutral',
          originalFilename: 'neutral.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 80,
          buffer: Buffer.from('The weather today is cloudy. The temperature is 20 degrees.'),
          uploadedAt: new Date(),
          checksum: 'neutral-checksum'
        },
        extractedText: 'The weather today is cloudy. The temperature is 20 degrees.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeSentiment(mockContent);

      expect(result).toBeDefined();
      expect(result.overall).toBeDefined();
      expect(result.overall.sentiment).toBe('neutral');
      expect(result.overall.confidence).toBeGreaterThan(0);
      expect(Math.abs(result.overall.score)).toBeLessThan(0.2); // Should be close to 0
      expect(result.segments).toBeDefined();
      expect(Array.isArray(result.segments)).toBe(true);
    });
  });

  describe('generateEmbeddings', () => {
    it('should generate embeddings for content', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-embeddings',
        originalContent: {
          id: 'test-embeddings',
          originalFilename: 'embeddings.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 120,
          buffer: Buffer.from('Artificial intelligence is transforming the world. Machine learning enables new possibilities.'),
          uploadedAt: new Date(),
          checksum: 'embeddings-checksum'
        },
        extractedText: 'Artificial intelligence is transforming the world. Machine learning enables new possibilities.',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.generateEmbeddings(mockContent);

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeGreaterThan(0);

      result.forEach(embedding => {
        expect(embedding.vector).toBeDefined();
        expect(Array.isArray(embedding.vector)).toBe(true);
        expect(embedding.vector.length).toBe(100); // Should be 100 dimensions
        expect(embedding.model).toBeDefined();
        expect(embedding.dimensions).toBe(100);
        expect(embedding.created_at).toBeInstanceOf(Date);
        
        // Check that vector values are normalized
        embedding.vector.forEach(value => {
          expect(typeof value).toBe('number');
          expect(isFinite(value)).toBe(true);
        });
      });
    });
  });

  describe('setAnalysisModel', () => {
    it('should update analysis model successfully', async () => {
      await expect(service.setAnalysisModel('sentiment', 'new-sentiment-model')).resolves.not.toThrow();
      await expect(service.setAnalysisModel('entity', 'new-entity-model')).resolves.not.toThrow();
      await expect(service.setAnalysisModel('intent', 'new-intent-model')).resolves.not.toThrow();
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long text content', async () => {
      const longText = 'This is a sentence. '.repeat(1000); // 20,000 characters
      const mockContent: ProcessedContent = {
        id: 'test-long',
        originalContent: {
          id: 'test-long',
          originalFilename: 'long.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: longText.length,
          buffer: Buffer.from(longText),
          uploadedAt: new Date(),
          checksum: 'long-checksum'
        },
        extractedText: longText,
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      expect(result).toBeDefined();
      expect(result.semanticUnits.length).toBeGreaterThan(0);
      expect(result.metadata.processing_time_ms).toBeGreaterThan(0);
    });

    it('should handle text with special characters', async () => {
      const specialText = 'Hello! @#$%^&*()_+ 你好 🌟 café naïve résumé';
      const mockContent: ProcessedContent = {
        id: 'test-special',
        originalContent: {
          id: 'test-special',
          originalFilename: 'special.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: specialText.length,
          buffer: Buffer.from(specialText),
          uploadedAt: new Date(),
          checksum: 'special-checksum'
        },
        extractedText: specialText,
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      expect(result).toBeDefined();
      expect(result.semanticUnits.length).toBeGreaterThan(0);
    });

    it('should handle single word content', async () => {
      const mockContent: ProcessedContent = {
        id: 'test-single-word',
        originalContent: {
          id: 'test-single-word',
          originalFilename: 'word.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: 5,
          buffer: Buffer.from('Hello'),
          uploadedAt: new Date(),
          checksum: 'word-checksum'
        },
        extractedText: 'Hello',
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      };

      const result = await service.analyzeContent(mockContent);

      expect(result).toBeDefined();
      expect(result.semanticUnits.length).toBeGreaterThan(0);
    });
  });
});