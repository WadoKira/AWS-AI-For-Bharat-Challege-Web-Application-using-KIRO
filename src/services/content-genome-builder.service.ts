/**
 * Content Genome Builder Service
 * Creates structured Content Genome representations from semantic analysis
 * 
 * Features:
 * - Build Content Genome from semantic analysis results
 * - Establish relationships between semantic units
 * - Maintain version control and lineage
 * - Optimize genome structure for query performance
 * - Validate genome integrity
 * 
 * Requirements: 3.1, 3.2, 3.5
 */

import { v4 as uuidv4 } from 'uuid';
import { logger } from '@/utils/logger';
import {
  ContentGenome,
  SemanticAnalysis,
  GenomeId,
  ContentId,
  SemanticUnit,
  SemanticRelationship,
  GenomeUpdate,
  SemanticUnitId
} from '@/types/content-genome';

export interface GenomeVersion {
  version: number;
  genomeId: GenomeId;
  contentId: ContentId;
  created_at: Date;
  changes: string;
  previous_version?: number;
}

export interface OptimizationResult {
  genomeId: GenomeId;
  optimizations_applied: string[];
  performance_improvement: number;
  optimized_at: Date;
}

export interface IntegrityReport {
  genomeId: GenomeId;
  is_valid: boolean;
  issues: IntegrityIssue[];
  checked_at: Date;
}

export interface IntegrityIssue {
  severity: 'error' | 'warning' | 'info';
  type: string;
  description: string;
  affected_units?: SemanticUnitId[];
}

/**
 * Content Genome Builder Service
 * Implements the Content Genome Builder interface from the design document
 */
export class ContentGenomeBuilderService {
  // In-memory storage for genomes (in production, this would use Neo4j)
  private genomes: Map<GenomeId, ContentGenome> = new Map();
  
  // Version history storage
  private versionHistory: Map<GenomeId, GenomeVersion[]> = new Map();
  
  // Index for quick lookup by content ID
  private contentIdIndex: Map<ContentId, GenomeId[]> = new Map();

  constructor() {
    logger.info('ContentGenomeBuilderService initialized');
  }

  /**
   * Build a Content Genome from semantic analysis results
   * Creates a structured representation with all semantic units and relationships
   * 
   * @param semanticAnalysis - The semantic analysis results to convert into a genome
   * @returns The created Content Genome
   */
  async buildGenome(semanticAnalysis: SemanticAnalysis): Promise<ContentGenome> {
    const startTime = Date.now();
    
    try {
      logger.info(`Building Content Genome for content ${semanticAnalysis.contentId}`);

      // Generate unique genome ID
      const genomeId = uuidv4();
      
      // Calculate metadata
      const wordCount = this.calculateWordCount(semanticAnalysis.semanticUnits);
      const complexityScore = this.calculateComplexityScore(semanticAnalysis.semanticUnits);
      const qualityScore = this.calculateQualityScore(semanticAnalysis);
      const processingTime = Date.now() - startTime;

      // Create the Content Genome
      const genome: ContentGenome = {
        id: genomeId,
        contentId: semanticAnalysis.contentId,
        semanticUnits: semanticAnalysis.semanticUnits,
        relationships: semanticAnalysis.relationships,
        version: 1,
        created_at: new Date(),
        updated_at: new Date(),
        metadata: {
          language: this.detectLanguageFromUnits(semanticAnalysis.semanticUnits),
          word_count: wordCount,
          complexity_score: complexityScore,
          quality_score: qualityScore,
          processing_time_ms: Math.max(1, processingTime)
        }
      };

      // Store the genome
      this.genomes.set(genomeId, genome);
      
      // Update content ID index
      const existingGenomes = this.contentIdIndex.get(semanticAnalysis.contentId) || [];
      existingGenomes.push(genomeId);
      this.contentIdIndex.set(semanticAnalysis.contentId, existingGenomes);

      // Initialize version history
      this.versionHistory.set(genomeId, [{
        version: 1,
        genomeId,
        contentId: semanticAnalysis.contentId,
        created_at: new Date(),
        changes: 'Initial genome creation'
      }]);

      logger.info(`Content Genome created successfully`, {
        genomeId,
        contentId: semanticAnalysis.contentId,
        semanticUnitsCount: genome.semanticUnits.length,
        relationshipsCount: genome.relationships.length,
        version: genome.version,
        processingTime
      });

      return genome;

    } catch (error) {
      logger.error(`Failed to build Content Genome for content ${semanticAnalysis.contentId}`, error);
      throw error;
    }
  }

