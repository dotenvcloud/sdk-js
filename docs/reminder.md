# CRITICAL DEVELOPMENT REMINDERS - JS/TS SDK

<critical>
- NEVER make assumptions about how ANY code works. If you haven't read the actual code in THIS codebase, you don't know how it works. Period.
</critical>

## TypeScript Requirements
- Strict mode enabled (tsconfig.json)
- Explicit return types on public methods
- Interface-first design for API contracts
- Avoid 'any' type - use 'unknown' or generics

## Dual Environment Support
- Works in Node.js (22+) AND browsers
- Conditional imports for Node-specific features
- HTTP through axios (the only runtime dependency)
- Separate entry points if needed

## SDK Architecture
- Promise-based API (async/await support)
- Method chaining for configuration
- Tree-shakeable exports
- Minimal dependencies

## Encryption Implementation
- Client-side encryption: AES-256-GCM
- 32-byte keys, 12-byte IV, base64(IV + ciphertext + tag)
- Use Web Crypto API (browser) / Node crypto
- Same format as CLI and other SDKs

## Error Handling
- Custom error classes extending Error
- Preserve stack traces
- Map HTTP statuses to ApiError subclasses that keep the server code