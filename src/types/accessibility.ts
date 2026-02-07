/**
 * Types for accessibility enhancement and compliance
 */

import { TransformationId } from './transformation';

export type AccessibilityId = string;

// Accessibility standards
export enum AccessibilityStandard {
  WCAG_2_1_A = 'wcag_2_1_a',
  WCAG_2_1_AA = 'wcag_2_1_aa',
  WCAG_2_1_AAA = 'wcag_2_1_aaa',
  SECTION_508 = 'section_508',
  ADA = 'ada'
}

// Alternative format types
export interface AlternativeFormat {
  type: 'audio_description' | 'captions' | 'transcript' | 'sign_language' | 'braille' | 'large_print';
  content: string | Buffer;
  language: string;
  quality_score: number;
  file_path?: string;
}

// Accessibility features
export interface AccessibilityFeature {
  feature_type: string;
  description: string;
  implementation: string;
  compliance_standards: AccessibilityStandard[];
  effectiveness_score: number;
}

// Accessibility report
export interface AccessibilityReport {
  overall_score: number;
  compliance_level: AccessibilityStandard;
  passed_criteria: string[];
  failed_criteria: Array<{
    criterion: string;
    severity: 'low' | 'medium' | 'high' | 'critical';
    description: string;
    remediation_steps: string[];
  }>;
  recommendations: Array<{
    priority: 'low' | 'medium' | 'high';
    description: string;
    estimated_effort: 'minimal' | 'moderate' | 'significant';
  }>;
  tested_at: Date;
}

// Accessible content
export interface AccessibleContent {
  id: AccessibilityId;
  sourceContentId: TransformationId;
  primaryContent: {
    content: string | Buffer;
    format: string;
    accessibility_features: string[];
  };
  alternativeFormats: AlternativeFormat[];
  accessibilityFeatures: AccessibilityFeature[];
  complianceReport: AccessibilityReport;
  bandwidth_optimized: boolean;
  mobile_friendly: boolean;
  screen_reader_compatible: boolean;
  keyboard_navigable: boolean;
  created_at: Date;
}

// Remediation guidance
export interface RemediationGuidance {
  issue_type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  impact: string;
  solution_steps: Array<{
    step: number;
    action: string;
    technical_details?: string;
    estimated_time: string;
  }>;
  resources: Array<{
    title: string;
    url: string;
    type: 'documentation' | 'tool' | 'example';
  }>;
  success_criteria: string[];
}