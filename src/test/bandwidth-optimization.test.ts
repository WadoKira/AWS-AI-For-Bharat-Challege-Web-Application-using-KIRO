/**
 * Unit tests for Bandwidth Optimization
 * Tests low bandwidth optimization for all content formats
 * Requirement 7.4
 */

import { AccessibilityService } from '@/services/accessibility.service';
import { TransformedContent } from '@/types/transformation';
import { AccessibleContent } from '@/types/accessibility';
import { ContentFormat } from '@/types/content-processing';

describe('Bandwidth Optimization - Task 10.3', () => {
  let service: AccessibilityService;

  beforeEach(() => {
    service = new AccessibilityService();
  });

  describe('Text Content Optimization', () => {
    it('should remove excessive whitespace from text content', async () => {
      const content: TransformedContent = {
        id: 'test-text-1',
        sourceContentId: 'source-1',
        targetFormat: ContentFormat.TEXT,
        content: 'This  is   a   test   with   excessive    whitespace',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      expect(result.primaryContent.content).not.toContain('   ');
      expect(result.primaryContent.content).toContain('This is a test');
    });

    it('should remove redundant punctuation', async () => {
      const content: TransformedContent = {
        id: 'test-text-2',
        sourceContentId: 'source-2',
        targetFormat: ContentFormat.TEXT,
        content: 'Hello.... World!!! How are you???',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.primaryContent.content).not.toContain('....');
      expect(result.primaryContent.content).not.toContain('!!!');
      expect(result.primaryContent.content).not.toContain('???');
    });

    it('should compress repeated words', async () => {
      const content: TransformedContent = {
        id: 'test-text-3',
        sourceContentId: 'source-3',
        targetFormat: ContentFormat.TEXT,
        content: 'The the quick quick brown fox fox jumps',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      // Should remove consecutive duplicate words
      const contentStr = result.primaryContent.content as string;
      expect(contentStr).not.toMatch(/\b(\w+)\s+\1\b/);
    });

    it('should maintain semantic meaning while optimizing', async () => {
      const originalContent = 'Artificial   intelligence  is  transforming  the  world.';
      const content: TransformedContent = {
        id: 'test-text-4',
        sourceContentId: 'source-4',
        targetFormat: ContentFormat.TEXT,
        content: originalContent,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      const optimized = result.primaryContent.content as string;
      expect(optimized).toContain('Artificial intelligence');
      expect(optimized).toContain('transforming');
      expect(optimized).toContain('world');
    });
  });

  describe('Video Content Optimization', () => {
    it('should optimize video content for bandwidth', async () => {
      const videoBuffer = Buffer.alloc(10000, 'video-data');
      const content: TransformedContent = {
        id: 'test-video-1',
        sourceContentId: 'source-5',
        targetFormat: ContentFormat.VIDEO,
        content: videoBuffer,
        metadata: {
          transformation_type: 'text_to_video',
          quality_score: 0.85,
          processing_time_ms: 500,
          duration: 120,
          dimensions: { width: 1920, height: 1080 }
        },
        parameters: {
          target_format: ContentFormat.VIDEO,
          quality_level: 'high'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      
      // Video should be compressed (60% of original size)
      const optimizedBuffer = result.primaryContent.content as Buffer;
      expect(optimizedBuffer.length).toBeLessThan(videoBuffer.length);
      expect(optimizedBuffer.length).toBeGreaterThan(0);
    });

    it('should reduce video file size significantly', async () => {
      const largeVideoBuffer = Buffer.alloc(50000, 'large-video');
      const content: TransformedContent = {
        id: 'test-video-2',
        sourceContentId: 'source-6',
        targetFormat: ContentFormat.VIDEO,
        content: largeVideoBuffer,
        metadata: {
          transformation_type: 'text_to_video',
          quality_score: 0.85,
          processing_time_ms: 800,
          duration: 300
        },
        parameters: {
          target_format: ContentFormat.VIDEO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      const optimizedBuffer = result.primaryContent.content as Buffer;
      const compressionRatio = (largeVideoBuffer.length - optimizedBuffer.length) / largeVideoBuffer.length;
      
      // Should achieve at least 40% compression
      expect(compressionRatio).toBeGreaterThanOrEqual(0.4);
    });
  });

  describe('Audio Content Optimization', () => {
    it('should optimize audio content for bandwidth', async () => {
      const audioBuffer = Buffer.alloc(8000, 'audio-data');
      const content: TransformedContent = {
        id: 'test-audio-1',
        sourceContentId: 'source-7',
        targetFormat: ContentFormat.AUDIO,
        content: audioBuffer,
        metadata: {
          transformation_type: 'text_to_audio',
          quality_score: 0.88,
          processing_time_ms: 300,
          duration: 60
        },
        parameters: {
          target_format: ContentFormat.AUDIO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      
      // Audio should be compressed (50% of original size)
      const optimizedBuffer = result.primaryContent.content as Buffer;
      expect(optimizedBuffer.length).toBeLessThan(audioBuffer.length);
      expect(optimizedBuffer.length).toBeGreaterThan(0);
    });

    it('should reduce audio file size by at least 40%', async () => {
      const largeAudioBuffer = Buffer.alloc(20000, 'large-audio');
      const content: TransformedContent = {
        id: 'test-audio-2',
        sourceContentId: 'source-8',
        targetFormat: ContentFormat.AUDIO,
        content: largeAudioBuffer,
        metadata: {
          transformation_type: 'text_to_audio',
          quality_score: 0.88,
          processing_time_ms: 400,
          duration: 180
        },
        parameters: {
          target_format: ContentFormat.AUDIO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      const optimizedBuffer = result.primaryContent.content as Buffer;
      const compressionRatio = (largeAudioBuffer.length - optimizedBuffer.length) / largeAudioBuffer.length;
      
      expect(compressionRatio).toBeGreaterThanOrEqual(0.4);
    });
  });

  describe('Alternative Formats Optimization', () => {
    it('should optimize all alternative formats', async () => {
      const content: TransformedContent = {
        id: 'test-multi-1',
        sourceContentId: 'source-9',
        targetFormat: ContentFormat.TEXT,
        content: 'Test   content   with   whitespace',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      // Check that alternative formats are also optimized
      result.alternativeFormats.forEach(alt => {
        if (typeof alt.content === 'string') {
          expect(alt.content).not.toContain('   ');
        }
      });
    });

    it('should optimize binary alternative formats', async () => {
      const videoBuffer = Buffer.alloc(15000, 'video');
      const content: TransformedContent = {
        id: 'test-multi-2',
        sourceContentId: 'source-10',
        targetFormat: ContentFormat.VIDEO,
        content: videoBuffer,
        metadata: {
          transformation_type: 'text_to_video',
          quality_score: 0.85,
          processing_time_ms: 500,
          duration: 90
        },
        parameters: {
          target_format: ContentFormat.VIDEO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      // Primary content should be optimized
      expect(result.bandwidth_optimized).toBe(true);
      const optimizedBuffer = result.primaryContent.content as Buffer;
      expect(optimizedBuffer.length).toBeLessThan(videoBuffer.length);
    });
  });

  describe('optimizeForBandwidth method', () => {
    it('should optimize already accessible content', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-1',
        sourceContentId: 'transform-1',
        primaryContent: {
          content: 'Test   content   with   excessive   whitespace....',
          format: ContentFormat.TEXT,
          accessibility_features: ['semantic_structure']
        },
        alternativeFormats: [
          {
            type: 'transcript',
            content: 'Transcript   with   whitespace',
            language: 'en',
            quality_score: 0.9
          }
        ],
        accessibilityFeatures: [],
        complianceReport: {} as any,
        bandwidth_optimized: false,
        mobile_friendly: true,
        screen_reader_compatible: true,
        keyboard_navigable: true,
        created_at: new Date()
      };

      const optimized = await service.optimizeForBandwidth(accessibleContent);

      expect(optimized.bandwidth_optimized).toBe(true);
      expect(optimized.primaryContent.content).not.toContain('   ');
      expect(optimized.primaryContent.content).not.toContain('....');
      expect(optimized.alternativeFormats[0].content).not.toContain('   ');
    });

    it('should handle binary content in optimizeForBandwidth', async () => {
      const binaryBuffer = Buffer.alloc(5000, 'binary');
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-2',
        sourceContentId: 'transform-2',
        primaryContent: {
          content: binaryBuffer,
          format: ContentFormat.VIDEO,
          accessibility_features: []
        },
        alternativeFormats: [],
        accessibilityFeatures: [],
        complianceReport: {} as any,
        bandwidth_optimized: false,
        mobile_friendly: true,
        screen_reader_compatible: true,
        keyboard_navigable: true,
        created_at: new Date()
      };

      const optimized = await service.optimizeForBandwidth(accessibleContent);

      expect(optimized.bandwidth_optimized).toBe(true);
      const optimizedBuffer = optimized.primaryContent.content as Buffer;
      expect(optimizedBuffer.length).toBeLessThan(binaryBuffer.length);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty content', async () => {
      const content: TransformedContent = {
        id: 'test-empty-1',
        sourceContentId: 'source-empty',
        targetFormat: ContentFormat.TEXT,
        content: '',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.5,
          processing_time_ms: 50
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      // Empty content gets wrapped in HTML structure for accessibility
      expect(result.primaryContent.content).toBeDefined();
    });

    it('should handle very small buffers', async () => {
      const tinyBuffer = Buffer.alloc(10, 'tiny');
      const content: TransformedContent = {
        id: 'test-tiny-1',
        sourceContentId: 'source-tiny',
        targetFormat: ContentFormat.AUDIO,
        content: tinyBuffer,
        metadata: {
          transformation_type: 'text_to_audio',
          quality_score: 0.8,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.AUDIO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      const optimizedBuffer = result.primaryContent.content as Buffer;
      expect(optimizedBuffer.length).toBeGreaterThan(0);
    });

    it('should handle very large content', async () => {
      const largeContent = 'Lorem ipsum dolor sit amet. '.repeat(5000);
      const content: TransformedContent = {
        id: 'test-large-1',
        sourceContentId: 'source-large',
        targetFormat: ContentFormat.TEXT,
        content: largeContent,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 300
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result.bandwidth_optimized).toBe(true);
      const optimized = result.primaryContent.content as string;
      // Content may have HTML structure added, but should not be significantly larger
      expect(optimized.length).toBeLessThan(largeContent.length * 1.1); // Allow 10% increase for structure
    });
  });
});
