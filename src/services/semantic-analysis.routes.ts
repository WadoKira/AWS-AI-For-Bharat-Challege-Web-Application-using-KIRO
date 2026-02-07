/**
 * Semantic Analysis Routes
 * Defines HTTP routes for semantic analysis operations
 */

import { Router } from 'express';
import { SemanticAnalysisController } from './semantic-analysis.controller';

const router = Router();
const semanticAnalysisController = new SemanticAnalysisController();

// Health check
router.get('/health', semanticAnalysisController.healthCheck);

// Main semantic analysis endpoint
router.post('/analyze', semanticAnalysisController.analyzeContent);

// Specific analysis endpoints
router.post('/entities', semanticAnalysisController.extractEntities);
router.post('/sentiment', semanticAnalysisController.analyzeSentiment);
router.post('/embeddings', semanticAnalysisController.generateEmbeddings);

// Model management
router.put('/model', semanticAnalysisController.setAnalysisModel);

export { router as semanticAnalysisRoutes };