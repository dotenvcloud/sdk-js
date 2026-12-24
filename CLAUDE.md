# DotEnv JavaScript/TypeScript SDK - AI Assistant Context

TypeScript client for the DotEnv API plus the platform's client-side encryption helpers. It speaks the same contract as the Go SDK and the CLI. README.md documents the public API.

## Tech Stack

- TypeScript, built with Rollup to CommonJS (`dist/index.cjs`), ESM (`dist/index.mjs`) and typings (`dist/index.d.ts`, `dist/index.d.mts`), selected through the `exports` map
- HTTP: axios (the only runtime dependency)
- Crypto: WebCrypto (`globalThis.crypto.subtle`), so it runs in Node.js 22+ and browsers
- Tests: Jest with ts-jest; lint: ESLint (flat config) with typescript-eslint and Prettier

## Project Structure

```
src/
├── index.ts               # Public exports
├── client.ts              # Client: axios instance, request(), error mapping
├── errors/index.ts        # ApiError and ErrorCodes
├── resources/
│   ├── secrets.ts         # store, delete
│   ├── secretVersions.ts  # list, get, restore, delete, purgeHistory
│   └── encryptionKeys.ts  # history, rotate, pendingReencrypt, submitReencrypted
└── encryption/index.ts    # PBKDF2 data key, AES-256-GCM, key proofs
tests/
└── fixtures/              # Shared cross-SDK vectors (key-proof-v2-vectors.json)
```

## Conventions

- Resources call `client.request(method, path, body)` with paths under `/api/v1/{organization}/...`.
- `request` throws `ApiError` for every failure: the server's `{ error, message, details }` envelope, `request_failed` for transport errors, `invalid_response` for a 2xx body that is not JSON.
- Tests mock HTTP by spying on `client.http.request`, or by setting `client.http.defaults.adapter`.
- Encryption must match the Go SDK, the PHP SDK and the web app byte for byte. Changes to `src/encryption` need the shared vectors in `tests/fixtures` to keep passing.

## Commands

```bash
npm ci
npm run lint
npm test
npm run build
npm audit --omit=dev
```

CI (`.github/workflows/ci.yml`) runs all of these on Node 22, 24 and 26.

## Security

- Never log or expose the API key or client keys.
- The server never receives client-managed key material: encrypt before `secrets.store`, and send only key proofs.
