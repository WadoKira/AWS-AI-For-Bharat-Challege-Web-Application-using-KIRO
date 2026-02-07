/**
 * Language Detection Service
 * Implements automatic language identification with confidence scoring
 * and multi-language detection capabilities
 */

import { franc, francAll } from 'franc';
import langs from 'langs';
import { logger } from '@/utils/logger';
import { ILanguageDetectionService } from './interfaces';
import {
  LanguageDetectionResult,
  MultiLanguageResult,
  LanguageCode
} from '@/types/content-processing';
import { languageDetectionCacheService } from './language-detection-cache.service';

export class LanguageDetectionService implements ILanguageDetectionService {
  private customModelId?: string;
  private readonly minTextLength = 10;
  private readonly maxAlternatives = 5;
  private readonly confidenceThreshold = 0.5;

  /**
   * Detect the primary language of text content
   * @param content - Text content to analyze
   * @returns Language detection result with confidence score
   */
  async detectLanguage(content: string): Promise<LanguageDetectionResult> {
    try {
      // Validate input
      if (!content || typeof content !== 'string') {
        logger.warn('Invalid content provided for language detection', {
          contentType: typeof content,
          contentLength: content?.length
        });
        
        return {
          primaryLanguage: LanguageCode.EN,
          confidence: 0.1,
          alternativeLanguages: [],
          detectedAt: new Date()
        };
      }

      // Check cache first
      const cachedResult = await languageDetectionCacheService.getCachedDetection(content);
      if (cachedResult) {
        logger.debug('Returning cached language detection result', {
          primaryLanguage: cachedResult.primaryLanguage,
          confidence: cachedResult.confidence
        });
        return cachedResult;
      }

      const cleanContent = this.preprocessText(content);
      
      // Handle whitespace-only or very short content
      if (cleanContent.length === 0 || cleanContent.trim().length === 0) {
        logger.warn('Content is empty or whitespace-only', {
          originalLength: content.length,
          cleanLength: cleanContent.length
        });
        
        const fallbackResult: LanguageDetectionResult = {
          primaryLanguage: LanguageCode.EN,
          confidence: 0.1,
          alternativeLanguages: [],
          detectedAt: new Date()
        };

        return fallbackResult;
      }
      
      if (cleanContent.length < this.minTextLength) {
        logger.warn('Text too short for reliable language detection', {
          length: cleanContent.length,
          minLength: this.minTextLength
        });
      }

      // Use franc to detect language
      const detectedCode = franc(cleanContent);
      
      if (detectedCode === 'und') {
        // Undetermined language - try with all results to get alternatives
        const allResults = francAll(cleanContent);
        
        if (allResults.length > 1) {
          const bestGuess = allResults[1]; // Skip 'und' which is first
          const languageInfo = this.getLanguageInfo(bestGuess[0]);
          
          const result: LanguageDetectionResult = {
            primaryLanguage: this.mapToLanguageCode(languageInfo?.['1'] || 'en'),
            confidence: Math.max(bestGuess[1], 0.1), // Minimum confidence for uncertain detection
            alternativeLanguages: this.extractAlternatives(allResults.slice(2)),
            detectedAt: new Date()
          };

          // Cache the result
          await languageDetectionCacheService.cacheDetection(content, result);
          
          return result;
        }
        
        // Fallback to English if completely undetermined
        const fallbackResult: LanguageDetectionResult = {
          primaryLanguage: LanguageCode.EN,
          confidence: 0.1,
          alternativeLanguages: [],
          detectedAt: new Date()
        };

        // Don't cache very low confidence results
        return fallbackResult;
      }

      // Get language information
      const languageInfo = this.getLanguageInfo(detectedCode);
      const primaryLanguage = this.mapToLanguageCode(languageInfo?.['1'] || 'en');
      
      // Get all results for alternatives and confidence calculation
      const allResults = francAll(cleanContent);
      const primaryResult = allResults.find(([code]: [string, number]) => code === detectedCode);
      const confidence = primaryResult ? primaryResult[1] : 0.5;
      
      // Extract alternative languages (excluding the primary language)
      const alternatives = this.extractAlternatives(
        allResults.filter(([code]: [string, number]) => {
          const languageInfo = this.getLanguageInfo(code);
          const mappedLanguage = this.mapToLanguageCode(languageInfo?.['1'] || 'en');
          return mappedLanguage !== primaryLanguage;
        })
      );

      const result: LanguageDetectionResult = {
        primaryLanguage,
        confidence: Math.min(Math.max(confidence, 0.1), 1.0), // Clamp between 0.1 and 1.0
        alternativeLanguages: alternatives,
        detectedAt: new Date()
      };

      logger.info('Language detection completed', {
        primaryLanguage: result.primaryLanguage,
        confidence: result.confidence,
        alternativesCount: alternatives.length,
        textLength: cleanContent.length
      });

      // Cache the result
      await languageDetectionCacheService.cacheDetection(content, result);

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Language detection failed', { error: errorMessage, contentLength: content?.length });
      
      // Return fallback result
      return {
        primaryLanguage: LanguageCode.EN,
        confidence: 0.1,
        alternativeLanguages: [],
        detectedAt: new Date()
      };
    }
  }

