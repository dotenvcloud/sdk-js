# DotEnv JavaScript/TypeScript SDK - AI Assistant Context

This is the JavaScript/TypeScript SDK for the DotEnv platform, providing easy integration with the DotEnv API for Node.js and browser environments.

## Overview

The JavaScript SDK is designed to:
- Provide type-safe access to the DotEnv API
- Support both Node.js and browser environments
- Handle encryption/decryption transparently
- Offer both Promise and async/await patterns
- Include comprehensive error handling

## Tech Stack

- **Language**: TypeScript (compiled to JavaScript)
- **Target**: ES2020+ with CommonJS and ESM modules
- **Testing**: Jest with full coverage
- **Build**: Rollup for optimal bundle sizes
- **Dependencies**: Minimal (only axios for HTTP)

## Key Features

### 1. Environment Support
- Node.js 22+ support
- Modern browser support (ES2020+)
- TypeScript definitions included
- Tree-shaking friendly

### 2. Authentication
```typescript
const client = new DotEnvClient({
  apiKey: 'your-api-key',
  organizationId: 'org-id'
});
```

### 3. Secret Management
```typescript
// Retrieve secrets
const secrets = await client.secrets.list('project-id');

// Get specific secret
const secret = await client.secrets.get('project-id', 'secret-key');

// Create/update secrets
await client.secrets.set('project-id', 'secret-key', 'value');

// Delete secrets
await client.secrets.delete('project-id', 'secret-key');
```

### 4. Encryption
- Automatic client-side encryption/decryption
- Support for custom encryption keys
- Compatible with server-side encryption

## Development Guidelines

### Code Style
- Use TypeScript for all source code
- Follow ESLint configuration
- Use Prettier for formatting
- Maintain 100% type coverage

### Testing
- Write tests for all public APIs
- Use Jest for unit tests
- Mock HTTP requests
- Test both Node.js and browser builds

### Error Handling
```typescript
try {
  const secrets = await client.secrets.list('project-id');
} catch (error) {
  if (error instanceof DotEnvAuthError) {
    // Handle auth errors
  } else if (error instanceof DotEnvNotFoundError) {
    // Handle not found
  }
}
```

## Project Structure

```
packages/sdk-js/
├── src/
│   ├── index.ts          # Main entry point
│   ├── client.ts         # DotEnvClient class
│   ├── resources/        # API resources
│   │   ├── secrets.ts
│   │   ├── projects.ts
│   │   └── organizations.ts
│   ├── encryption/       # Encryption utilities
│   ├── errors/          # Custom error classes
│   └── types/           # TypeScript definitions
├── tests/               # Test files
├── dist/               # Built files
├── package.json
├── tsconfig.json
├── rollup.config.js
└── README.md
```

## API Integration

The SDK communicates with these endpoints:
- `GET /api/v1/{project}/secrets`
- `POST /api/v1/secrets/retrieve`
- `PUT /api/v1/{project}/secrets/{key}`
- `DELETE /api/v1/{project}/secrets/{key}`

## Building and Publishing

```bash
# Install dependencies
npm install

# Run tests
npm test

# Build for production
npm run build

# Publish to npm
npm publish
```

## Security Considerations

1. **API Keys**: Never expose API keys in browser code
2. **Encryption**: Use client-side encryption for sensitive data
3. **CORS**: Configure appropriate CORS headers
4. **Rate Limiting**: Implement exponential backoff

## Browser Usage

```html
<script src="https://unpkg.com/@dotenv/sdk"></script>
<script>
  const client = new DotEnv.Client({
    apiKey: 'your-api-key'
  });
</script>
```

## Node.js Usage

```javascript
const { DotEnvClient } = require('@dotenv/sdk');
// or
import { DotEnvClient } from '@dotenv/sdk';
```

## Common Issues

### Issue: TypeScript Types Not Found
Solution: Ensure `tsconfig.json` includes type declarations

### Issue: Bundle Size Too Large
Solution: Use tree-shaking and import only needed functions

### Issue: CORS Errors in Browser
Solution: Configure API server for proper CORS headers