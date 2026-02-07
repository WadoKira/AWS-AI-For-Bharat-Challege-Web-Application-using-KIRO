# Quick Start Guide

## Prerequisites

1. **Node.js 18+** - [Download](https://nodejs.org/)
2. **Docker Desktop** (for databases) - [Download](https://www.docker.com/products/docker-desktop/)

## Installation Steps

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Database Services

The application requires Neo4j, MongoDB, Redis, and MinIO. Start them using Docker:

```bash
docker compose up -d
```

Wait 30-60 seconds for all services to initialize.

### 3. Verify Services are Running

```bash
docker compose ps
```

You should see all 4 services running:
- bharatcontent-neo4j (ports 7474, 7687)
- bharatcontent-mongodb (port 27017)
- bharatcontent-redis (port 6379)
- bharatcontent-minio (ports 9000, 9001)

### 4. Start the Application

**Development Mode:**
```bash
npm run dev
```

Or use the batch script:
```bash
start-dev.bat
```

**Production Mode:**
```bash
npm run build
npm start
```

### 5. Test the Application

Open your browser and navigate to:
- **API Health Check**: http://localhost:3000/health
- **MinIO Console**: http://localhost:9001 (login: minioadmin/minioadmin)
- **Neo4j Browser**: http://localhost:7474 (login: neo4j/password)

## Running Tests

Tests use mocked database connections and don't require services to be running:

```bash
npm test
```

Or use the batch script:
```bash
run-tests.bat
```

**Watch mode:**
```bash
npm run test:watch
```

**With coverage:**
```bash
npm run test:coverage
```

## API Endpoints

All endpoints are prefixed with `/api/v1`:

- **Content Ingestion**: `/api/v1/content`
- **Language Detection**: `/api/v1/language`
- **Semantic Analysis**: `/api/v1/semantic`
- **Content Genome**: `/api/v1/genome`
- **Personalization**: `/api/v1/personalization`
- **Transformation**: `/api/v1/transformation`
- **Accessibility**: `/api/v1/accessibility`
- **Preview**: `/api/v1/preview`
- **Validation**: `/api/v1/validation`
- **Distribution**: `/api/v1/distribution`
- **Orchestrator**: `/api/v1/orchestrator`

## Troubleshooting

### Services Not Starting

If Docker services fail to start:

```bash
# Stop all services
docker compose down

# Remove volumes (WARNING: deletes all data)
docker compose down -v

# Start fresh
docker compose up -d
```

### Port Conflicts

If ports are already in use, modify the port mappings in `docker-compose.yml` and update `.env` accordingly.

### MongoDB Connection Issues

Ensure the MongoDB URI includes credentials:
```
MONGODB_URI=mongodb://admin:password@localhost:27017
```

### Application Won't Start

1. Check all environment variables are set in `.env`
2. Verify all services are running: `docker compose ps`
3. Check logs: `docker compose logs`

## Stopping Services

```bash
# Stop application (Ctrl+C in terminal)

# Stop Docker services
docker compose down

# Stop and remove all data
docker compose down -v
```

## Environment Variables

Key environment variables in `.env`:

- `PORT`: Application port (default: 3000)
- `NODE_ENV`: Environment (development/production/test)
- `NEO4J_URI`: Neo4j connection string
- `MONGODB_URI`: MongoDB connection string
- `REDIS_HOST`: Redis host
- `S3_ENDPOINT`: MinIO/S3 endpoint

See `.env.example` for all available options.

## Development

### Code Structure

```
src/
├── config/          # Configuration (database, environment)
├── services/        # Microservices implementation
├── types/           # TypeScript type definitions
├── utils/           # Utility functions (logger, error handler)
├── test/            # Test files
├── app.ts           # Express app setup
└── index.ts         # Application entry point
```

### Adding New Features

1. Create service in `src/services/`
2. Add routes in `src/services/*.routes.ts`
3. Register routes in `src/app.ts`
4. Add tests in `src/test/`

### Linting

```bash
npm run lint
npm run lint:fix
```

## Support

For issues or questions, refer to the main README.md or create an issue in the repository.