  /**
   * Detect multiple languages in mixed-language content
   * @param content - Text content that may contain multiple languages
   * @returns Multi-language detection result with segments
   */
  async detectMultipleLanguages(content: string): Promise<MultiLanguageResult> {
    try {
      // Validate input
      if (!content || typeof content !== 'string') {
        logger.warn('Invalid content provided for multi-language detection', {
          contentType: typeof content,
          contentLength: content?.length
        });
        
        return {
          languages: [{
            language: LanguageCode.EN,
            confidence: 0.1,
            segments: [{
              start: 0,
              end: 0,
              text: ''
            }]
          }],
          dominantLanguage: LanguageCode.EN
        };
      }

      // Check cache first
      const cachedResult = await languageDetectionCacheService.getCachedMultiDetection(content);
      if (cachedResult) {
        logger.debug('Returning cached multi-language detection result', {
          languagesCount: cachedResult.languages.length,
          dominantLanguage: cachedResult.dominantLanguage
        });
        return cachedResult;
      }

      const cleanContent = this.preprocessText(content);
      
      // Split content into segments (sentences/paragraphs)
      const segments = this.segmentText(cleanContent);
      
      const languageSegments: MultiLanguageResult['languages'] = [];
      const languageCounts = new Map<LanguageCode, number>();

      // Analyze each segment
      for (let i = 0; i < segments.length; i++) {
        const segment = segments[i];
        
        const detection = await this.detectLanguage(segment.text);
        
        if (detection.confidence >= this.confidenceThreshold || segment.text.length < this.minTextLength) {
          // Find or create language entry
          let languageEntry = languageSegments.find(
            lang => lang.language === detection.primaryLanguage
          );
          
          if (!languageEntry) {
            languageEntry = {
              language: detection.primaryLanguage,
              confidence: detection.confidence,
              segments: []
            };
            languageSegments.push(languageEntry);
          }
          
          // Add segment
          languageEntry.segments.push({
            start: segment.start,
            end: segment.end,
            text: segment.text
          });
          
          // Update confidence (weighted average)
          const totalSegments = languageEntry.segments.length;
          languageEntry.confidence = (
            (languageEntry.confidence * (totalSegments - 1) + detection.confidence) / totalSegments
          );
          
          // Count language occurrences
          languageCounts.set(
            detection.primaryLanguage,
            (languageCounts.get(detection.primaryLanguage) || 0) + segment.text.length
          );
        }
      }

      // If no segments were processed (all too short or low confidence), fallback to single language detection
      if (languageSegments.length === 0) {
        const fallbackDetection = await this.detectLanguage(cleanContent);
        languageSegments.push({
          language: fallbackDetection.primaryLanguage,
          confidence: fallbackDetection.confidence,
          segments: [{
            start: 0,
            end: cleanContent.length,
            text: cleanContent
          }]
        });
        languageCounts.set(fallbackDetection.primaryLanguage, cleanContent.length);
      }

      // Determine dominant language
      let dominantLanguage = LanguageCode.EN;
      let maxCount = 0;
      
      for (const [language, count] of languageCounts.entries()) {
        if (count > maxCount) {
          maxCount = count;
          dominantLanguage = language;
        }
      }

      // Sort languages by confidence
      languageSegments.sort((a, b) => b.confidence - a.confidence);

      // If all segments are the same language, merge them into one segment
      if (languageSegments.length === 1 && segments.length > 1) {
        const singleLanguage = languageSegments[0];
        const mergedSegment = {
          start: Math.min(...singleLanguage.segments.map(s => s.start)),
          end: Math.max(...singleLanguage.segments.map(s => s.end)),
          text: cleanContent
        };
        singleLanguage.segments = [mergedSegment];
      }

      const result: MultiLanguageResult = {
        languages: languageSegments,
        dominantLanguage
      };

      logger.info('Multi-language detection completed', {
        languagesDetected: languageSegments.length,
        dominantLanguage,
        totalSegments: segments.length
      });

      // Cache the result
      await languageDetectionCacheService.cacheMultiDetection(content, result);

      return result;

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Multi-language detection failed', { error: errorMessage });
      
      // Fallback to single language detection
      const fallbackDetection = await this.detectLanguage(content);
      
      return {
        languages: [{
          language: fallbackDetection.primaryLanguage,
          confidence: fallbackDetection.confidence,
          segments: [{
            start: 0,
            end: content.length,
            text: content
          }]
        }],
        dominantLanguage: fallbackDetection.primaryLanguage
      };
    }
  }

