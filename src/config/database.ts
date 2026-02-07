/**
 * Database connection management for all storage systems
 */

import neo4j, { Driver, Session } from 'neo4j-driver';
import { MongoClient, Db } from 'mongodb';
import { createClient, RedisClientType } from 'redis';
import { Client as MinioClient } from 'minio';
import { config } from './environment';
import { logger } from '@/utils/logger';

export class DatabaseManager {
  private neo4jDriver: Driver | null = null;
  private mongoClient: MongoClient | null = null;
  private mongoDB: Db | null = null;
  private redisClient: RedisClientType | null = null;
  private minioClient: MinioClient | null = null;

  async initialize(): Promise<void> {
    try {
      await Promise.all([
        this.initializeNeo4j(),
        this.initializeMongoDB(),
        this.initializeRedis(),
        this.initializeMinIO()
      ]);
      
      logger.info('All database connections initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize database connections:', error);
      throw error;
    }
  }

  private async initializeNeo4j(): Promise<void> {
    try {
      this.neo4jDriver = neo4j.driver(
        config.neo4j.uri,
        neo4j.auth.basic(config.neo4j.username, config.neo4j.password),
        {
          maxConnectionLifetime: 3 * 60 * 60 * 1000, // 3 hours
          maxConnectionPoolSize: 50,
          connectionAcquisitionTimeout: 2 * 60 * 1000, // 2 minutes
          disableLosslessIntegers: true
        }
      );

      // Test connection
      const session = this.neo4jDriver.session({
        database: config.neo4j.database || 'neo4j'
      });
      
      await session.run('RETURN 1');
      await session.close();
      
      logger.info('Neo4j connection established');
    } catch (error) {
      logger.error('Failed to initialize Neo4j:', error);
      throw error;
    }
  }

  private async initializeMongoDB(): Promise<void> {
    try {
      this.mongoClient = new MongoClient(config.mongodb.uri, {
        maxPoolSize: config.mongodb.options?.maxPoolSize,
        minPoolSize: config.mongodb.options?.minPoolSize,
        maxIdleTimeMS: config.mongodb.options?.maxIdleTimeMS
      });

      await this.mongoClient.connect();
      this.mongoDB = this.mongoClient.db(config.mongodb.database);
      
      // Test connection
      await this.mongoDB.admin().ping();
      
      logger.info('MongoDB connection established');
    } catch (error) {
      logger.error('Failed to initialize MongoDB:', error);
      throw error;
    }
  }

  private async initializeRedis(): Promise<void> {
    try {
      this.redisClient = createClient({
        socket: {
          host: config.redis.host,
          port: config.redis.port
        },
        password: config.redis.password,
        database: config.redis.database
      });

      this.redisClient.on('error', (error) => {
        logger.error('Redis client error:', error);
      });

      this.redisClient.on('connect', () => {
        logger.info('Redis client connected');
      });

      await this.redisClient.connect();
      
      // Test connection
      await this.redisClient.ping();
      
      logger.info('Redis connection established');
    } catch (error) {
      logger.error('Failed to initialize Redis:', error);
      throw error;
    }
  }

  private async initializeMinIO(): Promise<void> {
    try {
      const endpointUrl = new URL(config.objectStorage.endpoint);
      
      this.minioClient = new MinioClient({
        endPoint: endpointUrl.hostname,
        port: endpointUrl.port ? parseInt(endpointUrl.port) : (endpointUrl.protocol === 'https:' ? 443 : 80),
        useSSL: config.objectStorage.useSSL || endpointUrl.protocol === 'https:',
        accessKey: config.objectStorage.accessKey,
        secretKey: config.objectStorage.secretKey,
        region: config.objectStorage.region
      });

      // Test connection and create bucket if it doesn't exist
      const bucketExists = await this.minioClient.bucketExists(config.objectStorage.bucketName);
      
      if (!bucketExists) {
        await this.minioClient.makeBucket(config.objectStorage.bucketName, config.objectStorage.region);
        logger.info(`Created MinIO bucket: ${config.objectStorage.bucketName}`);
      }
      
      logger.info('MinIO connection established');
    } catch (error) {
      logger.error('Failed to initialize MinIO:', error);
      throw error;
    }
  }

  // Getter methods for accessing database clients
  getNeo4jDriver(): Driver {
    if (!this.neo4jDriver) {
      throw new Error('Neo4j driver not initialized');
    }
    return this.neo4jDriver;
  }

  getNeo4jSession(database?: string): Session {
    const driver = this.getNeo4jDriver();
    return driver.session({ database: database || config.neo4j.database || 'neo4j' });
  }

  getMongoClient(): MongoClient {
    if (!this.mongoClient) {
      throw new Error('MongoDB client not initialized');
    }
    return this.mongoClient;
  }

  getMongoDB(): Db {
    if (!this.mongoDB) {
      throw new Error('MongoDB database not initialized');
    }
    return this.mongoDB;
  }

  getRedisClient(): RedisClientType {
    if (!this.redisClient) {
      throw new Error('Redis client not initialized');
    }
    return this.redisClient;
  }

  getMinioClient(): MinioClient {
    if (!this.minioClient) {
      throw new Error('MinIO client not initialized');
    }
    return this.minioClient;
  }

  async close(): Promise<void> {
    const closePromises: Promise<void>[] = [];

    if (this.neo4jDriver) {
      closePromises.push(this.neo4jDriver.close());
    }

    if (this.mongoClient) {
      closePromises.push(this.mongoClient.close());
    }

    if (this.redisClient) {
      closePromises.push(this.redisClient.quit().then(() => {}));
    }

    // MinIO client doesn't need explicit closing

    await Promise.all(closePromises);
    logger.info('All database connections closed');
  }

  async healthCheck(): Promise<{
    neo4j: boolean;
    mongodb: boolean;
    redis: boolean;
    minio: boolean;
  }> {
    const health = {
      neo4j: false,
      mongodb: false,
      redis: false,
      minio: false
    };

    try {
      // Neo4j health check
      if (this.neo4jDriver) {
        const session = this.getNeo4jSession();
        await session.run('RETURN 1');
        await session.close();
        health.neo4j = true;
      }
    } catch (error) {
      logger.warn('Neo4j health check failed:', error);
    }

    try {
      // MongoDB health check
      if (this.mongoDB) {
        await this.mongoDB.admin().ping();
        health.mongodb = true;
      }
    } catch (error) {
      logger.warn('MongoDB health check failed:', error);
    }

    try {
      // Redis health check
      if (this.redisClient) {
        await this.redisClient.ping();
        health.redis = true;
      }
    } catch (error) {
      logger.warn('Redis health check failed:', error);
    }

    try {
      // MinIO health check
      if (this.minioClient) {
        await this.minioClient.bucketExists(config.objectStorage.bucketName);
        health.minio = true;
      }
    } catch (error) {
      logger.warn('MinIO health check failed:', error);
    }

    return health;
  }
}

// Singleton instance
export const databaseManager = new DatabaseManager();