/**
 * Semantic Analysis Service
 * Implements NLP processing engine for semantic content analysis
 * 
 * Features:
 * - Meaning unit extraction using NLP libraries
 * - Intent pattern recognition
 * - Emotional context and sentiment analysis
 * - Topic categorization and context extraction
 * - Semantic embeddings generation
 */

import natural from 'natural';
import nlp from 'compromise';
import Sentiment from 'sentiment';
import { logger } from '@/utils/logger';
import {
  ProcessedContent,
  EntityExtractionResult,
  SentimentAnalysis as SentimentAnalysisResult,
  SemanticEmbedding,
  SemanticAnalysis as SemanticAnalysisResult
} from '@/types/content-processing';
import {
  SemanticUnit,
  SemanticUnitType,
  IntentType,
  EmotionType,
  RelationshipType,
  ContentPosition,
  Concept,
  IntentClassification,
  EmotionalMarkers,
  ContextualMarkers,
  MeaningRepresentation,
  SemanticRelationship,
  SemanticAnalysis
} from '@/types/content-genome';
import { v4 as uuidv4 } from 'uuid';

export class SemanticAnalysisService {
  private tokenizer: natural.WordTokenizer;
  private stemmer: typeof natural.PorterStemmer;
  private tfidf: natural.TfIdf;
  private sentiment: Sentiment;
  private currentModels: Map<string, string> = new Map();

  // Enhanced word lists for better sentiment analysis
  private positiveWords = [
    'good', 'great', 'excellent', 'amazing', 'wonderful', 'fantastic', 'love', 'like', 'happy', 'joy',
    'awesome', 'brilliant', 'outstanding', 'superb', 'magnificent', 'perfect', 'beautiful', 'incredible',
    'marvelous', 'spectacular', 'delightful', 'impressive', 'remarkable', 'exceptional', 'phenomenal'
  ];
  
  private negativeWords = [
    'bad', 'terrible', 'awful', 'hate', 'dislike', 'sad', 'angry', 'frustrated', 'disappointed', 'poor',
    'horrible', 'disgusting', 'pathetic', 'useless', 'worthless', 'dreadful', 'appalling', 'atrocious',
    'deplorable', 'abysmal', 'miserable', 'devastating', 'catastrophic', 'disastrous', 'tragic'
  ];

