/**
 * Jest test setup configuration
 */

import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error'; // Reduce log noise during tests

// Mock uuid library
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-uuid-1234-5678-9012')
}));

// Mock franc library
jest.mock('franc', () => ({
  franc: jest.fn((text: string) => {
    // Simple mock logic based on common words
    if (text.toLowerCase().includes('hello') || text.toLowerCase().includes('english')) return 'eng';
    if (text.toLowerCase().includes('hola') || text.toLowerCase().includes('español')) return 'spa';
    if (text.toLowerCase().includes('bonjour') || text.toLowerCase().includes('français')) return 'fra';
    if (text.toLowerCase().includes('hallo') || text.toLowerCase().includes('deutsch')) return 'deu';
    return 'eng'; // Default to English
  }),
  francAll: jest.fn((text: string) => {
    // Mock francAll to return array of [language, confidence] pairs
    if (text.toLowerCase().includes('hello') || text.toLowerCase().includes('english')) {
      return [['eng', 0.9], ['spa', 0.1], ['fra', 0.05]];
    }
    if (text.toLowerCase().includes('hola') || text.toLowerCase().includes('español')) {
      return [['spa', 0.9], ['eng', 0.1], ['fra', 0.05]];
    }
    if (text.toLowerCase().includes('bonjour') || text.toLowerCase().includes('français')) {
      return [['fra', 0.9], ['eng', 0.1], ['spa', 0.05]];
    }
    return [['eng', 0.8], ['spa', 0.1], ['fra', 0.1]]; // Default
  })
}));

// Mock langs library
jest.mock('langs', () => {
  const mockLangs = {
    where: jest.fn((field: string, value: string) => {
      const langMap: Record<string, any> = {
        'eng': { '1': 'en', '2': 'eng', '3': 'eng', name: 'English' },
        'spa': { '1': 'es', '2': 'spa', '3': 'spa', name: 'Spanish' },
        'fra': { '1': 'fr', '2': 'fra', '3': 'fra', name: 'French' },
        'deu': { '1': 'de', '2': 'deu', '3': 'deu', name: 'German' }
      };
      return langMap[value] || langMap['eng'];
    })
  };
  return mockLangs;
});

// Mock Redis client for cache testing
const mockRedisData = new Map<string, string>();
const mockRedisStats = new Map<string, number>();
const mockRedisSets = new Map<string, Set<string>>();

const mockRedisClient = {
  connect: jest.fn().mockResolvedValue(undefined),
  quit: jest.fn().mockResolvedValue(undefined),
  ping: jest.fn().mockResolvedValue('PONG'),
  get: jest.fn().mockImplementation((key: string) => {
    // Handle stats keys differently
    if (key.includes('stats:')) {
      const statValue = mockRedisStats.get(key);
      return Promise.resolve(statValue ? statValue.toString() : null);
    }
    return Promise.resolve(mockRedisData.get(key) || null);
  }),
  set: jest.fn().mockImplementation((key: string, value: string) => {
    mockRedisData.set(key, value);
    return Promise.resolve('OK');
  }),
  setEx: jest.fn().mockImplementation((key: string, ttl: number, value: string) => {
    mockRedisData.set(key, value);
    return Promise.resolve('OK');
  }),
  del: jest.fn().mockImplementation((keys: string | string[]) => {
    const keysArray = Array.isArray(keys) ? keys : [keys];
    let deletedCount = 0;
    keysArray.forEach(key => {
      if (mockRedisData.has(key)) {
        mockRedisData.delete(key);
        deletedCount++;
      }
      if (mockRedisSets.has(key)) {
        mockRedisSets.delete(key);
        deletedCount++;
      }
    });
    return Promise.resolve(deletedCount);
  }),
  keys: jest.fn().mockImplementation((pattern: string) => {
    const allKeys = Array.from(mockRedisData.keys()).concat(Array.from(mockRedisSets.keys()));
    // Simple pattern matching for test purposes
    if (pattern.includes('*')) {
      const prefix = pattern.replace('*', '');
      return Promise.resolve(allKeys.filter(key => key.startsWith(prefix)));
    }
    return Promise.resolve(allKeys.filter(key => key === pattern));
  }),
  incr: jest.fn().mockImplementation((key: string) => {
    const current = mockRedisStats.get(key) || 0;
    const newValue = current + 1;
    mockRedisStats.set(key, newValue);
    return Promise.resolve(newValue);
  }),
  expire: jest.fn().mockResolvedValue(1),
  sAdd: jest.fn().mockImplementation((key: string, ...members: string[]) => {
    if (!mockRedisSets.has(key)) {
      mockRedisSets.set(key, new Set());
    }
    const set = mockRedisSets.get(key)!;
    members.forEach(member => set.add(member));
    return Promise.resolve(members.length);
  }),
  sMembers: jest.fn().mockImplementation((key: string) => {
    const set = mockRedisSets.get(key);
    return Promise.resolve(set ? Array.from(set) : []);
  }),
  on: jest.fn()
};

// Mock database connections for tests
jest.mock('@/config/database', () => ({
  DatabaseManager: jest.fn().mockImplementation(() => ({
    initialize: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue({
      neo4j: true,
      mongodb: true,
      redis: true,
      minio: true
    }),
    getNeo4jDriver: jest.fn(),
    getNeo4jSession: jest.fn(),
    getMongoClient: jest.fn(),
    getMongoDB: jest.fn(),
    getRedisClient: jest.fn().mockReturnValue(mockRedisClient),
    getMinioClient: jest.fn()
  })),
  databaseManager: {
    initialize: jest.fn().mockResolvedValue(undefined),
    close: jest.fn().mockResolvedValue(undefined),
    healthCheck: jest.fn().mockResolvedValue({
      neo4j: true,
      mongodb: true,
      redis: true,
      minio: true
    }),
    getNeo4jDriver: jest.fn(),
    getNeo4jSession: jest.fn(),
    getMongoClient: jest.fn(),
    getMongoDB: jest.fn(),
    getRedisClient: jest.fn().mockReturnValue(mockRedisClient),
    getMinioClient: jest.fn()
  }
}));

// Global test timeout
jest.setTimeout(30000);

// Setup and teardown
beforeAll(async () => {
  // Global setup for all tests
});

afterAll(async () => {
  // Global cleanup for all tests
});

beforeEach(() => {
  // Reset mocks before each test
  jest.clearAllMocks();
  
  // Clear mock Redis data
  mockRedisData.clear();
  mockRedisStats.clear();
  mockRedisSets.clear();
});

afterEach(() => {
  // Cleanup after each test
});