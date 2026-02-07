/**
 * Types for content processing pipeline
 */

import { ContentId, GenomeId } from './content-genome';

// Content format types
export enum ContentFormat {
  TEXT = 'text',
  AUDIO = 'audio',
  VIDEO = 'video',
  IMAGE = 'image',
  INTERACTIVE = 'interactive'
}

export enum FileFormat {
  // Text formats
  TXT = 'txt',
  DOCX = 'docx',
  PDF = 'pdf',
  HTML = 'html',
  MARKDOWN = 'md',
  
  // Audio formats
  MP3 = 'mp3',
  WAV = 'wav',
  AAC = 'aac',
  
  // Video formats
  MP4 = 'mp4',
  MOV = 'mov',
  AVI = 'avi',
  
  // Image formats
  JPG = 'jpg',
  PNG = 'png',
  GIF = 'gif'
}

export enum ProcessingStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export enum LanguageCode {
  EN = 'en',
  ES = 'es',
  FR = 'fr',
  DE = 'de',
  HI = 'hi',
  ZH = 'zh',
  AR = 'ar',
  PT = 'pt',
  RU = 'ru',
  JA = 'ja'
}

// Raw content structures
export interface RawContent {
  id: ContentId;
  originalFilename: string;
  fileFormat: FileFormat;
  contentType: string;
  size: number;
  buffer: Buffer;
  uploadedAt: Date;
  checksum: string;
}

export interface AudioData {
  duration: number;
  sampleRate: number;
  channels: number;
  bitrate: number;
  format: string;
}

export interface VideoData {
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  bitrate: number;
  format: string;
}

export interface ContentMetadata {
  title?: string;
  description?: string;
  author?: string;
  category?: string;
  tags?: string[];
  language?: LanguageCode;
  created_at: Date;
  source?: string;
  custom_fields?: Record<string, any>;
}

export interface ProcessedContent {
  id: ContentId;
  originalContent: RawContent;
  extractedText: string;
  extractedAudio?: AudioData;
  extractedVideo?: VideoData;
  metadata: ContentMetadata;
  processingStatus: ProcessingStatus;
  processingStartedAt?: Date;
  processingCompletedAt?: Date;
  processingErrors?: string[];
}

// Language detection
export interface LanguageDetectionResult {
  primaryLanguage: LanguageCode;
  confidence: number;
  alternativeLanguages?: Array<{
    language: LanguageCode;
    confidence: number;
  }>;
  detectedAt: Date;
}

export interface MultiLanguageResult {
  languages: Array<{
    language: LanguageCode;
    confidence: number;
    segments: Array<{
      start: number;
      end: number;
      text: string;
    }>;
  }>;
  dominantLanguage: LanguageCode;
}

// Semantic analysis
export interface EntityExtractionResult {
  entities: Array<{
    text: string;
    label: string;
    confidence: number;
    start: number;
    end: number;
  }>;
  extractedAt: Date;
}

export interface SentimentAnalysis {
  overall: {
    sentiment: 'positive' | 'negative' | 'neutral';
    confidence: number;
    score: number; // -1 to 1
  };
  segments: Array<{
    text: string;
    sentiment: 'positive' | 'negative' | 'neutral';
    confidence: number;
    score: number;
    start: number;
    end: number;
  }>;
}

export interface SemanticEmbedding {
  vector: number[];
  model: string;
  dimensions: number;
  created_at: Date;
}

export interface SemanticAnalysis {
  contentId: ContentId;
  entities: EntityExtractionResult;
  sentiment: SentimentAnalysis;
  embeddings: SemanticEmbedding[];
  topics: Array<{
    name: string;
    confidence: number;
    keywords: string[];
  }>;
  complexity_score: number;
  readability_score: number;
  analyzed_at: Date;
}