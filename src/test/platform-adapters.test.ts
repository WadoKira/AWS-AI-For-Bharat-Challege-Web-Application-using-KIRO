/**
 * Unit tests for Platform Adapters
 * Tests platform-specific content adaptation
 */

import {
  TwitterAdapter,
  LinkedInAdapter,
  FacebookAdapter
} from '@/services/platform-adapters';
import { AccessibleContent } from '@/types/accessibility';
import { PlatformConfig, PlatformType } from '@/types/distribution';

describe('Platform Adapters', () => {
  const createMockAccessibleContent = (content: string): AccessibleContent => ({
    id: 'acc-test-123',
    sourceContentId: 'trans-test-123',
    primaryContent: {
      content,
      format: 'text',
      accessibility_features: []
    },
    alternativeFormats: [],
    accessibilityFeatures: [],
    complianceReport: {
      overall_score: 95,
      compliance_level: 'wcag_2_1_aa' as any,
      passed_criteria: [],
      failed_criteria: [],
      recommendations: [],
      tested_at: new Date()
    },
    bandwidth_optimized: true,
    mobile_friendly: true,
    screen_reader_compatible: true,
    keyboard_navigable: true,
    created_at: new Date()
  });

  describe('Twitter Adapter', () => {
    let twitterAdapter: TwitterAdapter;
    let platformConfig: PlatformConfig;

    beforeEach(() => {
      twitterAdapter = new TwitterAdapter();
      platformConfig = {
        platform_id: 'twitter',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text'],
          max_file_size: 280
        },
        content_guidelines: {
          character_limits: { tweet: 280 }
        },
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };
    });

    it('should adapt short content as single tweet', async () => {
      const content = createMockAccessibleContent('This is a short tweet about AI technology.');
      
      const adaptation = await twitterAdapter.adaptContent(content, platformConfig);

      expect(adaptation.platform_id).toBe('twitter');
      expect(adaptation.adapted_content.length).toBeLessThanOrEqual(280);
      expect(adaptation.format_adjustments).toContain('Single tweet format');
      expect(adaptation.compliance_checks.every(c => c.status === 'passed' || c.status === 'warning')).toBe(true);
    });

    it('should create thread for long content', async () => {
      const longContent = 'This is a very long piece of content that exceeds the Twitter character limit. '.repeat(10);
      const content = createMockAccessibleContent(longContent);
      
      const adaptation = await twitterAdapter.adaptContent(content, platformConfig);

      expect(adaptation.adapted_content).toContain('---TWEET---');
      expect(adaptation.format_adjustments).toContain('Thread format (multiple tweets)');
      expect(adaptation.metadata_modifications.content_type).toBe('thread');
    });

    it('should include compliance checks', async () => {
      const content = createMockAccessibleContent('Test tweet content');
      
      const adaptation = await twitterAdapter.adaptContent(content, platformConfig);

      expect(adaptation.compliance_checks).toBeDefined();
      expect(adaptation.compliance_checks.length).toBeGreaterThan(0);
      expect(adaptation.compliance_checks.some(c => c.rule === 'Character limit')).toBe(true);
    });

    it('should extract and add hashtags', async () => {
      const content = createMockAccessibleContent('This content is about AI and tech innovation');
      
      const adaptation = await twitterAdapter.adaptContent(content, platformConfig);

      expect(adaptation.metadata_modifications.hashtags).toBeDefined();
      expect(Array.isArray(adaptation.metadata_modifications.hashtags)).toBe(true);
    });
  });

  describe('LinkedIn Adapter', () => {
    let linkedinAdapter: LinkedInAdapter;
    let platformConfig: PlatformConfig;

    beforeEach(() => {
      linkedinAdapter = new LinkedInAdapter();
      platformConfig = {
        platform_id: 'linkedin',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text', 'article']
        },
        content_guidelines: {
          character_limits: { post: 3000, article: 125000 }
        },
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };
    });

    it('should adapt short content as LinkedIn post', async () => {
      const content = createMockAccessibleContent('Professional content about business strategy and innovation.');
      
      const adaptation = await linkedinAdapter.adaptContent(content, platformConfig);

      expect(adaptation.platform_id).toBe('linkedin');
      expect(adaptation.metadata_modifications.content_type).toBe('post');
      expect(adaptation.format_adjustments).toContain('LinkedIn post format');
      expect(adaptation.metadata_modifications.professional_tone).toBe(true);
    });

    it('should adapt long content as LinkedIn article', async () => {
      const longContent = 'This is a comprehensive article about professional development. '.repeat(100);
      const content = createMockAccessibleContent(longContent);
      
      const adaptation = await linkedinAdapter.adaptContent(content, platformConfig);

      expect(adaptation.metadata_modifications.content_type).toBe('article');
      expect(adaptation.format_adjustments).toContain('LinkedIn article format');
    });

    it('should add professional formatting', async () => {
      const content = createMockAccessibleContent('Business insights and professional advice.');
      
      const adaptation = await linkedinAdapter.adaptContent(content, platformConfig);

      expect(adaptation.format_adjustments).toContain('Professional tone applied');
      expect(adaptation.format_adjustments).toContain('Industry keywords highlighted');
    });

    it('should check professional standards', async () => {
      const content = createMockAccessibleContent('Professional business content');
      
      const adaptation = await linkedinAdapter.adaptContent(content, platformConfig);

      expect(adaptation.compliance_checks.some(c => c.rule === 'Professional standards')).toBe(true);
    });

    it('should detect unprofessional language', async () => {
      const content = createMockAccessibleContent('This is lol so unprofessional omg');
      
      const adaptation = await linkedinAdapter.adaptContent(content, platformConfig);

      const professionalCheck = adaptation.compliance_checks.find(c => c.rule === 'Professional standards');
      expect(professionalCheck?.status).toBe('warning');
    });
  });

  describe('Facebook Adapter', () => {
    let facebookAdapter: FacebookAdapter;
    let platformConfig: PlatformConfig;

    beforeEach(() => {
      facebookAdapter = new FacebookAdapter();
      platformConfig = {
        platform_id: 'facebook',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text', 'image', 'video']
        },
        content_guidelines: {
          character_limits: { post: 63206 }
        },
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: true
        }
      };
    });

    it('should adapt content for Facebook engagement', async () => {
      const content = createMockAccessibleContent('Engaging content about community and connection.');
      
      const adaptation = await facebookAdapter.adaptContent(content, platformConfig);

      expect(adaptation.platform_id).toBe('facebook');
      expect(adaptation.metadata_modifications.engagement_optimized).toBe(true);
      expect(adaptation.format_adjustments).toContain('Engagement elements added');
    });

    it('should add engagement elements', async () => {
      const content = createMockAccessibleContent('Simple content without engagement.');
      
      const adaptation = await facebookAdapter.adaptContent(content, platformConfig);

      const adaptedText = adaptation.adapted_content as string;
      expect(adaptedText).toContain('💬');
      expect(adaptedText.toLowerCase()).toMatch(/what do you think|let us know|comment/);
    });

    it('should optimize for Facebook preview', async () => {
      const longContent = 'This is a very long Facebook post. '.repeat(50);
      const content = createMockAccessibleContent(longContent);
      
      const adaptation = await facebookAdapter.adaptContent(content, platformConfig);

      expect(adaptation.format_adjustments).toContain('Long-form post with preview optimization');
    });

    it('should check community standards', async () => {
      const content = createMockAccessibleContent('Community-friendly content');
      
      const adaptation = await facebookAdapter.adaptContent(content, platformConfig);

      expect(adaptation.compliance_checks.some(c => c.rule === 'Community standards')).toBe(true);
    });

    it('should handle content within optimal length', async () => {
      const optimalContent = 'This is an optimal length post for Facebook engagement.';
      const content = createMockAccessibleContent(optimalContent);
      
      const adaptation = await facebookAdapter.adaptContent(content, platformConfig);

      expect(adaptation.format_adjustments).toContain('Optimal length for engagement');
    });
  });

  describe('Base Adapter Functionality', () => {
    let twitterAdapter: TwitterAdapter;
    let platformConfig: PlatformConfig;

    beforeEach(() => {
      twitterAdapter = new TwitterAdapter();
      platformConfig = {
        platform_id: 'twitter',
        platform_type: PlatformType.SOCIAL_MEDIA,
        format_requirements: {
          supported_formats: ['text'],
          max_file_size: 1000
        },
        content_guidelines: {},
        scheduling_options: {
          timezone: 'UTC',
          batch_posting: false
        }
      };
    });

    it('should deliver content successfully', async () => {
      const content = createMockAccessibleContent('Test content');
      const adaptation = await twitterAdapter.adaptContent(content, platformConfig);
      
      const result = await twitterAdapter.deliverContent(adaptation, platformConfig);

      expect(result.deliveryId).toBeDefined();
      expect(result.platform_id).toBe('twitter');
      expect(result.status).toBe('delivered');
      expect(result.platform_response).toBeDefined();
    });

    it('should get delivery status', async () => {
      const deliveryId = 'test-delivery-123';
      
      const status = await twitterAdapter.getDeliveryStatus(deliveryId);

      expect(status.deliveryId).toBe(deliveryId);
      expect(status.status).toBe('delivered');
      expect(status.progress_percentage).toBe(100);
    });

    it('should get analytics', async () => {
      const deliveryId = 'test-delivery-456';
      
      const analytics = await twitterAdapter.getAnalytics(deliveryId);

      expect(analytics.deliveryId).toBe(deliveryId);
      expect(analytics.platform_id).toBe('twitter');
      expect(analytics.performance_metrics).toBeDefined();
      expect(analytics.audience_insights).toBeDefined();
      expect(analytics.content_performance).toBeDefined();
    });
  });
});
