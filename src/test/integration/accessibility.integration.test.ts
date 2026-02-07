/**
 * Integration tests for Accessibility Enhancement Engine
 * Tests the complete workflow from content transformation to accessibility enhancement
 */

import { AccessibilityService } from '@/services/accessibility.service';
import { TransformedContent } from '@/types/transformation';
import { ContentFormat } from '@/types/content-processing';
import { AccessibilityStandard } from '@/types/accessibility';

describe('Accessibility Enhancement Engine - Integration Tests', () => {
  let service: AccessibilityService;

  beforeEach(() => {
    service = new AccessibilityService();
  });

  describe('Complete Accessibility Enhancement Workflow', () => {
    it('should enhance text content with all accessibility features (Req 7.1, 7.2, 7.3)', async () => {
      // Arrange: Create a realistic text content
      const textContent: TransformedContent = {
        id: 'integration-text-1',
        sourceContentId: 'source-1',
        targetFormat: ContentFormat.TEXT,
        content: `
          Introduction to Artificial Intelligence
          
          Artificial intelligence (AI) is revolutionizing how we interact with technology.
          From virtual assistants to autonomous vehicles, AI is everywhere.
          
          Machine Learning Fundamentals
          
          Machine learning is a subset of AI that enables systems to learn from data.
          Deep learning, a branch of machine learning, uses neural networks.
          
          Applications in Healthcare
          
          AI is transforming healthcare through diagnostic tools and personalized medicine.
          Medical imaging analysis has improved significantly with AI assistance.
        `,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.92,
          processing_time_ms: 150
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'high'
        },
        created_at: new Date()
      };

      // Act: Enhance accessibility
      const result = await service.enhanceAccessibility(textContent);

      // Assert: Verify all accessibility features are present
      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.sourceContentId).toBe(textContent.id);

      // Requirement 7.2: Alternative text for non-text content
      expect(result.alternativeFormats).toBeDefined();
      expect(result.alternativeFormats.length).toBeGreaterThan(0);
      
      const largePrint = result.alternativeFormats.find(f => f.type === 'large_print');
      expect(largePrint).toBeDefined();
      expect(largePrint?.quality_score).toBeGreaterThan(0.8);

      // Requirement 7.3: Proper heading structure and navigation
      expect(result.primaryContent.content).toContain('main');
      expect(result.primaryContent.content).toContain('role="main"');
      expect(result.primaryContent.content).toContain('Skip to main content');

      // Verify accessibility features
      const featureTypes = result.accessibilityFeatures.map(f => f.feature_type);
      expect(featureTypes).toContain('semantic_structure');
      expect(featureTypes).toContain('heading_structure');
      expect(featureTypes).toContain('keyboard_navigation');
      expect(featureTypes).toContain('skip_navigation');
      expect(featureTypes).toContain('screen_reader');

      // Verify compliance report
      expect(result.complianceReport).toBeDefined();
      expect(result.complianceReport.overall_score).toBeGreaterThan(0.7);
      expect(result.complianceReport.passed_criteria.length).toBeGreaterThan(0);

      // Verify bandwidth optimization (Requirement 7.4)
      expect(result.bandwidth_optimized).toBe(true);

      // Verify other accessibility flags
      expect(result.mobile_friendly).toBe(true);
      expect(result.screen_reader_compatible).toBe(true);
      expect(result.keyboard_navigable).toBe(true);
    });

    it('should enhance video content with audio descriptions (Req 7.1)', async () => {
      // Arrange: Create video content
      const videoContent: TransformedContent = {
        id: 'integration-video-1',
        sourceContentId: 'source-2',
        targetFormat: ContentFormat.VIDEO,
        content: Buffer.from('mock-video-data'),
        metadata: {
          transformation_type: 'text_to_video',
          quality_score: 0.88,
          processing_time_ms: 500,
          duration: 180,
          dimensions: { width: 1920, height: 1080 }
        },
        parameters: {
          target_format: ContentFormat.VIDEO,
          quality_level: 'high'
        },
        created_at: new Date()
      };

      // Act: Enhance accessibility
      const result = await service.enhanceAccessibility(videoContent);

      // Assert: Verify audio descriptions are generated (Requirement 7.1)
      const audioDescription = result.alternativeFormats.find(
        f => f.type === 'audio_description'
      );
      expect(audioDescription).toBeDefined();
      expect(audioDescription?.content).toBeDefined();
      expect(typeof audioDescription?.content).toBe('string');
      
      // Audio description should mention visual elements
      const description = audioDescription?.content as string;
      expect(description).toContain('dimensions');
      expect(description).toContain('1920x1080');
      expect(description).toContain('duration');

      // Verify transcript is also provided
      const transcript = result.alternativeFormats.find(f => f.type === 'transcript');
      expect(transcript).toBeDefined();

      // Verify audio description feature is listed
      const audioDescFeature = result.accessibilityFeatures.find(
        f => f.feature_type === 'audio_description'
      );
      expect(audioDescFeature).toBeDefined();
      expect(audioDescFeature?.effectiveness_score).toBeGreaterThan(0.8);
    });

    it('should enhance audio content with captions and transcripts (Req 7.2)', async () => {
      // Arrange: Create audio content
      const audioContent: TransformedContent = {
        id: 'integration-audio-1',
        sourceContentId: 'source-3',
        targetFormat: ContentFormat.AUDIO,
        content: Buffer.from('mock-audio-data'),
        metadata: {
          transformation_type: 'text_to_audio',
          quality_score: 0.90,
          processing_time_ms: 300,
          duration: 120
        },
        parameters: {
          target_format: ContentFormat.AUDIO,
          quality_level: 'high'
        },
        created_at: new Date()
      };

      // Act: Enhance accessibility
      const result = await service.enhanceAccessibility(audioContent);

      // Assert: Verify captions and transcripts (Requirement 7.2)
      const captions = result.alternativeFormats.find(f => f.type === 'captions');
      expect(captions).toBeDefined();
      expect(captions?.content).toBeDefined();
      
      // Captions should have timestamp format
      const captionContent = captions?.content as string;
      expect(captionContent).toMatch(/\d{2}:\d{2}:\d{2},\d{3}/); // Timestamp format

      const transcript = result.alternativeFormats.find(f => f.type === 'transcript');
      expect(transcript).toBeDefined();
      expect(transcript?.content).toContain('TRANSCRIPT');

      // Verify alternative text feature
      const altTextFeature = result.accessibilityFeatures.find(
        f => f.feature_type === 'alternative_text'
      );
      expect(altTextFeature).toBeDefined();
    });

    it('should validate compliance and prevent publication if standards not met (Req 7.5)', async () => {
      // Arrange: Create content with poor accessibility
      const poorContent: TransformedContent = {
        id: 'integration-poor-1',
        sourceContentId: 'source-4',
        targetFormat: ContentFormat.TEXT,
        content: 'Minimal content without structure',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.5,
          processing_time_ms: 50
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'draft'
        },
        created_at: new Date()
      };

      // Act: Enhance and validate
      const result = await service.enhanceAccessibility(poorContent);

      // Assert: Verify compliance report identifies issues
      expect(result.complianceReport).toBeDefined();
      
      // If score is below threshold, should have failed criteria
      if (result.complianceReport.overall_score < 0.7) {
        expect(result.complianceReport.failed_criteria.length).toBeGreaterThan(0);
        
        // Verify remediation guidance is available
        const guidance = await service.generateRemediationGuidance(
          result.complianceReport
        );
        expect(guidance).toBeDefined();
        expect(guidance.length).toBeGreaterThan(0);
        
        // Each guidance item should have actionable steps
        guidance.forEach(item => {
          expect(item.solution_steps).toBeDefined();
          expect(item.solution_steps.length).toBeGreaterThan(0);
          expect(item.resources).toBeDefined();
          expect(item.success_criteria).toBeDefined();
        });
      }
    });

    it('should optimize content for low bandwidth (Req 7.4)', async () => {
      // Arrange: Create content with excessive whitespace
      const verboseContent: TransformedContent = {
        id: 'integration-verbose-1',
        sourceContentId: 'source-5',
        targetFormat: ContentFormat.TEXT,
        content: `
          This    is    a    test    with    excessive    whitespace....
          
          
          
          Multiple   blank   lines   and   repeated   punctuation!!!
          
          Same  same  word  word  repetition  repetition  here  here.
        `,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.7,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      // Act: Enhance accessibility (includes bandwidth optimization)
      const result = await service.enhanceAccessibility(verboseContent);

      // Assert: Verify bandwidth optimization (Requirement 7.4)
      expect(result.bandwidth_optimized).toBe(true);
      
      const optimizedContent = result.primaryContent.content as string;
      
      // Should not have excessive whitespace
      expect(optimizedContent).not.toMatch(/\s{3,}/);
      
      // Should not have repeated punctuation
      expect(optimizedContent).not.toContain('....');
      expect(optimizedContent).not.toContain('!!!');

      // Can further optimize if needed
      const furtherOptimized = await service.optimizeForBandwidth(result);
      expect(furtherOptimized.bandwidth_optimized).toBe(true);
    });

    it('should generate comprehensive remediation guidance (Req 7.5)', async () => {
      // Arrange: Create content and get compliance report
      const content: TransformedContent = {
        id: 'integration-remediation-1',
        sourceContentId: 'source-6',
        targetFormat: ContentFormat.TEXT,
        content: 'Test content for remediation',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.8,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const accessibleContent = await service.enhanceAccessibility(content);

      // Act: Generate remediation guidance
      const guidance = await service.generateRemediationGuidance(
        accessibleContent.complianceReport
      );

      // Assert: Verify guidance structure (Requirement 7.5)
      expect(guidance).toBeDefined();
      
      if (guidance.length > 0) {
        // Verify guidance is sorted by severity
        for (let i = 0; i < guidance.length - 1; i++) {
          const severityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
          expect(severityOrder[guidance[i].severity])
            .toBeLessThanOrEqual(severityOrder[guidance[i + 1].severity]);
        }

        // Verify each guidance item has required fields
        guidance.forEach(item => {
          expect(item.issue_type).toBeDefined();
          expect(item.severity).toMatch(/^(critical|high|medium|low)$/);
          expect(item.description).toBeDefined();
          expect(item.impact).toBeDefined();
          expect(item.solution_steps.length).toBeGreaterThan(0);
          
          // Each solution step should have details
          item.solution_steps.forEach(step => {
            expect(step.step).toBeGreaterThan(0);
            expect(step.action).toBeDefined();
            expect(step.estimated_time).toBeDefined();
          });

          // Should have resources
          expect(item.resources.length).toBeGreaterThan(0);
          item.resources.forEach(resource => {
            expect(resource.title).toBeDefined();
            expect(resource.url).toBeDefined();
            expect(resource.type).toMatch(/^(documentation|tool|example)$/);
          });

          // Should have success criteria
          expect(item.success_criteria.length).toBeGreaterThan(0);
        });
      }
    });

    it('should achieve WCAG 2.1 AA compliance for well-structured content', async () => {
      // Arrange: Create well-structured content
      const wellStructuredContent: TransformedContent = {
        id: 'integration-compliant-1',
        sourceContentId: 'source-7',
        targetFormat: ContentFormat.TEXT,
        content: `
          Main Heading: Accessibility Best Practices
          
          Introduction
          
          This document outlines best practices for creating accessible web content.
          Accessibility ensures that all users can access and interact with content.
          
          Key Principles
          
          The four main principles of accessibility are:
          - Perceivable: Information must be presentable to users
          - Operable: Interface components must be operable
          - Understandable: Information must be understandable
          - Robust: Content must be robust enough for assistive technologies
          
          Implementation Guidelines
          
          Follow WCAG 2.1 guidelines to ensure compliance.
          Test with screen readers and keyboard navigation.
        `,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.95,
          processing_time_ms: 200
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'high'
        },
        created_at: new Date()
      };

      // Act: Enhance accessibility
      const result = await service.enhanceAccessibility(wellStructuredContent);

      // Assert: Should achieve high compliance score
      expect(result.complianceReport.overall_score).toBeGreaterThan(0.85);
      expect(result.complianceReport.compliance_level).toMatch(
        /^(wcag_2_1_aa|wcag_2_1_aaa)$/
      );
      
      // Should have more passed than failed criteria
      expect(result.complianceReport.passed_criteria.length)
        .toBeGreaterThan(result.complianceReport.failed_criteria.length);

      // Should have minimal critical issues
      const criticalIssues = result.complianceReport.failed_criteria.filter(
        f => f.severity === 'critical'
      );
      expect(criticalIssues.length).toBe(0);
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle content with no visual elements gracefully', async () => {
      const plainTextContent: TransformedContent = {
        id: 'integration-plain-1',
        sourceContentId: 'source-8',
        targetFormat: ContentFormat.TEXT,
        content: 'Simple plain text without any visual elements.',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.8,
          processing_time_ms: 50
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(plainTextContent);

      expect(result).toBeDefined();
      expect(result.accessibilityFeatures.length).toBeGreaterThan(0);
      expect(result.complianceReport.overall_score).toBeGreaterThan(0);
    });

    it('should handle binary content appropriately', async () => {
      const binaryContent: TransformedContent = {
        id: 'integration-binary-1',
        sourceContentId: 'source-9',
        targetFormat: ContentFormat.VIDEO,
        content: Buffer.from('binary-video-data'),
        metadata: {
          transformation_type: 'text_to_video',
          quality_score: 0.85,
          processing_time_ms: 400,
          duration: 60,
          dimensions: { width: 1280, height: 720 }
        },
        parameters: {
          target_format: ContentFormat.VIDEO,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(binaryContent);

      expect(result).toBeDefined();
      expect(result.alternativeFormats.length).toBeGreaterThan(0);
      
      // Should have audio description for video
      const audioDesc = result.alternativeFormats.find(
        f => f.type === 'audio_description'
      );
      expect(audioDesc).toBeDefined();
    });

    it('should handle content with special characters', async () => {
      const specialCharContent: TransformedContent = {
        id: 'integration-special-1',
        sourceContentId: 'source-10',
        targetFormat: ContentFormat.TEXT,
        content: 'Content with émojis 🎉, spëcial çharacters, and symbols: @#$%^&*()',
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.8,
          processing_time_ms: 100
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(specialCharContent);

      expect(result).toBeDefined();
      expect(result.complianceReport.overall_score).toBeGreaterThan(0);
    });
  });
});
