# DotEnv JavaScript SDK

TypeScript client for the [DotEnv](https://dotenv.cloud) API, with the platform's client-side encryption helpers. It runs on Node.js 22+ and in browsers that provide WebCrypto. The bundled typings need TypeScript 5.7 or later.

The package is not published to npm yet. Build it from source:

```bash
npm ci
npm run build   # dist/index.cjs (CommonJS), dist/index.mjs (ESM), dist/index.d.ts + dist/index.d.mts
```

## Client

```typescript
import { Client } from "@dotenv/sdk";

const client = new Client({
  apiKey: process.env.DOTENV_API_KEY!,
  organization: "01J...", // organization ULID
  // baseUrl: "https://api.dotenv.cloud",
  // timeout: 30_000,     // request timeout in ms
  // maxRetries: 3,      // see "Retries" below
});
```

Every call returns a promise and rejects with `ApiError` on failure.

**Retries** (the same policy as the Go and PHP SDKs): a 429 is retried for any method, honouring `Retry-After` up to 30 seconds. A 500/502/503/504 or a network error is retried only for GET, HEAD, OPTIONS, PUT and DELETE, never POST or PATCH, with exponential backoff (1s, 2s, 4s, plus jitter). Up to 3 retries; `maxRetries: 0` turns them off.

## Resources

### `client.secrets`

| Method                                                                                  | Request                                                                                       |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `get(project, { target?, environment? })`                                               | `GET /api/v1/{org}/{project}[/{target}[/{environment}]]/secrets`, each level's stored content |
| `store(project, content, { target?, environment?, keyProof?, keyProofV2?, noBackup? })` | `POST /api/v1/{org}/secrets/store`                                                            |
| `delete(project, { target?, environment?, noBackup? })`                                 | `POST /api/v1/{org}/secrets/delete`                                                           |

`content` is the level's content as stored. For client-managed projects, encrypt it first (see Encryption) and pass the key proofs.

### `client.secretVersions`

| Method                                                      | Request                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `list(project, { target?, environment?, page?, perPage? })` | `POST /api/v1/{org}/secrets/versions`                                                       |
| `get(versionId)`                                            | `GET /api/v1/{org}/secrets/versions/{id}`                                                   |
| `restore(versionId, content?, keyProof?, keyProofV2?)`      | `POST /api/v1/{org}/secrets/versions/{id}/restore`                                          |
| `delete(versionId, { force? })`                             | `DELETE /api/v1/{org}/secrets/versions/{id}`; `force` deletes a `version_protected` version |
| `purgeHistory(project, { target?, environment?, scope? })`  | `POST /api/v1/{org}/secrets/versions/purge`, resolves to the number purged                  |

Listed versions carry `locked: true` when they are outside the plan's history retention. Fetching or restoring one rejects with `version_locked`.

### `client.encryptionKeys`

| Method                                                        | Request                                                                                                                            |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `get(project)`                                                | `GET /api/v1/{org}/{project}/encryption-key`: the key (server-managed) or `keyCheckSalt` and `keyCheckIterations` (client-managed) |
| `history(project)`                                            | `GET /api/v1/{org}/{project}/encryption-key/history`                                                                               |
| `rotate(project, historyPolicy?)`                             | `POST /api/v1/{org}/{project}/encryption-key/rotate` (`"keep"` or `"re_encrypt"`)                                                  |
| `pendingReencrypt(project, limit = 50)`                       | `POST /api/v1/{org}/{project}/secrets/re-encrypt-history/pending`                                                                  |
| `submitReencrypted(project, versions, keyProof, keyProofV2?)` | `POST /api/v1/{org}/{project}/secrets/re-encrypt-history`                                                                          |

## Errors

```typescript
import { ApiError, ErrorCodes } from "@dotenv/sdk";

try {
  await client.secretVersions.get("42");
} catch (e) {
  if (e instanceof ApiError && e.code === ErrorCodes.VERSION_LOCKED) {
    // e.status === 403, e.details holds the server's details
  }
}
```

`ApiError` has `code` (the server's machine code, or `api_error`), `message`, `status` (0 for network failures) and `details`. Besides the server codes, the client raises:

- `request_failed` when the request could not be sent;
- `invalid_response` when a successful response is not JSON.

Three subclasses of `ApiError` carry extra fields:

- `PlanLimitExceededError` (402 `plan_limit_exceeded`): `resource` and `upgradeUrl`, each set when the server sends it;
- `PaymentOverdueError` (402 `payment_overdue`): `payUrl`, the link to the overdue invoice;
- `ForbiddenError` (any 403): `requiredPermission`, the permission the request needs, when the server sends it.

## Encryption

`encryption` exports the platform's AES-256-GCM helpers, using WebCrypto. Ciphertext is `base64(IV[12] + ciphertext + tag[16])`.

```typescript
import { encryption } from "@dotenv/sdk";

const dataKey = await encryption.deriveDataKey(clientKey, saltB64, iterations);
const ciphertext = await encryption.encryptWithDataKey(content, dataKey);
const plaintext = await encryption.decryptWithDataKey(ciphertext, dataKey);

const proofs = await encryption.deriveKeyProofs(clientKey, saltB64, iterations);
await client.secrets.store("my-project", ciphertext, {
  keyProof: proofs.legacy,
  keyProofV2: proofs.v2,
});
```

The salt and iteration count come from the project's encryption-key descriptor:

```typescript
const { keyCheckSalt, keyCheckIterations } =
  await client.encryptionKeys.get("my-project");
```

## Development

```bash
npm run lint
npm test
npm run build
```

CI runs these steps and `npm audit --omit=dev` on Node 22, 24 and 26.

## License

MIT