  // Intent classification patterns
  private intentPatterns = {
    [IntentType.QUESTION]: [/\?/, /^(what|who|when|where|why|how|which|whose|whom)/i, /^(is|are|do|does|did|will|would|could|should|can)/i],
    [IntentType.INSTRUCT]: [/^(please|kindly)/i, /(should|must|need to|have to|ought to)/i, /^(do|don't|try|make sure)/i],
    [IntentType.PERSUADE]: [/(believe|think|consider|suggest|recommend|propose)/i, /(better|best|superior|advantage)/i],
    [IntentType.ENTERTAIN]: [/(funny|hilarious|amusing|entertaining|joke|story)/i, /(imagine|picture|suppose)/i]
  };

  // Topic classification keywords
  private topicKeywords = {
    'technology': ['ai', 'artificial intelligence', 'machine learning', 'computer', 'software', 'digital', 'tech', 'innovation'],
    'business': ['company', 'market', 'profit', 'revenue', 'strategy', 'management', 'corporate', 'enterprise'],
    'health': ['medical', 'health', 'doctor', 'patient', 'treatment', 'medicine', 'healthcare', 'wellness'],
    'education': ['school', 'student', 'teacher', 'learning', 'education', 'academic', 'university', 'knowledge'],
    'science': ['research', 'study', 'experiment', 'scientific', 'discovery', 'analysis', 'theory', 'hypothesis'],
    'politics': ['government', 'policy', 'political', 'election', 'democracy', 'law', 'legislation', 'public'],
    'sports': ['game', 'team', 'player', 'sport', 'competition', 'match', 'tournament', 'athletic'],
    'entertainment': ['movie', 'music', 'show', 'entertainment', 'celebrity', 'film', 'television', 'media']
  };

  constructor() {
    this.tokenizer = new natural.WordTokenizer();
    this.stemmer = natural.PorterStemmer;
    this.tfidf = new natural.TfIdf();
    this.sentiment = new Sentiment();
    
    // Initialize default models
    this.currentModels.set('sentiment', 'sentiment-v1');
    this.currentModels.set('entity', 'compromise-nlp');
    this.currentModels.set('intent', 'pattern-based-v1');
    this.currentModels.set('topic', 'keyword-tfidf-v1');
    
    logger.info('SemanticAnalysisService initialized with enhanced NLP capabilities');
  }

  /**
   * Comprehensive semantic analysis of processed content
   * Extracts meaning units, intent patterns, emotional context, and relationships
   */
  async analyzeContent(content: ProcessedContent): Promise<SemanticAnalysis> {
    const startTime = Date.now();
    
    try {
      logger.info(`Starting semantic analysis for content ${content.id}`);
      
      // Extract text for analysis
      const text = content.extractedText;
      if (!text || text.trim().length === 0) {
        throw new Error('No text content available for semantic analysis');
      }

      // Perform parallel analysis
      const [
        semanticUnits,
        relationships
      ] = await Promise.all([
        this.extractSemanticUnits(text),
        this.identifyRelationships(text)
      ]);

      const processingTime = Date.now() - startTime;

      const analysis: SemanticAnalysis = {
        contentId: content.id,
        semanticUnits,
        relationships,
        metadata: {
          analyzed_at: new Date(),
          confidence_score: 0.85,
          processing_time_ms: Math.max(1, processingTime) // Ensure at least 1ms
        }
      };

      logger.info(`Semantic analysis completed for content ${content.id}`, {
        processingTime,
        semanticUnitsCount: semanticUnits.length,
        relationshipsCount: relationships.length
      });

      return analysis;

    } catch (error) {
      logger.error(`Semantic analysis failed for content ${content.id}`, error);
      throw error;
    }
  }

  /**
   * Extract entities from processed content using enhanced NLP
   */
  async extractEntities(content: ProcessedContent): Promise<EntityExtractionResult> {
    const text = content.extractedText;
    const doc = nlp(text);
    
    // Extract different types of entities with better accuracy
    const people = doc.people().out('array');
    const places = doc.places().out('array');
    const organizations = doc.organizations().out('array');
    // Note: compromise doesn't have dates() method, using a workaround
    const dates = doc.match('#Date').out('array');
    const money = doc.money().out('array');
    
    const entities = [
      ...people.map((person: string, index: number) => ({
        text: person,
        label: 'PERSON',
        confidence: 0.85,
        start: text.indexOf(person),
        end: text.indexOf(person) + person.length
      })),
      ...places.map((place: string, index: number) => ({
        text: place,
        label: 'PLACE',
        confidence: 0.80,
        start: text.indexOf(place),
        end: text.indexOf(place) + place.length
      })),
      ...organizations.map((org: string, index: number) => ({
        text: org,
        label: 'ORGANIZATION',
        confidence: 0.75,
        start: text.indexOf(org),
        end: text.indexOf(org) + org.length
      })),
      ...dates.map((date: string, index: number) => ({
        text: date,
        label: 'DATE',
        confidence: 0.90,
        start: text.indexOf(date),
        end: text.indexOf(date) + date.length
      })),
      ...money.map((amount: string, index: number) => ({
        text: amount,
        label: 'MONEY',
        confidence: 0.85,
        start: text.indexOf(amount),
        end: text.indexOf(amount) + amount.length
      }))
    ];
    
    return {
      entities: entities.filter(entity => entity.start !== -1), // Remove entities not found in text
      extractedAt: new Date()
    };
  }

  /**
   * Analyze sentiment of processed content using enhanced sentiment analysis
   */
  async analyzeSentiment(content: ProcessedContent): Promise<SentimentAnalysisResult> {
    const text = content.extractedText;
    const result = this.sentiment.analyze(text);
    
    // Determine overall sentiment with better thresholds
    let sentiment: 'positive' | 'negative' | 'neutral';
    if (result.comparative > 0.1) {
      sentiment = 'positive';
    } else if (result.comparative < -0.1) {
      sentiment = 'negative';
    } else {
      sentiment = 'neutral';
    }
    
    // Calculate confidence based on score magnitude and word count
    const confidence = Math.min(0.95, Math.max(0.5, Math.abs(result.comparative) * 2 + 0.3));
    
    // Normalize score to ensure it's within -1 to 1 range
    const normalizedScore = Math.max(-1, Math.min(1, result.comparative));
    
    // Analyze sentiment by sentences for more granular analysis
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const segments = sentences.map((sentence, index) => {
      const sentenceResult = this.sentiment.analyze(sentence.trim());
      const sentenceSentiment: 'positive' | 'negative' | 'neutral' = sentenceResult.comparative > 0.1 ? 'positive' : 
                               sentenceResult.comparative < -0.1 ? 'negative' : 'neutral';
      
      const start = text.indexOf(sentence.trim());
      return {
        text: sentence.trim(),
        sentiment: sentenceSentiment,
        confidence: Math.min(0.9, Math.max(0.4, Math.abs(sentenceResult.comparative) * 2 + 0.2)),
        score: Math.max(-1, Math.min(1, sentenceResult.comparative)), // Normalize segment scores too
        start: start !== -1 ? start : index * 50,
        end: start !== -1 ? start + sentence.trim().length : (index * 50) + sentence.trim().length
      };
    });
    
    return {
      overall: {
        sentiment,
        confidence,
        score: normalizedScore
      },
      segments
    };
  }

  /**
   * Generate semantic embeddings for content
   */
  async generateEmbeddings(content: ProcessedContent): Promise<SemanticEmbedding[]> {
    const text = content.extractedText;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    // If no sentences found, create one embedding for the entire text
    if (sentences.length === 0 && text.trim().length > 0) {
      return [{
        vector: this.generateSimpleEmbedding(text.trim()),
        model: 'simple-embedding-v1',
        dimensions: 100,
        created_at: new Date()
      }];
    }
    
    return sentences.map((sentence, index) => ({
      vector: this.generateSimpleEmbedding(sentence.trim()),
      model: 'simple-embedding-v1',
      dimensions: 100,
      created_at: new Date()
    }));
  }

  /**
   * Set analysis model for specific type
   */
  async setAnalysisModel(modelType: string, modelId: string): Promise<void> {
    this.currentModels.set(modelType, modelId);
    logger.info(`Analysis model updated: ${modelType} -> ${modelId}`);
  }

  // Private helper methods

  private async extractTopics(text: string): Promise<Array<{ name: string; confidence: number; keywords: string[] }>> {
    // Enhanced topic extraction using TF-IDF and keyword matching
    this.tfidf.addDocument(text.toLowerCase());
    const terms = this.tfidf.listTerms(0);
    
    const topics: Array<{ name: string; confidence: number; keywords: string[] }> = [];
    
    // Check for predefined topic categories
    for (const [topicName, keywords] of Object.entries(this.topicKeywords)) {
      const matchingKeywords = keywords.filter(keyword => 
        text.toLowerCase().includes(keyword.toLowerCase())
      );
      
      if (matchingKeywords.length > 0) {
        const confidence = Math.min(0.95, (matchingKeywords.length / keywords.length) * 0.8 + 0.2);
        topics.push({
          name: topicName,
          confidence,
          keywords: matchingKeywords
        });
      }
    }
    
    // Always add at least one general topic if no specific topics found
    if (topics.length === 0) {
      const topTerms = terms.slice(0, 5);
      const generalKeywords = topTerms.length > 0 ? topTerms.map(term => term.term) : ['general'];
      topics.push({
        name: 'general',
        confidence: 0.6,
        keywords: generalKeywords
      });
    }
    
    return topics.sort((a, b) => b.confidence - a.confidence);
  }

  private async extractSemanticUnits(text: string): Promise<SemanticUnit[]> {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const units: SemanticUnit[] = [];
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i].trim();
      if (sentence.length === 0) continue;
      
      const meaning = this.extractMeaning(sentence);
      const startPos = text.indexOf(sentence);
      
      // Create meaning unit
      units.push({
        id: uuidv4(),
        type: SemanticUnitType.MEANING,
        content: sentence,
        meaning,
        confidence: 0.8,
        position: {
          start: startPos !== -1 ? startPos : i * 50,
          end: startPos !== -1 ? startPos + sentence.length : (i * 50) + sentence.length,
          sentence: i,
          paragraph: Math.floor(i / 5) // Approximate paragraph grouping
        },
        relationships: []
      });
      
      // Create intent unit if strong intent detected
      if (meaning.intent.confidence > 0.7) {
        units.push({
          id: uuidv4(),
          type: SemanticUnitType.INTENT,
          content: sentence,
          meaning,
          confidence: meaning.intent.confidence,
          position: {
            start: startPos !== -1 ? startPos : i * 50,
            end: startPos !== -1 ? startPos + sentence.length : (i * 50) + sentence.length,
            sentence: i,
            paragraph: Math.floor(i / 5)
          },
          relationships: []
        });
      }
      
      // Create emotion unit if strong emotional markers detected
      if (meaning.emotion.intensity > 0.6) {
        units.push({
          id: uuidv4(),
          type: SemanticUnitType.EMOTION,
          content: sentence,
          meaning,
          confidence: meaning.emotion.intensity,
          position: {
            start: startPos !== -1 ? startPos : i * 50,
            end: startPos !== -1 ? startPos + sentence.length : (i * 50) + sentence.length,
            sentence: i,
            paragraph: Math.floor(i / 5)
          },
          relationships: []
        });
      }
    }
    
    // Extract topic units from the entire text
    const topics = await this.extractTopics(text);
    topics.forEach((topic, index) => {
      // Always create at least one topic unit, even with lower confidence
      if (topic.confidence > 0.3) {
        units.push({
          id: uuidv4(),
          type: SemanticUnitType.TOPIC,
          content: topic.keywords.join(', '),
          meaning: {
            concepts: topic.keywords.map(keyword => ({
              name: keyword,
              confidence: topic.confidence,
              category: topic.name
            })),
            intent: { primary: IntentType.INFORM, confidence: 0.5, indicators: [] },
            emotion: { sentiment: EmotionType.NEUTRAL, intensity: 0.1, tone: 'neutral', urgency: 'low' },
            context: { domain: topic.name, formality: 'mixed', audience: 'general' }
          },
          confidence: topic.confidence,
          position: { start: 0, end: text.length, sentence: 0, paragraph: 0 },
          relationships: []
        });
      }
    });
    
    return units;
  }