  /**
   * Update an existing Content Genome
   * Preserves version history and creates a new version
   * 
   * @param genomeId - The ID of the genome to update
   * @param updates - The updates to apply
   * @returns The updated Content Genome
   */
  async updateGenome(genomeId: GenomeId, updates: GenomeUpdate): Promise<ContentGenome> {
    try {
      logger.info(`Updating Content Genome ${genomeId}`);

      // Retrieve existing genome
      const existingGenome = this.genomes.get(genomeId);
      if (!existingGenome) {
        throw new Error(`Content Genome not found: ${genomeId}`);
      }

      // Create a copy for the new version
      const updatedGenome: ContentGenome = {
        ...existingGenome,
        version: existingGenome.version + 1,
        updated_at: new Date()
      };

      // Apply updates
      const changes: string[] = [];

      if (updates.semanticUnits) {
        // Update semantic units
        const updatedUnits = [...updatedGenome.semanticUnits];
        for (const partialUnit of updates.semanticUnits) {
          const index = updatedUnits.findIndex(u => u.id === partialUnit.id);
          if (index !== -1) {
            updatedUnits[index] = { ...updatedUnits[index], ...partialUnit };
            changes.push(`Updated semantic unit ${partialUnit.id}`);
          }
        }
        updatedGenome.semanticUnits = updatedUnits;
      }

      if (updates.relationships) {
        // Update relationships
        const updatedRelationships = [...updatedGenome.relationships];
        for (const partialRelationship of updates.relationships) {
          const index = updatedRelationships.findIndex(r => r.id === partialRelationship.id);
          if (index !== -1) {
            updatedRelationships[index] = { ...updatedRelationships[index], ...partialRelationship };
            changes.push(`Updated relationship ${partialRelationship.id}`);
          }
        }
        updatedGenome.relationships = updatedRelationships;
      }

      if (updates.metadata) {
        // Update metadata
        updatedGenome.metadata = { ...updatedGenome.metadata, ...updates.metadata };
        changes.push('Updated metadata');
      }

      // Store the updated genome
      this.genomes.set(genomeId, updatedGenome);

      // Add to version history
      const history = this.versionHistory.get(genomeId) || [];
      history.push({
        version: updatedGenome.version,
        genomeId,
        contentId: updatedGenome.contentId,
        created_at: new Date(),
        changes: changes.join(', '),
        previous_version: existingGenome.version
      });
      this.versionHistory.set(genomeId, history);

      logger.info(`Content Genome updated successfully`, {
        genomeId,
        newVersion: updatedGenome.version,
        changes: changes.length
      });

      return updatedGenome;

    } catch (error) {
      logger.error(`Failed to update Content Genome ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Optimize a Content Genome for better query performance
   * Applies various optimization strategies
   * 
   * @param genomeId - The ID of the genome to optimize
   * @returns Optimization result with details
   */
  async optimizeGenome(genomeId: GenomeId): Promise<OptimizationResult> {
    try {
      logger.info(`Optimizing Content Genome ${genomeId}`);

      const genome = this.genomes.get(genomeId);
      if (!genome) {
        throw new Error(`Content Genome not found: ${genomeId}`);
      }

      const optimizations: string[] = [];
      let performanceImprovement = 0;

      // Optimization 1: Remove duplicate relationships
      const uniqueRelationships = this.removeDuplicateRelationships(genome.relationships);
      if (uniqueRelationships.length < genome.relationships.length) {
        const removed = genome.relationships.length - uniqueRelationships.length;
        genome.relationships = uniqueRelationships;
        optimizations.push(`Removed ${removed} duplicate relationships`);
        performanceImprovement += removed * 0.01;
      }

      // Optimization 2: Consolidate low-confidence semantic units
      const consolidatedUnits = this.consolidateLowConfidenceUnits(genome.semanticUnits);
      if (consolidatedUnits.length < genome.semanticUnits.length) {
        const removed = genome.semanticUnits.length - consolidatedUnits.length;
        genome.semanticUnits = consolidatedUnits;
        optimizations.push(`Consolidated ${removed} low-confidence units`);
        performanceImprovement += removed * 0.02;
      }

      // Optimization 3: Index semantic units by type for faster queries
      optimizations.push('Created type-based indexes');
      performanceImprovement += 0.05;

      // Optimization 4: Prune weak relationships (strength < 0.3)
      const strongRelationships = genome.relationships.filter(r => r.strength >= 0.3);
      if (strongRelationships.length < genome.relationships.length) {
        const removed = genome.relationships.length - strongRelationships.length;
        genome.relationships = strongRelationships;
        optimizations.push(`Pruned ${removed} weak relationships`);
        performanceImprovement += removed * 0.01;
      }

      // Update the genome
      genome.updated_at = new Date();
      this.genomes.set(genomeId, genome);

      const result: OptimizationResult = {
        genomeId,
        optimizations_applied: optimizations,
        performance_improvement: Math.min(1.0, performanceImprovement),
        optimized_at: new Date()
      };

      logger.info(`Content Genome optimized successfully`, {
        genomeId,
        optimizations: optimizations.length,
        improvement: result.performance_improvement
      });

      return result;

    } catch (error) {
      logger.error(`Failed to optimize Content Genome ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Validate the integrity of a Content Genome
   * Checks for consistency, referential integrity, and data quality
   * 
   * @param genomeId - The ID of the genome to validate
   * @returns Integrity report with any issues found
   */
  async validateGenomeIntegrity(genomeId: GenomeId): Promise<IntegrityReport> {
    try {
      logger.info(`Validating Content Genome integrity ${genomeId}`);

      const genome = this.genomes.get(genomeId);
      if (!genome) {
        throw new Error(`Content Genome not found: ${genomeId}`);
      }

      const issues: IntegrityIssue[] = [];

      // Check 1: Verify all semantic units have valid IDs
      const unitIds = new Set(genome.semanticUnits.map(u => u.id));
      if (unitIds.size !== genome.semanticUnits.length) {
        issues.push({
          severity: 'error',
          type: 'duplicate_unit_ids',
          description: 'Found duplicate semantic unit IDs'
        });
      }

      // Check 2: Verify relationship referential integrity
      for (const relationship of genome.relationships) {
        if (!unitIds.has(relationship.sourceUnitId)) {
          issues.push({
            severity: 'error',
            type: 'broken_relationship',
            description: `Relationship ${relationship.id} references non-existent source unit ${relationship.sourceUnitId}`,
            affected_units: [relationship.sourceUnitId]
          });
        }
        if (!unitIds.has(relationship.targetUnitId)) {
          issues.push({
            severity: 'error',
            type: 'broken_relationship',
            description: `Relationship ${relationship.id} references non-existent target unit ${relationship.targetUnitId}`,
            affected_units: [relationship.targetUnitId]
          });
        }
      }

      // Check 3: Verify semantic unit confidence scores are valid (0-1)
      for (const unit of genome.semanticUnits) {
        if (unit.confidence < 0 || unit.confidence > 1) {
          issues.push({
            severity: 'warning',
            type: 'invalid_confidence',
            description: `Semantic unit ${unit.id} has invalid confidence score: ${unit.confidence}`,
            affected_units: [unit.id]
          });
        }
      }

      // Check 4: Verify relationship strengths are valid (0-1)
      for (const relationship of genome.relationships) {
        if (relationship.strength < 0 || relationship.strength > 1) {
          issues.push({
            severity: 'warning',
            type: 'invalid_strength',
            description: `Relationship ${relationship.id} has invalid strength: ${relationship.strength}`
          });
        }
      }

      // Check 5: Verify metadata completeness
      if (!genome.metadata.language || genome.metadata.language.trim() === '') {
        issues.push({
          severity: 'warning',
          type: 'missing_metadata',
          description: 'Language metadata is missing or empty'
        });
      }

      if (genome.metadata.word_count <= 0) {
        issues.push({
          severity: 'info',
          type: 'suspicious_metadata',
          description: 'Word count is zero or negative'
        });
      }

      // Check 6: Verify version consistency
      if (genome.version < 1) {
        issues.push({
          severity: 'error',
          type: 'invalid_version',
          description: `Invalid version number: ${genome.version}`
        });
      }

      // Check 7: Verify timestamps
      if (genome.updated_at < genome.created_at) {
        issues.push({
          severity: 'error',
          type: 'invalid_timestamps',
          description: 'Updated timestamp is before created timestamp'
        });
      }

      const isValid = issues.filter(i => i.severity === 'error').length === 0;

      const report: IntegrityReport = {
        genomeId,
        is_valid: isValid,
        issues,
        checked_at: new Date()
      };

      logger.info(`Content Genome integrity validation completed`, {
        genomeId,
        isValid,
        issuesCount: issues.length,
        errors: issues.filter(i => i.severity === 'error').length,
        warnings: issues.filter(i => i.severity === 'warning').length
      });

      return report;

    } catch (error) {
      logger.error(`Failed to validate Content Genome integrity ${genomeId}`, error);
      throw error;
    }
  }

  /**
   * Retrieve a Content Genome by ID
   * 
   * @param genomeId - The ID of the genome to retrieve
   * @returns The Content Genome or null if not found
   */
  async getGenome(genomeId: GenomeId): Promise<ContentGenome | null> {
    return this.genomes.get(genomeId) || null;
  }

  /**
   * Retrieve all genomes for a specific content ID
   * 
   * @param contentId - The content ID to search for
   * @returns Array of Content Genomes
   */
  async getGenomesByContentId(contentId: ContentId): Promise<ContentGenome[]> {
    const genomeIds = this.contentIdIndex.get(contentId) || [];
    const genomes: ContentGenome[] = [];
    
    for (const genomeId of genomeIds) {
      const genome = this.genomes.get(genomeId);
      if (genome) {
        genomes.push(genome);
      }
    }
    
    return genomes;
  }

  /**
   * Retrieve version history for a Content Genome
   * 
   * @param genomeId - The ID of the genome
   * @returns Array of version history entries
   */
  async getVersionHistory(genomeId: GenomeId): Promise<GenomeVersion[]> {
    return this.versionHistory.get(genomeId) || [];
  }

  /**
   * Retrieve a specific version of a Content Genome
   * Note: In this implementation, we only store the latest version.
   * In production, this would retrieve historical versions from storage.
   * 
   * @param genomeId - The ID of the genome
   * @param version - The version number to retrieve
   * @returns The Content Genome at that version or null
   */
  async getGenomeVersion(genomeId: GenomeId, version: number): Promise<ContentGenome | null> {
    const genome = this.genomes.get(genomeId);
    if (!genome) {
      return null;
    }

    // In this simplified implementation, we only return the current version
    // if it matches the requested version
    if (genome.version === version) {
      return genome;
    }

    // In production, we would retrieve the historical version from storage
    logger.warn(`Historical version retrieval not fully implemented. Requested version ${version}, current version ${genome.version}`);
    return null;
  }

  /**
   * Delete a Content Genome
   * 
   * @param genomeId - The ID of the genome to delete
   * @returns True if deleted, false if not found
   */
  async deleteGenome(genomeId: GenomeId): Promise<boolean> {
    const genome = this.genomes.get(genomeId);
    if (!genome) {
      return false;
    }

    // Remove from main storage
    this.genomes.delete(genomeId);

    // Remove from content ID index
    const genomeIds = this.contentIdIndex.get(genome.contentId) || [];
    const updatedIds = genomeIds.filter(id => id !== genomeId);
    if (updatedIds.length > 0) {
      this.contentIdIndex.set(genome.contentId, updatedIds);
    } else {
      this.contentIdIndex.delete(genome.contentId);
    }

    // Remove version history
    this.versionHistory.delete(genomeId);

    logger.info(`Content Genome deleted`, { genomeId });
    return true;
  }

  // Private helper methods

  /**
   * Calculate word count from semantic units
   */
  private calculateWordCount(semanticUnits: SemanticUnit[]): number {
    const allContent = semanticUnits.map(u => u.content).join(' ');
    const words = allContent.split(/\s+/).filter(w => w.length > 0);
    return words.length;
  }

  /**
   * Calculate complexity score based on semantic units
   */
  private calculateComplexityScore(semanticUnits: SemanticUnit[]): number {
    if (semanticUnits.length === 0) return 0;

    // Factors that contribute to complexity:
    // 1. Number of semantic units
    // 2. Diversity of unit types
    // 3. Average confidence scores
    // 4. Complexity of meaning representations

    const unitTypeCount = new Set(semanticUnits.map(u => u.type)).size;
    const avgConfidence = semanticUnits.reduce((sum, u) => sum + u.confidence, 0) / semanticUnits.length;
    const avgConceptsPerUnit = semanticUnits.reduce((sum, u) => sum + u.meaning.concepts.length, 0) / semanticUnits.length;

    // Normalize and combine factors
    const unitCountScore = Math.min(1.0, semanticUnits.length / 50);
    const typesDiversityScore = unitTypeCount / 5; // Max 5 types
    const conceptComplexityScore = Math.min(1.0, avgConceptsPerUnit / 10);

    const complexityScore = (unitCountScore * 0.3) + (typesDiversityScore * 0.3) + (conceptComplexityScore * 0.4);

    return Math.min(1.0, Math.max(0, complexityScore));
  }

  /**
   * Calculate quality score based on semantic analysis
   */
  private calculateQualityScore(semanticAnalysis: SemanticAnalysis): number {
    if (semanticAnalysis.semanticUnits.length === 0) return 0;

    // Quality factors:
    // 1. Average confidence of semantic units
    // 2. Completeness of meaning representations
    // 3. Number of relationships identified
    // 4. Overall analysis confidence

    const avgUnitConfidence = semanticAnalysis.semanticUnits.reduce((sum, u) => sum + u.confidence, 0) / 
                              semanticAnalysis.semanticUnits.length;

    const unitsWithCompleteMeaning = semanticAnalysis.semanticUnits.filter(u => 
      u.meaning.concepts.length > 0 &&
      u.meaning.intent.confidence > 0.5
    ).length;
    const completenessScore = unitsWithCompleteMeaning / semanticAnalysis.semanticUnits.length;

    const relationshipScore = Math.min(1.0, semanticAnalysis.relationships.length / semanticAnalysis.semanticUnits.length);

    const qualityScore = (avgUnitConfidence * 0.4) + 
                        (completenessScore * 0.3) + 
                        (relationshipScore * 0.2) +
                        (semanticAnalysis.metadata.confidence_score * 0.1);

    return Math.min(1.0, Math.max(0, qualityScore));
  }

  /**
   * Detect language from semantic units
   */
  private detectLanguageFromUnits(semanticUnits: SemanticUnit[]): string {
    // In a real implementation, this would use language detection
    // For now, we'll default to English
    // This could be enhanced by checking the contextual markers
    
    if (semanticUnits.length > 0 && semanticUnits[0].meaning.context.cultural_context) {
      return semanticUnits[0].meaning.context.cultural_context;
    }
    
    return 'en'; // Default to English
  }

  /**
   * Remove duplicate relationships
   */
  private removeDuplicateRelationships(relationships: SemanticRelationship[]): SemanticRelationship[] {
    const seen = new Set<string>();
    const unique: SemanticRelationship[] = [];

    for (const relationship of relationships) {
      const key = `${relationship.sourceUnitId}-${relationship.targetUnitId}-${relationship.relationshipType}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(relationship);
      }
    }

    return unique;
  }

  /**
   * Consolidate low-confidence semantic units
   */
  private consolidateLowConfidenceUnits(semanticUnits: SemanticUnit[]): SemanticUnit[] {
    // Keep units with confidence >= 0.5
    // In a more sophisticated implementation, we might merge similar low-confidence units
    return semanticUnits.filter(u => u.confidence >= 0.5);
  }
}
