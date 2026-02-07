/**
 * Core data types for Content Genome representation
 * These types define the semantic structure of content
 */

// Unique identifiers
export type ContentId = string;
export type GenomeId = string;
export type SemanticUnitId = string;
export type RelationshipId = string;

// Enums for semantic classification
export enum SemanticUnitType {
  MEANING = 'meaning',
  INTENT = 'intent',
  EMOTION = 'emotion',
  TOPIC = 'topic',
  CONTEXT = 'context'
}

export enum IntentType {
  INFORM = 'inform',
  PERSUADE = 'persuade',
  ENTERTAIN = 'entertain',
  INSTRUCT = 'instruct',
  QUESTION = 'question'
}

export enum EmotionType {
  POSITIVE = 'positive',
  NEGATIVE = 'negative',
  NEUTRAL = 'neutral',
  MIXED = 'mixed'
}

export enum RelationshipType {
  SEMANTIC_SIMILARITY = 'semantic_similarity',
  CAUSAL = 'causal',
  TEMPORAL = 'temporal',
  HIERARCHICAL = 'hierarchical',
  CONTEXTUAL = 'contextual'
}

// Core semantic structures
export interface ContentPosition {
  start: number;
  end: number;
  paragraph?: number;
  sentence?: number;
}

export interface Concept {
  name: string;
  confidence: number;
  category: string;
  synonyms?: string[];
}

export interface IntentClassification {
  primary: IntentType;
  secondary?: IntentType;
  confidence: number;
  indicators: string[];
}

export interface EmotionalMarkers {
  sentiment: EmotionType;
  intensity: number; // 0-1 scale
  tone: string;
  urgency: 'low' | 'medium' | 'high';
}

export interface ContextualMarkers {
  domain: string;
  audience: string;
  formality: 'formal' | 'informal' | 'mixed';
  cultural_context?: string;
  temporal_context?: string;
}

export interface MeaningRepresentation {
  concepts: Concept[];
  intent: IntentClassification;
  emotion: EmotionalMarkers;
  context: ContextualMarkers;
}

export interface SemanticUnit {
  id: SemanticUnitId;
  type: SemanticUnitType;
  content: string;
  meaning: MeaningRepresentation;
  confidence: number;
  position: ContentPosition;
  relationships: SemanticUnitId[];
  metadata?: Record<string, any>;
}

export interface RelationshipMetadata {
  description?: string;
  confidence: number;
  created_at: Date;
  validated: boolean;
}

export interface SemanticRelationship {
  id: RelationshipId;
  sourceUnitId: SemanticUnitId;
  targetUnitId: SemanticUnitId;
  relationshipType: RelationshipType;
  strength: number; // 0-1 scale
  metadata: RelationshipMetadata;
}

export interface ContentGenome {
  id: GenomeId;
  contentId: ContentId;
  semanticUnits: SemanticUnit[];
  relationships: SemanticRelationship[];
  version: number;
  created_at: Date;
  updated_at: Date;
  metadata: {
    language: string;
    word_count: number;
    complexity_score: number;
    quality_score: number;
    processing_time_ms: number;
  };
}

// Additional types for service interfaces
export interface SemanticAnalysis {
  contentId: ContentId;
  semanticUnits: SemanticUnit[];
  relationships: SemanticRelationship[];
  metadata: {
    analyzed_at: Date;
    confidence_score: number;
    processing_time_ms: number;
  };
}

export interface GenomeQuery {
  contentId?: ContentId;
  semanticUnitTypes?: SemanticUnitType[];
  relationshipTypes?: RelationshipType[];
  confidenceThreshold?: number;
  limit?: number;
  offset?: number;
}

export interface GenomeQueryResult {
  genomes: ContentGenome[];
  total_count: number;
  query_time_ms: number;
}

export interface SimilarGenome {
  genomeId: GenomeId;
  similarity_score: number;
  matching_units: SemanticUnitId[];
  common_relationships: RelationshipId[];
}

export interface GenomeUpdate {
  semanticUnits?: Partial<SemanticUnit>[];
  relationships?: Partial<SemanticRelationship>[];
  metadata?: Partial<ContentGenome['metadata']>;
}