  private async identifyRelationships(text: string): Promise<SemanticRelationship[]> {
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    const relationships: SemanticRelationship[] = [];
    
    // Simple relationship identification based on sentence proximity and semantic similarity
    for (let i = 0; i < sentences.length - 1; i++) {
      const currentSentence = sentences[i].trim();
      const nextSentence = sentences[i + 1].trim();
      
      if (currentSentence.length === 0 || nextSentence.length === 0) continue;
      
      // Check for temporal relationships
      const temporalIndicators = ['then', 'after', 'before', 'next', 'later', 'previously', 'subsequently'];
      const hasTemporalRelation = temporalIndicators.some(indicator => 
        nextSentence.toLowerCase().includes(indicator)
      );
      
      // Check for causal relationships
      const causalIndicators = ['because', 'therefore', 'thus', 'consequently', 'as a result', 'due to'];
      const hasCausalRelation = causalIndicators.some(indicator => 
        nextSentence.toLowerCase().includes(indicator) || currentSentence.toLowerCase().includes(indicator)
      );
      
      // Check for semantic similarity (simple word overlap)
      const currentWords = new Set(this.tokenizer.tokenize(currentSentence.toLowerCase()) || []);
      const nextWords = new Set(this.tokenizer.tokenize(nextSentence.toLowerCase()) || []);
      const intersection = new Set([...currentWords].filter(word => nextWords.has(word)));
      const similarity = intersection.size / Math.max(currentWords.size, nextWords.size);
      
      if (hasTemporalRelation) {
        relationships.push({
          id: uuidv4(),
          sourceUnitId: `sentence-${i}`,
          targetUnitId: `sentence-${i + 1}`,
          relationshipType: RelationshipType.TEMPORAL,
          strength: 0.8,
          metadata: {
            description: 'Temporal sequence relationship',
            confidence: 0.8,
            created_at: new Date(),
            validated: false
          }
        });
      } else if (hasCausalRelation) {
        relationships.push({
          id: uuidv4(),
          sourceUnitId: `sentence-${i}`,
          targetUnitId: `sentence-${i + 1}`,
          relationshipType: RelationshipType.CAUSAL,
          strength: 0.7,
          metadata: {
            description: 'Causal relationship',
            confidence: 0.7,
            created_at: new Date(),
            validated: false
          }
        });
      } else if (similarity > 0.3) {
        relationships.push({
          id: uuidv4(),
          sourceUnitId: `sentence-${i}`,
          targetUnitId: `sentence-${i + 1}`,
          relationshipType: RelationshipType.SEMANTIC_SIMILARITY,
          strength: similarity,
          metadata: {
            description: `Semantic similarity: ${similarity.toFixed(2)}`,
            confidence: similarity,
            created_at: new Date(),
            validated: false
          }
        });
      }
    }
    
    return relationships;
  }

