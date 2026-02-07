/**
 * Content Metadata Extractor Service
 * Extracts technical properties from uploaded files and creates ProcessedContent structures
 */

import {
  ProcessedContent,
  RawContent,
  ContentMetadata,
  AudioData,
  VideoData,
  ContentFormat,
  FileFormat,
  ProcessingStatus
} from '@/types/content-processing';
import { ContentId } from '@/types/content-genome';
import { logger, logError, logPerformance } from '@/utils/logger';
import crypto from 'crypto';

export interface IContentMetadataExtractor {
  extractMetadata(rawContent: RawContent, metadata: ContentMetadata): Promise<ProcessedContent>;
  extractTextContent(buffer: Buffer, fileFormat: FileFormat): Promise<string>;
  extractAudioProperties(buffer: Buffer, fileFormat: FileFormat): Promise<AudioData>;
  extractVideoProperties(buffer: Buffer, fileFormat: FileFormat): Promise<VideoData>;
}

export class ContentMetadataExtractorService implements IContentMetadataExtractor {
  
  /**
   * Main method to extract all metadata and create ProcessedContent
   */
  async extractMetadata(rawContent: RawContent, metadata: ContentMetadata): Promise<ProcessedContent> {
    const startTime = Date.now();
    
    try {
      logger.info(`Starting metadata extraction for content: ${rawContent.id}`, {
        contentId: rawContent.id,
        fileFormat: rawContent.fileFormat,
        size: rawContent.size
      });

      const processedContent: ProcessedContent = {
        id: rawContent.id,
        originalContent: rawContent,
        extractedText: '',
        metadata,
        processingStatus: ProcessingStatus.IN_PROGRESS,
        processingStartedAt: new Date(),
        processingErrors: []
      };

      // Extract content based on format
      const contentFormat = this.getContentFormatFromFileFormat(rawContent.fileFormat);
      
      try {
        switch (contentFormat) {
          case ContentFormat.TEXT:
            processedContent.extractedText = await this.extractTextContent(
              rawContent.buffer, 
              rawContent.fileFormat
            );
            break;

          case ContentFormat.AUDIO:
            // Set basic text description first
            processedContent.extractedText = `Audio file: ${rawContent.originalFilename}`;
            processedContent.extractedAudio = await this.extractAudioProperties(
              rawContent.buffer, 
              rawContent.fileFormat
            );
            break;

          case ContentFormat.VIDEO:
            // Set basic text description first
            processedContent.extractedText = `Video file: ${rawContent.originalFilename}`;
            processedContent.extractedVideo = await this.extractVideoProperties(
              rawContent.buffer, 
              rawContent.fileFormat
            );
            break;

          default:
            throw new Error(`Unsupported content format: ${contentFormat}`);
        }

        processedContent.processingStatus = ProcessingStatus.COMPLETED;
        processedContent.processingCompletedAt = new Date();

        logPerformance('metadata_extraction', Date.now() - startTime, {
          contentId: rawContent.id,
          fileFormat: rawContent.fileFormat,
          contentFormat,
          extractedTextLength: processedContent.extractedText.length
        });

        logger.info(`Metadata extraction completed for content: ${rawContent.id}`, {
          contentId: rawContent.id,
          processingTimeMs: Date.now() - startTime,
          extractedTextLength: processedContent.extractedText.length,
          hasAudioData: !!processedContent.extractedAudio,
          hasVideoData: !!processedContent.extractedVideo
        });

        return processedContent;

      } catch (extractionError) {
        const errorMessage = `Failed to extract ${contentFormat} properties: ${(extractionError as Error).message}`;
        processedContent.processingErrors?.push(errorMessage);
        processedContent.processingStatus = ProcessingStatus.FAILED;
        processedContent.processingCompletedAt = new Date();

        logError('Metadata extraction failed', extractionError as Error, {
          contentId: rawContent.id,
          fileFormat: rawContent.fileFormat,
          contentFormat
        });

        return processedContent;
      }

    } catch (error) {
      logError('Failed to initialize metadata extraction', error as Error, {
        contentId: rawContent.id
      });
      throw error;
    }
  }

