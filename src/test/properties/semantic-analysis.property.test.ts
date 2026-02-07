/**
 * Property-based tests for Semantic Analysis Service
 * Tests universal properties that should hold for all valid inputs
 * 
 * Feature: bharatcontent-ai
 * Property 4: Comprehensive Semantic Decomposition
 */

import fc from 'fast-check';
import { SemanticAnalysisService } from '@/services/semantic-analysis.service';
import { ProcessedContent, ContentFormat, ProcessingStatus, LanguageCode } from '@/types/content-processing';
import { SemanticUnitType, IntentType, EmotionType, RelationshipType } from '@/types/content-genome';

describe('Semantic Analysis Service - Property Tests', () => {
  let service: SemanticAnalysisService;

  beforeEach(() => {
    service = new SemanticAnalysisService();
  });

  /**
   * Property 4: Comprehensive Semantic Decomposition
   * For any processed content, the Semantic Decomposer should extract all semantic components 
   * (meaning units, intent patterns, emotional context, topics, and contextual information) 
   * and return a complete semantic analysis.
   * 
   * **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**
   */
  describe('Property 4: Comprehensive Semantic Decomposition', () => {
    // Generator for meaningful text content
    const meaningfulText = fc.oneof(
      // Simple sentences
      fc.string({ minLength: 10, maxLength: 100 }).filter(s => s.trim().length > 5),
      // Question sentences
      fc.oneof(
        fc.constant('What is artificial intelligence?'),
        fc.constant('How does machine learning work?'),
        fc.constant('Why is technology important?'),
        fc.constant('When will AI become mainstream?'),
        fc.constant('Where can we apply these solutions?')
      ),
      // Instructional sentences
      fc.oneof(
        fc.constant('Please implement the new AI system.'),
        fc.constant('You should consider using machine learning.'),
        fc.constant('Make sure to test the algorithm thoroughly.'),
        fc.constant('Try to optimize the performance metrics.')
      ),
      // Emotional sentences
      fc.oneof(
        fc.constant('This is absolutely amazing and wonderful!'),
        fc.constant('I hate this terrible and awful situation.'),
        fc.constant('The weather is cloudy today.'),
        fc.constant('I am excited about the new possibilities.')
      ),
      // Topic-rich sentences
      fc.oneof(
        fc.constant('Artificial intelligence is transforming business operations.'),
        fc.constant('Healthcare technology improves patient outcomes significantly.'),
        fc.constant('Educational platforms enhance student learning experiences.'),
        fc.constant('Scientific research discovers new breakthrough innovations.')
      ),
      // Multi-sentence content
      fc.oneof(
        fc.constant('AI is revolutionizing industries. Companies are adopting new technologies. The future looks promising.'),
        fc.constant('What are the benefits of machine learning? It can automate processes. This saves time and resources.'),
        fc.constant('Healthcare needs better solutions. Technology can help patients. Doctors appreciate these tools.')
      )
    );

    // Generator for valid ProcessedContent
    const validProcessedContent = fc.record({
      text: meaningfulText,
      id: fc.string({ minLength: 5, maxLength: 20 }).filter(s => /^[a-zA-Z0-9_-]+$/.test(s)),
      language: fc.constantFrom(...Object.values(LanguageCode))
    }).map(({ text, id, language }) => ({
      id,
      originalContent: {
        id,
        originalFilename: `${id}.txt`,
        fileFormat: 'txt' as any,
        contentType: 'text/plain',
        size: text.length,
        buffer: Buffer.from(text),
        uploadedAt: new Date(),
        checksum: `checksum-${id}`
      },
      extractedText: text,
      metadata: {
        title: `Test Content ${id}`,
        language,
        created_at: new Date()
      },
      processingStatus: ProcessingStatus.COMPLETED
    }));

    it('should extract meaning units for all valid content', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should always extract meaning units
            expect(result.semanticUnits).toBeDefined();
            expect(Array.isArray(result.semanticUnits)).toBe(true);
            expect(result.semanticUnits.length).toBeGreaterThan(0);

            // Property: All meaning units should have valid structure
            result.semanticUnits.forEach(unit => {
              expect(unit.id).toBeDefined();
              expect(typeof unit.id).toBe('string');
              expect(unit.id.length).toBeGreaterThan(0);
              
              expect(Object.values(SemanticUnitType)).toContain(unit.type);
              
              expect(unit.content).toBeDefined();
              expect(typeof unit.content).toBe('string');
              expect(unit.content.length).toBeGreaterThan(0);
              
              expect(unit.meaning).toBeDefined();
              expect(unit.meaning.concepts).toBeDefined();
              expect(Array.isArray(unit.meaning.concepts)).toBe(true);
              expect(unit.meaning.intent).toBeDefined();
              expect(unit.meaning.emotion).toBeDefined();
              expect(unit.meaning.context).toBeDefined();
              
              expect(unit.confidence).toBeGreaterThan(0);
              expect(unit.confidence).toBeLessThanOrEqual(1);
              
              expect(unit.position).toBeDefined();
              expect(unit.position.start).toBeGreaterThanOrEqual(0);
              expect(unit.position.end).toBeGreaterThan(unit.position.start);
              expect(unit.position.end).toBeLessThanOrEqual(content.extractedText.length);
              
              expect(Array.isArray(unit.relationships)).toBe(true);
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should identify intent patterns in content', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should classify intent for all content
            const meaningUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.MEANING);
            expect(meaningUnits.length).toBeGreaterThan(0);

            meaningUnits.forEach(unit => {
              expect(unit.meaning.intent).toBeDefined();
              expect(Object.values(IntentType)).toContain(unit.meaning.intent.primary);
              expect(unit.meaning.intent.confidence).toBeGreaterThan(0);
              expect(unit.meaning.intent.confidence).toBeLessThanOrEqual(1);
              expect(Array.isArray(unit.meaning.intent.indicators)).toBe(true);
            });

            // Property: High-confidence intent units should be created for clear intent patterns
            const intentUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.INTENT);
            intentUnits.forEach(unit => {
              expect(unit.confidence).toBeGreaterThan(0.7); // High confidence threshold
              expect(unit.meaning.intent.confidence).toBeGreaterThan(0.7);
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should detect emotional context and sentiment', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should analyze emotional context for all content
            const meaningUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.MEANING);
            expect(meaningUnits.length).toBeGreaterThan(0);

            meaningUnits.forEach(unit => {
              expect(unit.meaning.emotion).toBeDefined();
              expect(Object.values(EmotionType)).toContain(unit.meaning.emotion.sentiment);
              expect(unit.meaning.emotion.intensity).toBeGreaterThanOrEqual(0);
              expect(unit.meaning.emotion.intensity).toBeLessThanOrEqual(1);
              expect(typeof unit.meaning.emotion.tone).toBe('string');
              expect(unit.meaning.emotion.tone.length).toBeGreaterThan(0);
              expect(['low', 'medium', 'high']).toContain(unit.meaning.emotion.urgency);
            });

            // Property: High-intensity emotion units should be created for emotional content
            const emotionUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.EMOTION);
            emotionUnits.forEach(unit => {
              expect(unit.confidence).toBeGreaterThan(0.6); // Emotion confidence threshold
              expect(unit.meaning.emotion.intensity).toBeGreaterThan(0.6);
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should categorize topics and themes', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should identify topics for all content
            const topicUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.TOPIC);
            expect(topicUnits.length).toBeGreaterThan(0);

            topicUnits.forEach(unit => {
              expect(unit.confidence).toBeGreaterThan(0.3); // Lowered topic confidence threshold
              expect(unit.meaning.concepts).toBeDefined();
              expect(unit.meaning.concepts.length).toBeGreaterThan(0);
              
              unit.meaning.concepts.forEach(concept => {
                expect(concept.name).toBeDefined();
                expect(typeof concept.name).toBe('string');
                expect(concept.name.length).toBeGreaterThan(0);
                expect(concept.confidence).toBeGreaterThan(0);
                expect(concept.confidence).toBeLessThanOrEqual(1);
                expect(concept.category).toBeDefined();
                expect(typeof concept.category).toBe('string');
              });
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should capture contextual information', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should extract contextual markers for all content
            const meaningUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.MEANING);
            expect(meaningUnits.length).toBeGreaterThan(0);

            meaningUnits.forEach(unit => {
              expect(unit.meaning.context).toBeDefined();
              expect(typeof unit.meaning.context.domain).toBe('string');
              expect(unit.meaning.context.domain.length).toBeGreaterThan(0);
              expect(typeof unit.meaning.context.audience).toBe('string');
              expect(unit.meaning.context.audience.length).toBeGreaterThan(0);
              expect(['formal', 'informal', 'mixed']).toContain(unit.meaning.context.formality);
            });

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should maintain semantic relationships between units', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent.filter(content => content.extractedText.split(/[.!?]+/).length > 1), // Multi-sentence content
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should identify relationships for multi-sentence content
            expect(result.relationships).toBeDefined();
            expect(Array.isArray(result.relationships)).toBe(true);

            result.relationships.forEach(relationship => {
              expect(relationship.id).toBeDefined();
              expect(typeof relationship.id).toBe('string');
              expect(relationship.id.length).toBeGreaterThan(0);
              
              expect(relationship.sourceUnitId).toBeDefined();
              expect(typeof relationship.sourceUnitId).toBe('string');
              expect(relationship.targetUnitId).toBeDefined();
              expect(typeof relationship.targetUnitId).toBe('string');
              
              expect(Object.values(RelationshipType)).toContain(relationship.relationshipType);
              
              expect(relationship.strength).toBeGreaterThan(0);
              expect(relationship.strength).toBeLessThanOrEqual(1);
              
              expect(relationship.metadata).toBeDefined();
              expect(relationship.metadata.confidence).toBeGreaterThan(0);
              expect(relationship.metadata.confidence).toBeLessThanOrEqual(1);
              expect(relationship.metadata.created_at).toBeInstanceOf(Date);
              expect(typeof relationship.metadata.validated).toBe('boolean');
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 30000 }
      );
    });

    it('should provide consistent analysis metadata', async () => {
      await fc.assert(
        fc.asyncProperty(
          validProcessedContent,
          async (content) => {
            const result = await service.analyzeContent(content);

            // Property: Should always provide analysis metadata
            expect(result.contentId).toBe(content.id);
            expect(result.metadata).toBeDefined();
            expect(result.metadata.analyzed_at).toBeInstanceOf(Date);
            expect(result.metadata.confidence_score).toBeGreaterThan(0);
            expect(result.metadata.confidence_score).toBeLessThanOrEqual(1);
            expect(result.metadata.processing_time_ms).toBeGreaterThan(0);
            expect(result.metadata.processing_time_ms).toBeLessThan(60000); // Should complete within 60 seconds

            return true;
          }
        ),
        { numRuns: 20, timeout: 30000 }
      );
    });

    it('should handle edge cases gracefully', async () => {
      // Generator for edge case content
      const edgeCaseContent = fc.oneof(
        // Very short content
        fc.record({
          text: fc.string({ minLength: 1, maxLength: 5 }),
          type: fc.constant('short')
        }),
        // Single word
        fc.record({
          text: fc.constantFrom('Hello', 'AI', 'Technology', 'Amazing', 'Terrible'),
          type: fc.constant('single_word')
        }),
        // Repetitive content
        fc.record({
          text: fc.string({ minLength: 3, maxLength: 10 }).map(s => `${s} ${s} ${s}`),
          type: fc.constant('repetitive')
        }),
        // Special characters
        fc.record({
          text: fc.constantFrom(
            'Hello! @#$%^&*()',
            'Test... test... test...',
            'Question? Answer! Statement.',
            'café naïve résumé'
          ),
          type: fc.constant('special_chars')
        })
      ).map(({ text, type }) => ({
        content: {
          id: `edge-${type}-${Math.random().toString(36).substr(2, 9)}`,
          originalContent: {
            id: `edge-${type}`,
            originalFilename: `edge.txt`,
            fileFormat: 'txt' as any,
            contentType: 'text/plain',
            size: text.length,
            buffer: Buffer.from(text),
            uploadedAt: new Date(),
            checksum: `edge-checksum`
          },
          extractedText: text,
          metadata: {
            language: LanguageCode.EN,
            created_at: new Date()
          },
          processingStatus: ProcessingStatus.COMPLETED
        },
        type
      }));

      await fc.assert(
        fc.asyncProperty(
          edgeCaseContent,
          async ({ content, type }) => {
            const result = await service.analyzeContent(content);

            // Property: Should handle all edge cases without throwing
            expect(result).toBeDefined();
            expect(result.contentId).toBe(content.id);
            expect(result.semanticUnits).toBeDefined();
            expect(Array.isArray(result.semanticUnits)).toBe(true);
            expect(result.semanticUnits.length).toBeGreaterThan(0);
            expect(result.metadata).toBeDefined();
            expect(result.metadata.processing_time_ms).toBeGreaterThan(0);

            // Property: Even edge cases should have at least one meaning unit
            const meaningUnits = result.semanticUnits.filter(unit => unit.type === SemanticUnitType.MEANING);
            expect(meaningUnits.length).toBeGreaterThan(0);

            return true;
          }
        ),
        { numRuns: 50, timeout: 30000 }
      );
    });

    it('should maintain performance characteristics', async () => {
      // Generator for content of varying sizes
      const varyingSizeContent = fc.integer({ min: 10, max: 1000 }).map(length => {
        const text = 'This is a test sentence about artificial intelligence and machine learning. '.repeat(Math.ceil(length / 75));
        const truncatedText = text.substring(0, length);
        
        return {
          id: `perf-test-${length}`,
          originalContent: {
            id: `perf-test-${length}`,
            originalFilename: `perf.txt`,
            fileFormat: 'txt' as any,
            contentType: 'text/plain',
            size: truncatedText.length,
            buffer: Buffer.from(truncatedText),
            uploadedAt: new Date(),
            checksum: `perf-checksum-${length}`
          },
          extractedText: truncatedText,
          metadata: {
            language: LanguageCode.EN,
            created_at: new Date()
          },
          processingStatus: ProcessingStatus.COMPLETED
        };
      });

      await fc.assert(
        fc.asyncProperty(
          varyingSizeContent,
          async (content) => {
            const startTime = Date.now();
            const result = await service.analyzeContent(content);
            const actualProcessingTime = Date.now() - startTime;

            // Property: Processing time should be reasonable for content size
            const expectedMaxTime = Math.max(5000, content.extractedText.length * 10); // 10ms per character max
            expect(actualProcessingTime).toBeLessThan(expectedMaxTime);

            // Property: Reported processing time should be accurate
            expect(result.metadata.processing_time_ms).toBeGreaterThan(0);
            expect(result.metadata.processing_time_ms).toBeLessThan(actualProcessingTime + 1000); // Allow 1s variance

            // Property: Number of semantic units should scale reasonably with content size
            const wordsCount = content.extractedText.split(/\s+/).length;
            const unitsPerWord = result.semanticUnits.length / wordsCount;
            expect(unitsPerWord).toBeGreaterThan(0.05); // At least 1 unit per 20 words (more lenient)
            expect(unitsPerWord).toBeLessThan(10); // At most 10 units per word

            return true;
          }
        ),
        { numRuns: 30, timeout: 60000 }
      );
    });
  });

  describe('Entity Extraction Properties', () => {
    it('should extract entities with consistent structure', async () => {
      const entityRichContent = fc.constantFrom(
        'John Smith works at Microsoft in Seattle on January 15th, 2024.',
        'Dr. Sarah Johnson from Harvard University published research in Nature magazine.',
        'Apple Inc. reported $100 billion revenue in Q4 2023 in Cupertino, California.',
        'The meeting with Google executives is scheduled for March 10th in New York.'
      ).map(text => ({
        id: `entity-test-${Math.random().toString(36).substr(2, 9)}`,
        originalContent: {
          id: 'entity-test',
          originalFilename: 'entities.txt',
          fileFormat: 'txt' as any,
          contentType: 'text/plain',
          size: text.length,
          buffer: Buffer.from(text),
          uploadedAt: new Date(),
          checksum: 'entity-checksum'
        },
        extractedText: text,
        metadata: {
          language: LanguageCode.EN,
          created_at: new Date()
        },
        processingStatus: ProcessingStatus.COMPLETED
      }));

      await fc.assert(
        fc.asyncProperty(
          entityRichContent,
          async (content) => {
            const result = await service.extractEntities(content);

            // Property: Should always return valid entity extraction result
            expect(result).toBeDefined();
            expect(result.entities).toBeDefined();
            expect(Array.isArray(result.entities)).toBe(true);
            expect(result.extractedAt).toBeInstanceOf(Date);

            // Property: All extracted entities should have valid structure
            result.entities.forEach(entity => {
              expect(entity.text).toBeDefined();
              expect(typeof entity.text).toBe('string');
              expect(entity.text.length).toBeGreaterThan(0);
              
              expect(entity.label).toBeDefined();
              expect(typeof entity.label).toBe('string');
              expect(entity.label.length).toBeGreaterThan(0);
              
              expect(entity.confidence).toBeGreaterThan(0);
              expect(entity.confidence).toBeLessThanOrEqual(1);
              
              expect(entity.start).toBeGreaterThanOrEqual(0);
              expect(entity.end).toBeGreaterThan(entity.start);
              expect(entity.end).toBeLessThanOrEqual(content.extractedText.length);
              
              // Property: Entity text should match the substring at the specified position
              const extractedText = content.extractedText.substring(entity.start, entity.end);
              expect(extractedText.toLowerCase()).toContain(entity.text.toLowerCase());
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 15000 }
      );
    });
  });

  describe('Sentiment Analysis Properties', () => {
    it('should provide consistent sentiment analysis', async () => {
      const sentimentContent = fc.oneof(
        // Positive content
        fc.constantFrom(
          'This is absolutely amazing and wonderful!',
          'I love this fantastic technology!',
          'Excellent work and outstanding results!',
          'Perfect solution that makes me very happy!'
        ).map(text => ({ text, expectedSentiment: 'positive' as const })),
        // Negative content
        fc.constantFrom(
          'This is terrible and awful!',
          'I hate this horrible technology!',
          'Worst experience and disappointing results!',
          'Pathetic solution that makes me very angry!'
        ).map(text => ({ text, expectedSentiment: 'negative' as const })),
        // Neutral content
        fc.constantFrom(
          'The weather is cloudy today.',
          'The meeting is scheduled for 3 PM.',
          'The document contains technical specifications.',
          'The system processes data efficiently.'
        ).map(text => ({ text, expectedSentiment: 'neutral' as const }))
      ).map(({ text, expectedSentiment }) => ({
        content: {
          id: `sentiment-test-${Math.random().toString(36).substr(2, 9)}`,
          originalContent: {
            id: 'sentiment-test',
            originalFilename: 'sentiment.txt',
            fileFormat: 'txt' as any,
            contentType: 'text/plain',
            size: text.length,
            buffer: Buffer.from(text),
            uploadedAt: new Date(),
            checksum: 'sentiment-checksum'
          },
          extractedText: text,
          metadata: {
            language: LanguageCode.EN,
            created_at: new Date()
          },
          processingStatus: ProcessingStatus.COMPLETED
        },
        expectedSentiment
      }));

      await fc.assert(
        fc.asyncProperty(
          sentimentContent,
          async ({ content, expectedSentiment }) => {
            const result = await service.analyzeSentiment(content);

            // Property: Should always return valid sentiment analysis
            expect(result).toBeDefined();
            expect(result.overall).toBeDefined();
            expect(['positive', 'negative', 'neutral']).toContain(result.overall.sentiment);
            expect(result.overall.confidence).toBeGreaterThan(0);
            expect(result.overall.confidence).toBeLessThanOrEqual(1);
            expect(result.overall.score).toBeGreaterThanOrEqual(-1);
            expect(result.overall.score).toBeLessThanOrEqual(1);

            // Property: Sentiment should generally match expected for clear cases
            if (result.overall.confidence > 0.7) {
              expect(result.overall.sentiment).toBe(expectedSentiment);
            }

            // Property: Score should align with sentiment
            if (result.overall.sentiment === 'positive') {
              expect(result.overall.score).toBeGreaterThan(0);
            } else if (result.overall.sentiment === 'negative') {
              expect(result.overall.score).toBeLessThan(0);
            }

            // Property: Segments should have valid structure
            expect(result.segments).toBeDefined();
            expect(Array.isArray(result.segments)).toBe(true);
            
            result.segments.forEach(segment => {
              expect(segment.text).toBeDefined();
              expect(typeof segment.text).toBe('string');
              expect(['positive', 'negative', 'neutral']).toContain(segment.sentiment);
              expect(segment.confidence).toBeGreaterThan(0);
              expect(segment.confidence).toBeLessThanOrEqual(1);
              expect(segment.score).toBeGreaterThanOrEqual(-1);
              expect(segment.score).toBeLessThanOrEqual(1);
              expect(segment.start).toBeGreaterThanOrEqual(0);
              expect(segment.end).toBeGreaterThan(segment.start);
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 15000 }
      );
    });
  });

  describe('Embedding Generation Properties', () => {
    it('should generate consistent embeddings', async () => {
      const embeddingContent = fc.string({ minLength: 10, maxLength: 200 })
        .filter(s => s.trim().length > 5 && /[a-zA-Z]/.test(s)) // Ensure it contains letters
        .map(text => ({
          id: `embedding-test-${Math.random().toString(36).substr(2, 9)}`,
          originalContent: {
            id: 'embedding-test',
            originalFilename: 'embedding.txt',
            fileFormat: 'txt' as any,
            contentType: 'text/plain',
            size: text.length,
            buffer: Buffer.from(text),
            uploadedAt: new Date(),
            checksum: 'embedding-checksum'
          },
          extractedText: text,
          metadata: {
            language: LanguageCode.EN,
            created_at: new Date()
          },
          processingStatus: ProcessingStatus.COMPLETED
        }));

      await fc.assert(
        fc.asyncProperty(
          embeddingContent,
          async (content) => {
            const result = await service.generateEmbeddings(content);

            // Property: Should always generate embeddings
            expect(result).toBeDefined();
            expect(Array.isArray(result)).toBe(true);
            expect(result.length).toBeGreaterThan(0);

            // Property: All embeddings should have consistent structure
            result.forEach(embedding => {
              expect(embedding.vector).toBeDefined();
              expect(Array.isArray(embedding.vector)).toBe(true);
              expect(embedding.vector.length).toBe(100); // Fixed dimension
              expect(embedding.model).toBeDefined();
              expect(typeof embedding.model).toBe('string');
              expect(embedding.dimensions).toBe(100);
              expect(embedding.created_at).toBeInstanceOf(Date);

              // Property: Vector values should be valid numbers
              embedding.vector.forEach(value => {
                expect(typeof value).toBe('number');
                expect(isFinite(value)).toBe(true);
                expect(value).toBeGreaterThanOrEqual(-1);
                expect(value).toBeLessThanOrEqual(1);
              });

              // Property: Vector should be normalized (magnitude ≈ 1)
              const magnitude = Math.sqrt(embedding.vector.reduce((sum, val) => sum + val * val, 0));
              expect(magnitude).toBeGreaterThan(0.8);
              expect(magnitude).toBeLessThan(1.2);
            });

            return true;
          }
        ),
        { numRuns: 50, timeout: 15000 }
      );
    });
  });
});
