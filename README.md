# BharatContent AI

AI-driven digital content intelligence platform that transforms how content is created, managed, and distributed across diverse audiences and formats.

## Overview

BharatContent AI implements a Content Genome approach, decomposing digital content into semantic units (meaning, intent, emotion, topic, context) and dynamically recomposing them based on user context. The platform follows a microservices architecture for scalability, fault tolerance, and modularity.

## Features

- **Multi-format Content Processing**: Support for text, audio, and video content
- **Semantic Analysis**: Advanced NLP-based content understanding
- **Content Genome**: Structured semantic representation of content
- **Personalization**: Audience-aware content adaptation
- **Multi-language Support**: Translation and localization capabilities
- **Accessibility-First**: WCAG 2.1 AA compliant content generation
- **Multi-channel Distribution**: Platform-specific content delivery

## Architecture

The system follows a layered microservices architecture:

- **User Interface Layer**: Content upload, personalization controls, preview dashboard
- **Application Layer**: API gateway, orchestration, workflow management
- **AI Intelligence Layer**: Language detection, semantic analysis, personalization, transformation
- **Storage Layer**: Neo4j (graph), MongoDB (documents), Redis (cache), S3/MinIO (objects)
- **Distribution Layer**: Multi-format export, platform-specific adapters

## Technology Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Databases**: Neo4j, MongoDB, Redis, S3/MinIO
- **Testing**: Jest with fast-check for property-based testing
- **Logging**: Winston
- **Process Management**: PM2 (production)

## Getting Started

### Prerequisites

- Node.js 18 or higher
- Neo4j 5.x
- MongoDB 6.x
- Redis 7.x
- MinIO or AWS S3

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd bharatcontent-ai
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. Start the databases (using Docker Compose - see docker-compose.yml):
   ```bash
   docker-compose up -d
   ```

5. Run the application:
   ```bash
   # Development
   npm run dev
   
   # Production
   npm run build
   npm start
   ```

### Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run property-based tests specifically
npm test -- --testPathPattern=properties
```

## Project Structure

```
src/
├── config/           # Configuration management
├── services/         # Microservice implementations
├── types/           # TypeScript type definitions
├── utils/           # Utility functions
├── test/            # Test files and setup
└── index.ts         # Application entry point
```

## Development

### Code Style

- Follow TypeScript strict mode
- Use ESLint for code linting
- Implement comprehensive error handling
- Write both unit and property-based tests

### Testing Strategy

- **Unit Tests**: Specific scenarios and edge cases
- **Property-Based Tests**: Universal correctness properties
- **Integration Tests**: Service-to-service communication
- **End-to-End Tests**: Complete workflow validation

### Database Schema

- **Neo4j**: Content genome graph structure
- **MongoDB**: Metadata, user profiles, configurations
- **Redis**: Caching and session management
- **S3/MinIO**: Raw content and generated assets

## API Documentation

API documentation will be available at `/api/docs` when the server is running.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Run the test suite
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions, please refer to the project documentation or create an issue in the repository.