  /**
   * Extract text content from text files
   */
  async extractTextContent(buffer: Buffer, fileFormat: FileFormat): Promise<string> {
    const startTime = Date.now();
    
    try {
      let extractedText = '';

      switch (fileFormat) {
        case FileFormat.TXT:
          extractedText = this.extractFromPlainText(buffer);
          break;

        case FileFormat.DOCX:
          extractedText = await this.extractFromDocx(buffer);
          break;

        case FileFormat.PDF:
          extractedText = await this.extractFromPdf(buffer);
          break;

        case FileFormat.HTML:
          extractedText = this.extractFromHtml(buffer);
          break;

        case FileFormat.MARKDOWN:
          extractedText = this.extractFromMarkdown(buffer);
          break;

        default:
          throw new Error(`Unsupported text format: ${fileFormat}`);
      }

      // Clean and validate extracted text
      extractedText = this.cleanExtractedText(extractedText);
      
      if (!extractedText.trim()) {
        throw new Error('No text content could be extracted from the file');
      }

      logPerformance('text_extraction', Date.now() - startTime, {
        fileFormat,
        extractedLength: extractedText.length
      });

      return extractedText;

    } catch (error) {
      logError('Text extraction failed', error as Error, { fileFormat });
      throw error;
    }
  }

  /**
   * Extract audio properties from audio files
   */
  async extractAudioProperties(buffer: Buffer, fileFormat: FileFormat): Promise<AudioData> {
    const startTime = Date.now();
    
    try {
      let audioData: AudioData;

      switch (fileFormat) {
        case FileFormat.MP3:
          audioData = await this.extractMp3Properties(buffer);
          break;

        case FileFormat.WAV:
          audioData = await this.extractWavProperties(buffer);
          break;

        case FileFormat.AAC:
          audioData = await this.extractAacProperties(buffer);
          break;

        default:
          throw new Error(`Unsupported audio format: ${fileFormat}`);
      }

      // Validate audio properties
      this.validateAudioData(audioData);

      logPerformance('audio_extraction', Date.now() - startTime, {
        fileFormat,
        duration: audioData.duration,
        sampleRate: audioData.sampleRate
      });

      return audioData;

    } catch (error) {
      logError('Audio extraction failed', error as Error, { fileFormat });
      throw error;
    }
  }

  /**
   * Extract video properties from video files
   */
  async extractVideoProperties(buffer: Buffer, fileFormat: FileFormat): Promise<VideoData> {
    const startTime = Date.now();
    
    try {
      let videoData: VideoData;

      switch (fileFormat) {
        case FileFormat.MP4:
          videoData = await this.extractMp4Properties(buffer);
          break;

        case FileFormat.MOV:
          videoData = await this.extractMovProperties(buffer);
          break;

        case FileFormat.AVI:
          videoData = await this.extractAviProperties(buffer);
          break;

        default:
          throw new Error(`Unsupported video format: ${fileFormat}`);
      }

      // Validate video properties
      this.validateVideoData(videoData);

      logPerformance('video_extraction', Date.now() - startTime, {
        fileFormat,
        duration: videoData.duration,
        resolution: `${videoData.width}x${videoData.height}`
      });

      return videoData;

    } catch (error) {
      logError('Video extraction failed', error as Error, { fileFormat });
      throw error;
    }
  }

  // Private helper methods for text extraction

  private extractFromPlainText(buffer: Buffer): string {
    // Handle different text encodings
    const encodings: BufferEncoding[] = ['utf8', 'utf16le', 'latin1'];
    
    for (const encoding of encodings) {
      try {
        const text = buffer.toString(encoding);
        // Check if the text looks valid (no excessive null bytes or control characters)
        if (this.isValidText(text)) {
          return text;
        }
      } catch (error) {
        // Try next encoding
        continue;
      }
    }
    
    // Fallback to UTF-8 with error replacement
    return buffer.toString('utf8');
  }

  private async extractFromDocx(buffer: Buffer): Promise<string> {
    // For now, return a placeholder. In a real implementation, you would use
    // a library like 'mammoth' or 'docx-parser' to extract text from DOCX files
    return `[DOCX Content] - File size: ${buffer.length} bytes. Text extraction from DOCX files requires additional library integration.`;
  }

  private async extractFromPdf(buffer: Buffer): Promise<string> {
    // For now, return a placeholder. In a real implementation, you would use
    // a library like 'pdf-parse' or 'pdf2pic' to extract text from PDF files
    return `[PDF Content] - File size: ${buffer.length} bytes. Text extraction from PDF files requires additional library integration.`;
  }

