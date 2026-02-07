/**
 * Unit tests for Accessibility Service
 * Tests audio description generation, alternative text, heading structure, and compliance validation
 */

import { AccessibilityService } from '@/services/accessibility.service';
import { TransformedContent } from '@/types/transformation';
import { AccessibleContent, AccessibilityStandard } from '@/types/accessibility';
import { ContentFormat } from '@/types/content-processing';

describe('AccessibilityService', () => {
  let service: AccessibilityService;

  beforeEach(() => {
    service = new AccessibilityService();
  });

  describe('enhanceAccessibility', () => {
    it('should enhance text content with accessibility features', async () => {
      const transformedContent: TransformedContent = {
        id: 'test-transform-1',
        sourceContentId: 'test-source-1',
        targetFormat: ContentFormat.TEXT,
        content: 'This is a test article about artificial intelligence. AI is transforming industries.',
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

      const result = await service.enhanceAccessibility(transformedContent);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.sourceContentId).toBe(transformedContent.id);
      expect(result.primaryContent).toBeDefined();
      expect(result.alternativeFormats).toBeDefined();
      expect(result.accessibilityFeatures).toBeDefined();
      expect(result.complianceReport).toBeDefined();
      expect(result.bandwidth_optimized).toBe(true);
      expect(result.mobile_friendly).toBe(true);
      expect(result.screen_reader_compatible).toBe(true);
      expect(result.keyboard_navigable).toBe(true);
    });

    it('should generate audio descriptions for video content', async () => {
      const videoContent: TransformedContent = {
        id: 'test-video-1',
        sourceContentId: 'test-source-2',
        targetFormat: ContentFormat.VIDEO,
        content: Buffer.from('video-data'),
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

      const result = await service.enhanceAccessibility(videoContent);

      expect(result.alternativeFormats.length).toBeGreaterThan(0);
      const audioDesc = result.alternativeFormats.find(f => f.type === 'audio_description');
      expect(audioDesc).toBeDefined();
      expect(audioDesc?.content).toContain('dimensions');
      expect(audioDesc?.content).toContain('duration');
    });

    it('should generate alternative formats for audio content', async () => {
      const audioContent: TransformedContent = {
        id: 'test-audio-1',
        sourceContentId: 'test-source-3',
        targetFormat: ContentFormat.AUDIO,
        content: Buffer.from('audio-data'),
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

      const result = await service.enhanceAccessibility(audioContent);

      expect(result.alternativeFormats.length).toBeGreaterThan(0);
      const captions = result.alternativeFormats.find(f => f.type === 'captions');
      const transcript = result.alternativeFormats.find(f => f.type === 'transcript');
      
      expect(captions).toBeDefined();
      expect(transcript).toBeDefined();
    });

    it('should optimize heading structure for text content', async () => {
      const textContent: TransformedContent = {
        id: 'test-text-1',
        sourceContentId: 'test-source-4',
        targetFormat: ContentFormat.TEXT,
        content: 'Introduction to AI\n\nArtificial intelligence is changing the world.\n\nMachine Learning\n\nML is a subset of AI.',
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

      const result = await service.enhanceAccessibility(textContent);

      expect(result.primaryContent.content).toContain('main');
      expect(result.primaryContent.content).toContain('role="main"');
      
      const headingFeature = result.accessibilityFeatures.find(
        f => f.feature_type === 'heading_structure'
      );
      expect(headingFeature).toBeDefined();
    });

    it('should include all required accessibility features', async () => {
      const content: TransformedContent = {
        id: 'test-content-1',
        sourceContentId: 'test-source-5',
        targetFormat: ContentFormat.TEXT,
        content: 'Test content for accessibility features',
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

      const featureTypes = result.accessibilityFeatures.map(f => f.feature_type);
      
      expect(featureTypes).toContain('semantic_structure');
      expect(featureTypes).toContain('heading_structure');
      expect(featureTypes).toContain('keyboard_navigation');
      expect(featureTypes).toContain('skip_navigation');
      expect(featureTypes).toContain('screen_reader');
    });
  });

  describe('validateCompliance', () => {
    it('should validate WCAG 2.1 AA compliance', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-1',
        sourceContentId: 'test-transform-1',
        primaryContent: {
          content: 'Test content',
          format: ContentFormat.TEXT,
          accessibility_features: ['semantic_structure', 'heading_structure']
        },
        alternativeFormats: [
          {
            type: 'transcript',
            content: 'Test transcript',
            language: 'en',
            quality_score: 0.9
          }
        ],
        accessibilityFeatures: [
          {
            feature_type: 'semantic_structure',
            description: 'Proper structure',
            implementation: 'HTML5 semantic tags',
            compliance_standards: [AccessibilityStandard.WCAG_2_1_AA],
            effectiveness_score: 0.9
          },
          {
            feature_type: 'heading_structure',
            description: 'Proper headings',
            implementation: 'H1-H6 hierarchy',
            compliance_standards: [AccessibilityStandard.WCAG_2_1_AA],
            effectiveness_score: 0.88
          }
        ],
        complianceReport: {} as any,
        bandwidth_optimized: true,
        mobile_friendly: true,
        screen_reader_compatible: true,
        keyboard_navigable: true,
        created_at: new Date()
      };

      const report = await service.validateCompliance(accessibleContent);

      expect(report).toBeDefined();
      expect(report.overall_score).toBeGreaterThan(0);
      expect(report.overall_score).toBeLessThanOrEqual(1);
      expect(report.compliance_level).toBeDefined();
      expect(report.passed_criteria).toBeDefined();
      expect(report.failed_criteria).toBeDefined();
      expect(report.recommendations).toBeDefined();
      expect(report.tested_at).toBeInstanceOf(Date);
    });

    it('should identify failed criteria', async () => {
      const poorAccessibleContent: AccessibleContent = {
        id: 'test-accessible-2',
        sourceContentId: 'test-transform-2',
        primaryContent: {
          content: 'Test content',
          format: ContentFormat.TEXT,
          accessibility_features: []
        },
        alternativeFormats: [],
        accessibilityFeatures: [],
        complianceReport: {} as any,
        bandwidth_optimized: false,
        mobile_friendly: false,
        screen_reader_compatible: false,
        keyboard_navigable: false,
        created_at: new Date()
      };

      const report = await service.validateCompliance(poorAccessibleContent);

      expect(report.failed_criteria.length).toBeGreaterThan(0);
      // With comprehensive WCAG criteria, score may be higher due to many auto-passed criteria
      // But there should still be critical issues
      const criticalIssues = report.failed_criteria.filter(f => f.severity === 'critical');
      expect(criticalIssues.length).toBeGreaterThan(0);
    });

    it('should provide remediation steps for failed criteria', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-3',
        sourceContentId: 'test-transform-3',
        primaryContent: {
          content: 'Test content',
          format: ContentFormat.TEXT,
          accessibility_features: []
        },
        alternativeFormats: [],
        accessibilityFeatures: [],
        complianceReport: {} as any,
        bandwidth_optimized: true,
        mobile_friendly: true,
        screen_reader_compatible: false,
        keyboard_navigable: false,
        created_at: new Date()
      };

      const report = await service.validateCompliance(accessibleContent);

      expect(report.failed_criteria.length).toBeGreaterThan(0);
      
      report.failed_criteria.forEach(failed => {
        expect(failed.criterion).toBeDefined();
        expect(failed.severity).toBeDefined();
        expect(failed.description).toBeDefined();
        expect(failed.remediation_steps).toBeDefined();
        expect(failed.remediation_steps.length).toBeGreaterThan(0);
      });
    });

    it('should generate recommendations based on score', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-4',
        sourceContentId: 'test-transform-4',
        primaryContent: {
          content: 'Test content',
          format: ContentFormat.TEXT,
          accessibility_features: ['semantic_structure']
        },
        alternativeFormats: [
          {
            type: 'transcript',
            content: 'Test',
            language: 'en',
            quality_score: 0.9
          }
        ],
        accessibilityFeatures: [
          {
            feature_type: 'semantic_structure',
            description: 'Structure',
            implementation: 'HTML5',
            compliance_standards: [AccessibilityStandard.WCAG_2_1_A],
            effectiveness_score: 0.85
          }
        ],
        complianceReport: {} as any,
        bandwidth_optimized: true,
        mobile_friendly: true,
        screen_reader_compatible: true,
        keyboard_navigable: true,
        created_at: new Date()
      };

      const report = await service.validateCompliance(accessibleContent);

      expect(report.recommendations).toBeDefined();
      expect(report.recommendations.length).toBeGreaterThan(0);
      
      report.recommendations.forEach(rec => {
        expect(rec.priority).toBeDefined();
        expect(rec.description).toBeDefined();
        expect(rec.estimated_effort).toBeDefined();
      });
    });
  });

  describe('generateRemediationGuidance', () => {
    it('should generate detailed remediation guidance', async () => {
      const report = {
        overall_score: 0.6,
        compliance_level: AccessibilityStandard.WCAG_2_1_A,
        passed_criteria: ['1.3.1 Info and Relationships'],
        failed_criteria: [
          {
            criterion: '1.1.1 Non-text Content',
            severity: 'critical' as const,
            description: 'Missing alt text',
            remediation_steps: ['Add alt text to images', 'Provide captions']
          },
          {
            criterion: '2.1.1 Keyboard',
            severity: 'high' as const,
            description: 'Not keyboard accessible',
            remediation_steps: ['Add keyboard handlers', 'Ensure tab order']
          }
        ],
        recommendations: [],
        tested_at: new Date()
      };

      const guidance = await service.generateRemediationGuidance(report);

      expect(guidance).toBeDefined();
      expect(guidance.length).toBe(2);
      
      guidance.forEach(item => {
        expect(item.issue_type).toBeDefined();
        expect(item.severity).toBeDefined();
        expect(item.description).toBeDefined();
        expect(item.impact).toBeDefined();
        expect(item.solution_steps).toBeDefined();
        expect(item.solution_steps.length).toBeGreaterThan(0);
        expect(item.resources).toBeDefined();
        expect(item.success_criteria).toBeDefined();
      });
    });

    it('should sort guidance by severity', async () => {
      const report = {
        overall_score: 0.5,
        compliance_level: AccessibilityStandard.WCAG_2_1_A,
        passed_criteria: [],
        failed_criteria: [
          {
            criterion: 'Low Priority Issue',
            severity: 'low' as const,
            description: 'Minor issue',
            remediation_steps: ['Fix minor issue']
          },
          {
            criterion: 'Critical Issue',
            severity: 'critical' as const,
            description: 'Critical issue',
            remediation_steps: ['Fix critical issue']
          },
          {
            criterion: 'Medium Issue',
            severity: 'medium' as const,
            description: 'Medium issue',
            remediation_steps: ['Fix medium issue']
          }
        ],
        recommendations: [],
        tested_at: new Date()
      };

      const guidance = await service.generateRemediationGuidance(report);

      expect(guidance[0].severity).toBe('critical');
      expect(guidance[guidance.length - 1].severity).toBe('low');
    });

    it('should include technical details in solution steps', async () => {
      const report = {
        overall_score: 0.6,
        compliance_level: AccessibilityStandard.WCAG_2_1_A,
        passed_criteria: [],
        failed_criteria: [
          {
            criterion: '1.1.1 Non-text Content',
            severity: 'critical' as const,
            description: 'Missing alt text',
            remediation_steps: ['Add alternative text for images']
          }
        ],
        recommendations: [],
        tested_at: new Date()
      };

      const guidance = await service.generateRemediationGuidance(report);

      expect(guidance[0].solution_steps[0].technical_details).toBeDefined();
      expect(guidance[0].solution_steps[0].estimated_time).toBeDefined();
    });

    it('should provide relevant resources', async () => {
      const report = {
        overall_score: 0.6,
        compliance_level: AccessibilityStandard.WCAG_2_1_A,
        passed_criteria: [],
        failed_criteria: [
          {
            criterion: '2.4.6 Headings and Labels',
            severity: 'medium' as const,
            description: 'Poor heading structure',
            remediation_steps: ['Add proper headings']
          }
        ],
        recommendations: [],
        tested_at: new Date()
      };

      const guidance = await service.generateRemediationGuidance(report);

      expect(guidance[0].resources).toBeDefined();
      expect(guidance[0].resources.length).toBeGreaterThan(0);
      
      guidance[0].resources.forEach(resource => {
        expect(resource.title).toBeDefined();
        expect(resource.url).toBeDefined();
        expect(resource.type).toBeDefined();
      });
    });
  });

  describe('optimizeForBandwidth', () => {
    it('should optimize text content for bandwidth', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-5',
        sourceContentId: 'test-transform-5',
        primaryContent: {
          content: 'This  is   a   test   with   excessive    whitespace....',
          format: ContentFormat.TEXT,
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
      expect(optimized.primaryContent.content).not.toContain('   ');
      expect(optimized.primaryContent.content).not.toContain('....');
    });

    it('should optimize alternative formats', async () => {
      const accessibleContent: AccessibleContent = {
        id: 'test-accessible-6',
        sourceContentId: 'test-transform-6',
        primaryContent: {
          content: 'Test content',
          format: ContentFormat.TEXT,
          accessibility_features: []
        },
        alternativeFormats: [
          {
            type: 'transcript',
            content: 'This  is   a   transcript   with   whitespace',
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

      expect(optimized.alternativeFormats[0].content).not.toContain('   ');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty content gracefully', async () => {
      const emptyContent: TransformedContent = {
        id: 'test-empty-1',
        sourceContentId: 'test-source-empty',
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

      const result = await service.enhanceAccessibility(emptyContent);

      expect(result).toBeDefined();
      expect(result.accessibilityFeatures.length).toBeGreaterThan(0);
    });

    it('should handle very long content', async () => {
      const longContent = 'Lorem ipsum dolor sit amet. '.repeat(1000);
      
      const content: TransformedContent = {
        id: 'test-long-1',
        sourceContentId: 'test-source-long',
        targetFormat: ContentFormat.TEXT,
        content: longContent,
        metadata: {
          transformation_type: 'text_to_text',
          quality_score: 0.9,
          processing_time_ms: 200
        },
        parameters: {
          target_format: ContentFormat.TEXT,
          quality_level: 'standard'
        },
        created_at: new Date()
      };

      const result = await service.enhanceAccessibility(content);

      expect(result).toBeDefined();
      expect(result.complianceReport.overall_score).toBeGreaterThan(0);
    });
  });
});