  private extractMeaning(text: string): MeaningRepresentation {
    return {
      concepts: this.extractConcepts(text),
      intent: this.classifyIntent(text),
      emotion: this.extractEmotionalMarkers(text),
      context: this.extractContextualMarkers(text)
    };
  }

  private extractConcepts(text: string): Concept[] {
    const doc = nlp(text);
    const nouns = doc.nouns().out('array');
    
    return nouns.map((noun: string) => ({
      name: noun,
      confidence: 0.7,
      category: 'entity'
    }));
  }

  private classifyIntent(text: string): IntentClassification {
    const lowerText = text.toLowerCase();
    let primaryIntent = IntentType.INFORM;
    let confidence = 0.5;
    const indicators: string[] = [];
    
    // Check against intent patterns
    for (const [intentType, patterns] of Object.entries(this.intentPatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(lowerText)) {
          primaryIntent = intentType as IntentType;
          confidence = Math.min(0.9, confidence + 0.3);
          indicators.push(pattern.source);
          break;
        }
      }
    }
    
    // Additional heuristics
    if (lowerText.includes('?')) {
      primaryIntent = IntentType.QUESTION;
      confidence = Math.max(confidence, 0.8);
      indicators.push('question_mark');
    }
    
    if (lowerText.includes('!') && (lowerText.includes('do') || lowerText.includes('must'))) {
      primaryIntent = IntentType.INSTRUCT;
      confidence = Math.max(confidence, 0.7);
      indicators.push('exclamation_with_imperative');
    }
    