  /**
   * Set a custom language detection model
   * @param modelId - Identifier for the custom model
   */
  async setCustomModel(modelId: string): Promise<void> {
    logger.info('Setting custom language detection model', { modelId });
    this.customModelId = modelId;
    // Note: franc doesn't support custom models, but we store the preference
    // for potential future integration with other libraries
  }

  /**
   * Get confidence score for a specific language hypothesis
   * @param content - Text content to analyze
   * @param language - Language code to test
   * @returns Confidence score between 0 and 1
   */
  async getDetectionConfidence(content: string, language: LanguageCode): Promise<number> {
    try {
      // Handle empty or invalid content
      if (!content || typeof content !== 'string') {
        return 0;
      }

      // Check cache first
      const cachedConfidence = await languageDetectionCacheService.getCachedConfidence(content, language);
      if (cachedConfidence !== null) {
        logger.debug('Returning cached confidence score', {
          language,
          confidence: cachedConfidence
        });
        return cachedConfidence;
      }

      const cleanContent = this.preprocessText(content);
      
      // Handle empty or whitespace-only content
      if (cleanContent.length === 0 || cleanContent.trim().length === 0) {
        return 0;
      }
      
      const allResults = francAll(cleanContent);
      
      // Find the target language in results
      const iso639_3 = this.languageCodeToIso639_3(language);
      const result = allResults.find(([code]: [string, number]) => code === iso639_3);
      
      const confidence = result ? Math.min(Math.max(result[1], 0), 1) : 0;

      // Cache the confidence score
      await languageDetectionCacheService.cacheConfidence(content, language, confidence);
      
      return confidence;
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Confidence calculation failed', { error: errorMessage, language });
      return 0;
    }
  }