  private extractFromHtml(buffer: Buffer): string {
    const html = buffer.toString('utf8');
    // Basic HTML tag removal - in production, use a proper HTML parser
    return html
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]*>/g, ' ') // Replace tags with space to separate words
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ') // Normalize multiple spaces
      .trim();
  }

  private extractFromMarkdown(buffer: Buffer): string {
    const markdown = buffer.toString('utf8');
    // Basic markdown cleanup - remove markdown syntax
    return markdown
      .replace(/```[a-zA-Z]*\n[\s\S]*?\n```/g, '') // Remove code blocks with language specifier
      .replace(/```[\s\S]*?```/g, '') // Remove code blocks
      .replace(/^#{1,6}\s+/gm, '') // Remove headers
      .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold
      .replace(/\*(.*?)\*/g, '$1') // Remove italic
      .replace(/`(.*?)`/g, '$1') // Remove inline code
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Remove links, keep text
      .replace(/\n{3,}/g, '\n\n') // Normalize line breaks
      .trim();
  }

  // Private helper methods for audio extraction

  private async extractMp3Properties(buffer: Buffer): Promise<AudioData> {
    // Basic MP3 header parsing - in production, use a library like 'node-id3' or 'music-metadata'
    const audioData: AudioData = {
      duration: this.estimateAudioDuration(buffer, 'mp3'),
      sampleRate: 44100, // Default MP3 sample rate
      channels: 2, // Assume stereo
      bitrate: this.estimateMp3Bitrate(buffer),
      format: 'mp3'
    };

    return audioData;
  }

  private async extractWavProperties(buffer: Buffer): Promise<AudioData> {
    // Parse WAV header
    if (buffer.length < 44) {
      throw new Error('Invalid WAV file: too small');
    }

    // Check RIFF header
    if (buffer.toString('ascii', 0, 4) !== 'RIFF') {
      throw new Error('Invalid WAV file: missing RIFF header');
    }

    // Check WAVE format
    if (buffer.toString('ascii', 8, 12) !== 'WAVE') {
      throw new Error('Invalid WAV file: not a WAVE format');
    }

    // Extract properties from WAV header
    const sampleRate = buffer.readUInt32LE(24);
    const byteRate = buffer.readUInt32LE(28);
    const channels = buffer.readUInt16LE(22);
    const bitsPerSample = buffer.readUInt16LE(34);
    
    // Calculate duration
    const dataSize = buffer.length - 44; // Approximate data size
    const duration = Math.max(0.1, dataSize / byteRate); // Ensure minimum duration

    const audioData: AudioData = {
      duration,
      sampleRate,
      channels,
      bitrate: (sampleRate * channels * bitsPerSample) / 1000, // kbps
      format: 'wav'
    };

    return audioData;
  }

  private async extractAacProperties(buffer: Buffer): Promise<AudioData> {
    // Basic AAC properties - in production, use a proper AAC parser
    const audioData: AudioData = {
      duration: this.estimateAudioDuration(buffer, 'aac'),
      sampleRate: 44100, // Default AAC sample rate
      channels: 2, // Assume stereo
      bitrate: this.estimateAacBitrate(buffer),
      format: 'aac'
    };

    return audioData;
  }

  // Private helper methods for video extraction

  private async extractMp4Properties(buffer: Buffer): Promise<VideoData> {
    // Basic MP4 properties - in production, use a library like 'node-ffprobe' or 'ffmpeg-probe'
    const videoData: VideoData = {
      duration: this.estimateVideoDuration(buffer, 'mp4'),
      width: 1920, // Default HD width - would be extracted from actual file
      height: 1080, // Default HD height - would be extracted from actual file
      frameRate: 30, // Default frame rate
      bitrate: this.estimateMp4Bitrate(buffer),
      format: 'mp4'
    };

    return videoData;
  }

  private async extractMovProperties(buffer: Buffer): Promise<VideoData> {
    // Basic MOV properties - similar to MP4 as they share similar container format
    const videoData: VideoData = {
      duration: this.estimateVideoDuration(buffer, 'mov'),
      width: 1920, // Default - would be extracted from actual file
      height: 1080, // Default - would be extracted from actual file
      frameRate: 30, // Default frame rate
      bitrate: this.estimateMp4Bitrate(buffer), // Similar estimation as MP4
      format: 'mov'
    };

    return videoData;
  }

  private async extractAviProperties(buffer: Buffer): Promise<VideoData> {
    // Basic AVI properties
    const videoData: VideoData = {
      duration: this.estimateVideoDuration(buffer, 'avi'),
      width: 1280, // Default - would be extracted from actual file
      height: 720, // Default - would be extracted from actual file
      frameRate: 25, // Default frame rate for AVI
      bitrate: this.estimateAviBitrate(buffer),
      format: 'avi'
    };

    return videoData;
  }

  // Utility methods

  private getContentFormatFromFileFormat(fileFormat: FileFormat): ContentFormat {
    const textFormats = [FileFormat.TXT, FileFormat.DOCX, FileFormat.PDF, FileFormat.HTML, FileFormat.MARKDOWN];
    const audioFormats = [FileFormat.MP3, FileFormat.WAV, FileFormat.AAC];
    const videoFormats = [FileFormat.MP4, FileFormat.MOV, FileFormat.AVI];

    if (textFormats.includes(fileFormat)) {
      return ContentFormat.TEXT;
    } else if (audioFormats.includes(fileFormat)) {
      return ContentFormat.AUDIO;
    } else if (videoFormats.includes(fileFormat)) {
      return ContentFormat.VIDEO;
    } else {
      throw new Error(`Unknown file format: ${fileFormat}`);
    }
  }

  private cleanExtractedText(text: string): string {
    return text
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\r/g, '\n') // Handle old Mac line endings
      .replace(/\n{3,}/g, '\n\n') // Reduce excessive line breaks
      .replace(/[ \t]+/g, ' ') // Normalize whitespace
      .trim();
  }

  private isValidText(text: string): boolean {
    // Check for excessive null bytes or control characters
    const nullBytes = (text.match(/\0/g) || []).length;
    const controlChars = (text.match(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g) || []).length;
    
    return nullBytes < text.length * 0.1 && controlChars < text.length * 0.1;
  }

  private estimateAudioDuration(buffer: Buffer, format: string): number {
    // Rough estimation based on file size and format
    // In production, this would parse the actual audio headers
    const sizeMB = buffer.length / (1024 * 1024);
    
    switch (format) {
      case 'mp3':
        return sizeMB * 8; // Rough estimate: 1MB ≈ 8 seconds for 128kbps MP3
      case 'wav':
        return sizeMB * 0.6; // WAV is much larger: 1MB ≈ 0.6 seconds for CD quality
      case 'aac':
        return sizeMB * 10; // AAC is more efficient: 1MB ≈ 10 seconds
      default:
        return sizeMB * 8;
    }
  }

  private estimateVideoDuration(buffer: Buffer, format: string): number {
    // Rough estimation based on file size and format
    const sizeMB = buffer.length / (1024 * 1024);
    
    switch (format) {
      case 'mp4':
        return sizeMB * 0.5; // Rough estimate: 1MB ≈ 0.5 seconds for typical MP4
      case 'mov':
        return sizeMB * 0.4; // MOV files tend to be larger
      case 'avi':
        return sizeMB * 0.3; // AVI files are typically larger
      default:
        return sizeMB * 0.5;
    }
  }

  private estimateMp3Bitrate(buffer: Buffer): number {
    // Default bitrate estimation - in production, parse actual MP3 headers
    return 128; // 128 kbps is common default
  }

  private estimateAacBitrate(buffer: Buffer): number {
    return 128; // 128 kbps default for AAC
  }

  private estimateMp4Bitrate(buffer: Buffer): number {
    // Estimate based on file size - very rough
    const sizeMB = buffer.length / (1024 * 1024);
    const estimatedDuration = this.estimateVideoDuration(buffer, 'mp4');
    return Math.round((sizeMB * 8 * 1024) / estimatedDuration); // kbps
  }

  private estimateAviBitrate(buffer: Buffer): number {
    const sizeMB = buffer.length / (1024 * 1024);
    const estimatedDuration = this.estimateVideoDuration(buffer, 'avi');
    return Math.round((sizeMB * 8 * 1024) / estimatedDuration); // kbps
  }

  private validateAudioData(audioData: AudioData): void {
    if (audioData.duration <= 0) {
      throw new Error('Invalid audio duration');
    }
    if (audioData.sampleRate <= 0) {
      throw new Error('Invalid sample rate');
    }
    if (audioData.channels <= 0) {
      throw new Error('Invalid channel count');
    }
  }

  private validateVideoData(videoData: VideoData): void {
    if (videoData.duration <= 0) {
      throw new Error('Invalid video duration');
    }
    if (videoData.width <= 0 || videoData.height <= 0) {
      throw new Error('Invalid video dimensions');
    }
    if (videoData.frameRate <= 0) {
      throw new Error('Invalid frame rate');
    }
  }
}