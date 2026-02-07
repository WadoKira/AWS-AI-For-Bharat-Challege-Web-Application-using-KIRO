/**
 * Environment configuration management
 */

import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

export interface Config {
  // Application
  nodeEnv: string;
  port: number;
  logLevel: string;
  
  // Security
  jwtSecret: string;
  encryptionKey: string;
  
  // Neo4j Configuration
  neo4j: {
    uri: string;
    username: string;
    password: string;
    database?: string;
  };
  
  // MongoDB Configuration
  mongodb: {
    uri: string;
    database: string;
    options?: {
      maxPoolSize?: number;
      minPoolSize?: number;
      maxIdleTimeMS?: number;
    };
  };
  
  // Redis Configuration
  redis: {
    host: string;
    port: number;
    password?: string;
    database?: number;
    keyPrefix?: string;
  };
  
  // S3/MinIO Configuration
  objectStorage: {
    endpoint: string;
    accessKey: string;
    secretKey: string;
    bucketName: string;
    region: string;
    useSSL?: boolean;
  };
  
  // AI Services (for future use)
  aiServices: {
    openaiApiKey?: string;
    azureCognitiveKey?: string;
    googleCloudApiKey?: string;
  };
}

function validateConfig(): Config {
  const requiredEnvVars = [
    'NEO4J_URI',
    'NEO4J_USERNAME', 
    'NEO4J_PASSWORD',
    'MONGODB_URI',
    'MONGODB_DATABASE',
    'REDIS_HOST',
    'REDIS_PORT',
    'S3_ENDPOINT',
    'S3_ACCESS_KEY',
    'S3_SECRET_KEY',
    'S3_BUCKET_NAME',
    'S3_REGION',
    'JWT_SECRET',
    'ENCRYPTION_KEY'
  ];

  const missing = requiredEnvVars.filter(envVar => !process.env[envVar]);
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '3000', 10),
    logLevel: process.env.LOG_LEVEL || 'info',
    
    jwtSecret: process.env.JWT_SECRET!,
    encryptionKey: process.env.ENCRYPTION_KEY!,
    
    neo4j: {
      uri: process.env.NEO4J_URI!,
      username: process.env.NEO4J_USERNAME!,
      password: process.env.NEO4J_PASSWORD!,
      database: process.env.NEO4J_DATABASE
    },
    
    mongodb: {
      uri: process.env.MONGODB_URI!,
      database: process.env.MONGODB_DATABASE!,
      options: {
        maxPoolSize: parseInt(process.env.MONGODB_MAX_POOL_SIZE || '10', 10),
        minPoolSize: parseInt(process.env.MONGODB_MIN_POOL_SIZE || '2', 10),
        maxIdleTimeMS: parseInt(process.env.MONGODB_MAX_IDLE_TIME_MS || '30000', 10)
      }
    },
    
    redis: {
      host: process.env.REDIS_HOST!,
      port: parseInt(process.env.REDIS_PORT!, 10),
      password: process.env.REDIS_PASSWORD || undefined,
      database: parseInt(process.env.REDIS_DATABASE || '0', 10),
      keyPrefix: process.env.REDIS_KEY_PREFIX || 'bharatcontent:'
    },
    
    objectStorage: {
      endpoint: process.env.S3_ENDPOINT!,
      accessKey: process.env.S3_ACCESS_KEY!,
      secretKey: process.env.S3_SECRET_KEY!,
      bucketName: process.env.S3_BUCKET_NAME!,
      region: process.env.S3_REGION!,
      useSSL: process.env.S3_USE_SSL === 'true'
    },
    
    aiServices: {
      openaiApiKey: process.env.OPENAI_API_KEY,
      azureCognitiveKey: process.env.AZURE_COGNITIVE_SERVICES_KEY,
      googleCloudApiKey: process.env.GOOGLE_CLOUD_API_KEY
    }
  };
}

export const config = validateConfig();