    return {
      primary: primaryIntent,
      confidence,
      indicators
    };
  }

  private extractEmotionalMarkers(text: string): EmotionalMarkers {
    const sentimentResult = this.sentiment.analyze(text);
    
    let sentiment = EmotionType.NEUTRAL;
    if (sentimentResult.comparative > 0.1) {
      sentiment = EmotionType.POSITIVE;
    } else if (sentimentResult.comparative < -0.1) {
      sentiment = EmotionType.NEGATIVE;
    }
    
    // Calculate intensity based on sentiment score and emotional words
    const intensity = Math.min(1.0, Math.abs(sentimentResult.comparative) * 2 + 0.1);
    
    // Determine tone based on sentiment and specific words
    let tone = 'neutral';
    if (sentiment === EmotionType.POSITIVE) {
      if (text.toLowerCase().includes('exciting') || text.toLowerCase().includes('amazing')) {
        tone = 'enthusiastic';
      } else {
        tone = 'optimistic';
      }
    } else if (sentiment === EmotionType.NEGATIVE) {
      if (text.toLowerCase().includes('angry') || text.toLowerCase().includes('frustrated')) {
        tone = 'angry';
      } else {
        tone = 'pessimistic';
      }
    }
    
    // Assess urgency with better heuristics
    const urgencyScore = this.assessUrgency(text);
    const urgency = urgencyScore > 0.7 ? 'high' : urgencyScore > 0.3 ? 'medium' : 'low';
    
    return {
      sentiment,
      intensity,
      tone,
      urgency
    };
  }

  private extractContextualMarkers(text: string): ContextualMarkers {
    // Determine domain based on topic analysis
    const topics = Object.keys(this.topicKeywords);
    let domain = 'general';
    let maxMatches = 0;
    
    for (const topic of topics) {
      const keywords = this.topicKeywords[topic as keyof typeof this.topicKeywords];
      const matches = keywords.filter(keyword => 
        text.toLowerCase().includes(keyword.toLowerCase())
      ).length;
      
      if (matches > maxMatches) {
        maxMatches = matches;
        domain = topic;
      }
    }
    
    // Assess formality with enhanced heuristics
    const formalityScore = this.assessFormality(text);
    const formality = formalityScore > 0.6 ? 'formal' : formalityScore < 0.4 ? 'informal' : 'mixed';
    
    // Determine audience based on complexity and formality
    let audience = 'general';
    const complexity = this.calculateComplexityScore(text);
    
    if (complexity > 0.7 && formalityScore > 0.6) {
      audience = 'expert';
    } else if (complexity < 0.3 && formalityScore < 0.4) {
      audience = 'casual';
    } else if (domain === 'education' || domain === 'science') {
      audience = 'academic';
    }
    
    return {
      domain,
      formality,
      audience
    };
  }

  private assessFormality(text: string): number {
    const formalWords = [
      'therefore', 'however', 'furthermore', 'consequently', 'nevertheless', 'moreover',
      'accordingly', 'subsequently', 'notwithstanding', 'henceforth', 'heretofore',
      'pursuant', 'aforementioned', 'respective', 'substantial', 'comprehensive'
    ];
    
    const informalWords = [
      'yeah', 'okay', 'cool', 'awesome', 'gonna', 'wanna', 'kinda', 'sorta',
      'stuff', 'things', 'guys', 'folks', 'pretty', 'really', 'super', 'totally'
    ];
    
    const contractionsPattern = /\b\w+'\w+\b/g;
    const contractions = (text.match(contractionsPattern) || []).length;
    
    const words = this.tokenizer.tokenize(text.toLowerCase()) || [];
    const formalCount = formalWords.filter(word => words.includes(word)).length;
    const informalCount = informalWords.filter(word => words.includes(word)).length;
    
    // Calculate formality score
    let formalityScore = 0.5; // neutral baseline
    
    if (words.length > 0) {
      formalityScore += (formalCount / words.length) * 10; // boost for formal words
      formalityScore -= (informalCount / words.length) * 10; // reduce for informal words
      formalityScore -= (contractions / words.length) * 5; // reduce for contractions
    }
    
    return Math.max(0, Math.min(1, formalityScore));
  }

  private assessUrgency(text: string): number {
    const urgentWords = [
      'urgent', 'immediately', 'asap', 'critical', 'emergency', 'now', 'quickly',
      'deadline', 'rush', 'priority', 'important', 'crucial', 'vital', 'pressing'
    ];
    
    const urgentPhrases = [
      'right now', 'as soon as possible', 'time sensitive', 'high priority',
      'needs immediate attention', 'can\'t wait', 'must be done'
    ];
    
    const lowerText = text.toLowerCase();
    let urgencyScore = 0;
    
    // Check for urgent words
    const urgentWordCount = urgentWords.filter(word => lowerText.includes(word)).length;
    urgencyScore += urgentWordCount * 0.2;
    
    // Check for urgent phrases
    const urgentPhraseCount = urgentPhrases.filter(phrase => lowerText.includes(phrase)).length;
    urgencyScore += urgentPhraseCount * 0.3;
    
    // Check for exclamation marks
    const exclamationCount = (text.match(/!/g) || []).length;
    urgencyScore += Math.min(0.3, exclamationCount * 0.1);
    
    // Check for all caps words (indicating urgency)
    const allCapsWords = (text.match(/\b[A-Z]{2,}\b/g) || []).length;
    urgencyScore += Math.min(0.2, allCapsWords * 0.05);
    
    return Math.min(1.0, urgencyScore);
  }

  private calculateComplexityScore(text: string): number {
    const words = this.tokenizer.tokenize(text) || [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    if (sentences.length === 0 || words.length === 0) return 0;
    
    const avgWordsPerSentence = words.length / sentences.length;
    const avgCharsPerWord = text.replace(/\s/g, '').length / words.length;
    
    // Count complex words (more than 6 characters or containing multiple syllables)
    const complexWords = words.filter(word => 
      word.length > 6 || this.countSyllables(word) > 2
    ).length;
    const complexWordRatio = complexWords / words.length;
    
    // Calculate complexity score based on multiple factors
    let complexityScore = 0;
    complexityScore += Math.min(0.4, avgWordsPerSentence / 25); // Sentence length factor
    complexityScore += Math.min(0.3, avgCharsPerWord / 8); // Word length factor
    complexityScore += Math.min(0.3, complexWordRatio); // Complex word factor
    
    return Math.min(1.0, complexityScore);
  }

  private countSyllables(word: string): number {
    // Simple syllable counting heuristic
    word = word.toLowerCase();
    if (word.length <= 3) return 1;
    
    const vowels = 'aeiouy';
    let syllableCount = 0;
    let previousWasVowel = false;
    
    for (let i = 0; i < word.length; i++) {
      const isVowel = vowels.includes(word[i]);
      if (isVowel && !previousWasVowel) {
        syllableCount++;
      }
      previousWasVowel = isVowel;
    }
    
    // Handle silent 'e'
    if (word.endsWith('e') && syllableCount > 1) {
      syllableCount--;
    }
    
    return Math.max(1, syllableCount);
  }

  private calculateReadabilityScore(text: string): number {
    // Enhanced readability score using Flesch Reading Ease approximation
    const words = this.tokenizer.tokenize(text) || [];
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
    
    if (sentences.length === 0 || words.length === 0) return 0.5;
    
    const avgWordsPerSentence = words.length / sentences.length;
    const totalSyllables = words.reduce((sum, word) => sum + this.countSyllables(word), 0);
    const avgSyllablesPerWord = totalSyllables / words.length;
    
    // Simplified Flesch Reading Ease formula
    const fleschScore = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
    
    // Convert to 0-1 scale (higher is more readable)
    return Math.max(0, Math.min(1, fleschScore / 100));
  }

  private generateSimpleEmbedding(text: string): number[] {
    // Generate a more sophisticated embedding vector
    const words = this.tokenizer.tokenize(text.toLowerCase()) || [];
    const vector = new Array(100).fill(0);
    
    // Handle empty or very short text
    if (words.length === 0 || text.trim().length === 0) {
      // Return a small random normalized vector for empty content
      for (let i = 0; i < 100; i++) {
        vector[i] = (Math.random() - 0.5) * 0.1;
      }
      const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
      return magnitude > 0 ? vector.map(val => val / magnitude) : vector;
    }
    
    // Use TF-IDF-like weighting for better embeddings
    const wordFreq = new Map<string, number>();
    words.forEach(word => {
      wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
    });
    
    words.forEach((word, index) => {
      const hash = this.simpleHash(word);
      const tf = (wordFreq.get(word) || 1) / words.length;
      const weight = Math.log(1 + tf); // Simple TF weighting
      
      vector[hash % 100] += weight;
      
      // Add positional information
      if (index < words.length / 2) {
        vector[(hash + 1) % 100] += weight * 0.5; // Beginning of text
      } else {
        vector[(hash + 2) % 100] += weight * 0.5; // End of text
      }
    });
    
    // Normalize vector
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return magnitude > 0 ? vector.map(val => val / magnitude) : vector;
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }
}