  /**
   * Batch process multiple content items for language detection
   * @param contentItems - Array of content items to process
   * @param options - Batch processing options
   * @returns Array of detection results with item IDs
   */
  async detectLanguageBatch(
    contentItems: Array<{ id: string; content: string }>,
    options: {
      maxConcurrency?: number;
      includeAlternatives?: boolean;
      minConfidence?: number;
    } = {}
  ): Promise<Array<{
    id: string;
    result: LanguageDetectionResult;
    error?: string;
  }>> {
    const {
      maxConcurrency = 5,
      includeAlternatives = true,
      minConfidence = 0.1
    } = options;

    logger.info('Starting batch language detection', {
      itemCount: contentItems.length,
      maxConcurrency,
      includeAlternatives,
      minConfidence
    });

    const results: Array<{
      id: string;
      result: LanguageDetectionResult;
      error?: string;
    }> = [];

    // Process items in batches to control concurrency
    for (let i = 0; i < contentItems.length; i += maxConcurrency) {
      const batch = contentItems.slice(i, i + maxConcurrency);
      
      const batchPromises = batch.map(async (item) => {
        try {
          const result = await this.detectLanguage(item.content);
          
          // Filter out low confidence results if requested
          if (result.confidence < minConfidence) {
            return {
              id: item.id,
              result: {
                ...result,
                alternativeLanguages: includeAlternatives ? result.alternativeLanguages : []
              },
              error: `Low confidence detection: ${result.confidence.toFixed(3)}`
            };
          }

          return {
            id: item.id,
            result: {
              ...result,
              alternativeLanguages: includeAlternatives ? result.alternativeLanguages : []
            }
          };

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          logger.error('Batch item processing failed', {
            itemId: item.id,
            error: errorMessage
          });

          return {
            id: item.id,
            result: {
              primaryLanguage: LanguageCode.EN,
              confidence: 0.1,
              alternativeLanguages: [],
              detectedAt: new Date()
            },
            error: errorMessage
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Log progress
      logger.debug('Batch processing progress', {
        processed: results.length,
        total: contentItems.length,
        percentage: Math.round((results.length / contentItems.length) * 100)
      });
    }

    logger.info('Batch language detection completed', {
      totalItems: contentItems.length,
      successfulItems: results.filter(r => !r.error).length,
      failedItems: results.filter(r => r.error).length
    });

    return results;
  }

  /**
   * Batch process multiple content items for multi-language detection
   * @param contentItems - Array of content items to process
   * @param options - Batch processing options
   * @returns Array of multi-language detection results with item IDs
   */
  async detectMultipleLanguagesBatch(
    contentItems: Array<{ id: string; content: string }>,
    options: {
      maxConcurrency?: number;
      minConfidence?: number;
    } = {}
  ): Promise<Array<{
    id: string;
    result: MultiLanguageResult;
    error?: string;
  }>> {
    const {
      maxConcurrency = 3, // Lower concurrency for more intensive operation
      minConfidence = 0.5
    } = options;

    logger.info('Starting batch multi-language detection', {
      itemCount: contentItems.length,
      maxConcurrency,
      minConfidence
    });

    const results: Array<{
      id: string;
      result: MultiLanguageResult;
      error?: string;
    }> = [];

    // Process items in batches to control concurrency
    for (let i = 0; i < contentItems.length; i += maxConcurrency) {
      const batch = contentItems.slice(i, i + maxConcurrency);
      
      const batchPromises = batch.map(async (item) => {
        try {
          const result = await this.detectMultipleLanguages(item.content);
          
          // Filter languages by confidence
          const filteredLanguages = result.languages.filter(
            lang => lang.confidence >= minConfidence
          );

          return {
            id: item.id,
            result: {
              ...result,
              languages: filteredLanguages
            }
          };

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          logger.error('Batch multi-language item processing failed', {
            itemId: item.id,
            error: errorMessage
          });

          return {
            id: item.id,
            result: {
              languages: [{
                language: LanguageCode.EN,
                confidence: 0.1,
                segments: [{
                  start: 0,
                  end: item.content.length,
                  text: item.content
                }]
              }],
              dominantLanguage: LanguageCode.EN
            },
            error: errorMessage
          };
        }
      });

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);

      // Log progress
      logger.debug('Batch multi-language processing progress', {
        processed: results.length,
        total: contentItems.length,
        percentage: Math.round((results.length / contentItems.length) * 100)
      });
    }

    logger.info('Batch multi-language detection completed', {
      totalItems: contentItems.length,
      successfulItems: results.filter(r => !r.error).length,
      failedItems: results.filter(r => r.error).length
    });

    return results;
  }

  /**
   * Preprocess text for better language detection
   * @param text - Raw text input
   * @returns Cleaned text
   */
  private preprocessText(text: string): string {
    return text
      .trim()
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu, '') // Keep letters, numbers, punctuation, separators
      .substring(0, 10000); // Limit length for performance
  }

  /**
   * Segment text into analyzable chunks
   * @param text - Text to segment
   * @returns Array of text segments with positions
   */
  private segmentText(text: string): Array<{text: string, start: number, end: number}> {
    // Split by sentences and paragraphs
    const sentences = text.split(/[.!?]+|\n\n+/);
    const segments: Array<{text: string, start: number, end: number}> = [];
    
    let currentPos = 0;
    
    for (const sentence of sentences) {
      const trimmed = sentence.trim();
      if (trimmed.length > 0) {
        const start = text.indexOf(trimmed, currentPos);
        const end = start + trimmed.length;
        
        segments.push({
          text: trimmed,
          start,
          end
        });
        
        currentPos = end;
      }
    }
    
    return segments;
  }

  /**
   * Extract alternative language suggestions
   * @param results - Franc detection results
   * @returns Array of alternative languages with confidence
   */
  private extractAlternatives(
    results: Array<[string, number]>
  ): Array<{language: LanguageCode, confidence: number}> {
    const seenLanguages = new Set<LanguageCode>();
    
    return results
      .slice(0, this.maxAlternatives * 2) // Get more results to filter duplicates
      .map(([code, confidence]) => {
        const languageInfo = this.getLanguageInfo(code);
        return {
          language: this.mapToLanguageCode(languageInfo?.['1'] || 'en'),
          confidence: Math.min(Math.max(confidence, 0), 1)
        };
      })
      .filter(alt => {
        // Filter out very low confidence alternatives and duplicates
        if (alt.confidence <= 0.1) return false;
        if (seenLanguages.has(alt.language)) return false;
        
        seenLanguages.add(alt.language);
        return true;
      })
      .slice(0, this.maxAlternatives); // Limit to max alternatives after filtering
  }

  /**
   * Get language information from ISO 639-3 code
   * @param iso639_3 - ISO 639-3 language code
   * @returns Language information object
   */
  private getLanguageInfo(iso639_3: string): any {
    return langs.where('3', iso639_3);
  }

  /**
   * Map ISO 639-1 code to our LanguageCode enum
   * @param iso639_1 - ISO 639-1 language code
   * @returns LanguageCode enum value
   */
  private mapToLanguageCode(iso639_1: string): LanguageCode {
    const mapping: Record<string, LanguageCode> = {
      'en': LanguageCode.EN,
      'es': LanguageCode.ES,
      'fr': LanguageCode.FR,
      'de': LanguageCode.DE,
      'hi': LanguageCode.HI,
      'zh': LanguageCode.ZH,
      'ar': LanguageCode.AR,
      'pt': LanguageCode.PT,
      'ru': LanguageCode.RU,
      'ja': LanguageCode.JA
    };
    
    return mapping[iso639_1.toLowerCase()] || LanguageCode.EN;
  }

  /**
   * Convert LanguageCode to ISO 639-3 for franc compatibility
   * @param languageCode - Our LanguageCode enum
   * @returns ISO 639-3 code
   */
  private languageCodeToIso639_3(languageCode: LanguageCode): string {
    const mapping: Record<LanguageCode, string> = {
      [LanguageCode.EN]: 'eng',
      [LanguageCode.ES]: 'spa',
      [LanguageCode.FR]: 'fra',
      [LanguageCode.DE]: 'deu',
      [LanguageCode.HI]: 'hin',
      [LanguageCode.ZH]: 'cmn',
      [LanguageCode.AR]: 'arb',
      [LanguageCode.PT]: 'por',
      [LanguageCode.RU]: 'rus',
      [LanguageCode.JA]: 'jpn'
    };
    
    return mapping[languageCode] || 'eng';
  }
}

// Export singleton instance
export const languageDetectionService = new LanguageDetectionService();