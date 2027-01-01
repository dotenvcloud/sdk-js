# DotEnv JavaScript SDK

TypeScript client for the [DotEnv](https://dotenv.cloud) API, with the platform's client-side encryption helpers. It runs on Node.js 22+ and in browsers that provide WebCrypto. The bundled typings need TypeScript 5.7 or later.

```bash
npm install @dotenvcloud/sdk
```

The package ships CommonJS (`dist/index.cjs`), ESM (`dist/index.mjs`) and typings for both.

## Client

```typescript
import { Client } from "@dotenvcloud/sdk";

const client = new Client({
  apiKey: process.env.DOTENV_API_KEY!,
  organization: "01J...", // organization ULID
  // baseUrl: "https://api.dotenv.cloud",
  // timeout: 30_000,     // request timeout in ms
  // maxRetries: 3,      // see "Retries" below
  // userAgent: "my-app/1.0",
});
```

Every call returns a promise and rejects with `ApiError` on failure.

`organization` is needed by every call under `/api/v1/{org}/...`. Such a call rejects with a `ValidationError` (`organization_required`) before anything is sent when it is empty. `client.user`, `client.organizations` and `client.apiKeys` do not use it, so a client without one can list the organizations first.

Outside browsers each request sends `User-Agent: dotenv-js-sdk/<version>`; `userAgent` replaces it. Browsers do not let scripts set that header.

**Retries** (the Go SDK's policy): a 429 is retried for any method, honouring `Retry-After` up to 30 seconds. A 500/502/503/504 or a network error is retried only for GET, HEAD, OPTIONS, PUT and DELETE, never POST or PATCH, with exponential backoff (1s, 2s, 4s, plus jitter). This SDK also honours `Retry-After` on a retried 5xx. Up to 3 retries; `maxRetries: 0` turns them off. A DELETE retried after a network error can reject with `NotFoundError` when the first attempt already deleted the resource.

## Resources

### `client.secrets`

| Method                                                                                  | Request                                                                                       |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `get(project, { target?, environment? })`                                               | `GET /api/v1/{org}/{project}[/{target}[/{environment}]]/secrets`, each level's stored content |
| `retrieve(project, { target?, environment?, action?, merge? })`                         | `POST /api/v1/{org}/secrets/retrieve`                                                         |
| `store(project, content, { target?, environment?, keyProof?, keyProofV2?, noBackup? })` | `POST /api/v1/{org}/secrets/store`                                                            |
| `delete(project, { target?, environment?, noBackup? })`                                 | `POST /api/v1/{org}/secrets/delete`                                                           |

`environment` requires `target`. Each level in `data.attributes.levels` (absent when no level has secrets) has `content`, `encrypted`, `source` and its secret `id`.

`content` is the level's content as stored. For client-managed projects, encrypt it first (see Encryption) and pass the key proof as `keyProofV2`. `keyProof` is deprecated: the SDK sends `key_proof` only when it is given. `store` returns the level written as `data.level`, its slug as `data.source` and the stored size as `data.bytes`.

`retrieve` takes `action` `"read"` (the default: each level as stored), `"decrypt"` (the server decrypts a server-managed project's levels) or `"key:retrieve"` (the key descriptor as `content`). With `"decrypt"`, `merge: true` returns the levels merged into `data.attributes.content`, and `merge: "both"` returns the merged content and the levels.

### `client.secretVersions`

| Method                                                      | Request                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `list(project, { target?, environment?, page?, perPage? })` | `POST /api/v1/{org}/secrets/versions`                                                       |
| `get(versionId)`                                            | `GET /api/v1/{org}/secrets/versions/{id}`                                                   |
| `restore(versionId, content?, keyProof?, keyProofV2?)`      | `POST /api/v1/{org}/secrets/versions/{id}/restore`                                          |
| `delete(versionId, { force? })`                             | `DELETE /api/v1/{org}/secrets/versions/{id}`; `force` deletes a `version_protected` version |
| `purgeHistory(project, { target?, environment?, scope? })`  | `POST /api/v1/{org}/secrets/versions/purge`, resolves to the number purged                  |

`restore` needs `content` and `keyProofV2` only for a client-managed old-key version; `keyProof` is deprecated (pass `undefined`).

Listed versions carry `locked: true` when they are outside the plan's history retention. Fetching or restoring one rejects with `version_locked`.

### `client.encryptionKeys`

| Method                                                         | Request                                                                                                                                         |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `get(project)`                                                 | `GET /api/v1/{org}/{project}/encryption-key`: `keyCheckSalt` and `keyCheckIterations` in both modes, plus `key` when server-managed, and `hint` |
| `history(project)`                                             | `GET /api/v1/{org}/{project}/encryption-key/history`                                                                                            |
| `rotate(project, historyPolicy?)`                              | `POST /api/v1/{org}/{project}/encryption-key/rotate` (`"keep"` or `"re_encrypt"`)                                                               |
| `pendingReencrypt(project, limit = 50)`                        | `POST /api/v1/{org}/{project}/secrets/re-encrypt-history/pending`                                                                               |
| `submitReencrypted(project, versions, keyProof?, keyProofV2?)` | `POST /api/v1/{org}/{project}/secrets/re-encrypt-history`                                                                                       |
| `rotateClientKeys(project, input)`                             | `POST /api/v1/{org}/{project}/secrets/rotate-client-keys`                                                                                       |

`submitReencrypted` is proven by `keyProofV2`; `keyProof` is deprecated (pass `undefined`).

`rotateClientKeys` rotates a client-managed key. Send **every** secret in the project, re-encrypted under the new key, with the new key's proof. The server rejects an incomplete set with a `ValidationError` on `secrets` and changes nothing. Older servers rotated only the secrets sent and left the rest under the old key, which the new descriptor no longer describes. Collect the levels of the project, each target and each environment, keyed by secret `id` (the project level comes back on every call):

```typescript
import { encryption, type SecretLevel } from "@dotenvcloud/sdk";

const project = "my-project";
const levels = new Map<number, SecretLevel>();
const collect = async (
  opts: { target?: string; environment?: string } = {},
) => {
  const { data } = await client.secrets.get(project, opts);
  for (const level of Object.values(data.attributes.levels ?? {})) {
    if (level.id !== undefined) {
      levels.set(level.id, level);
    }
  }
};
await collect();
for (const target of await client.targets.list(project)) {
  await collect({ target: target.slug });
  for (const environment of await client.environments.list(
    project,
    target.slug,
  )) {
    await collect({ target: target.slug, environment: environment.slug });
  }
}

const old = await client.encryptionKeys.get(project);
const oldKey = await encryption.deriveDataKey(
  oldClientKey,
  old.keyCheckSalt!,
  old.keyCheckIterations!,
);
const next = await encryption.generateKeyProof(newClientKey);
const newKey = await encryption.deriveDataKey(
  newClientKey,
  next.salt,
  next.iterations,
);

const secrets = await Promise.all(
  [...levels].map(async ([id, level]) => ({
    id,
    content: await encryption.encryptWithDataKey(
      await encryption.decryptWithDataKey(level.content, oldKey),
      newKey,
    ),
  })),
);

await client.encryptionKeys.rotateClientKeys(project, {
  secrets,
  keyCheck: next.proof,
  keyCheckSalt: next.salt,
  keyCheckIterations: next.iterations,
  historyPolicy: "keep", // or "re_encrypt", then drive pendingReencrypt / submitReencrypted
});
```

It resolves to `{ count, newKeyVersion, historyPolicy, reencryptProgressId }`.

### `client.projects`

| Method                   | Request                          |
| ------------------------ | -------------------------------- |
| `list()`                 | `GET /api/v1/{org}/projects`     |
| `get(project)`           | `GET /api/v1/{org}/{project}`    |
| `create(input)`          | `POST /api/v1/{org}/projects`    |
| `update(project, input)` | `PATCH /api/v1/{org}/{project}`  |
| `delete(project)`        | `DELETE /api/v1/{org}/{project}` |

`create` takes `name` and optionally `description`, `secretFormat` (`env`, `json`, `yaml` or `text`) and `storageMode`. With no `storageMode` the project is server-managed and the server generates its key (`encryptionKey` supplies one instead). A client-managed project (`storageMode: "client"`) needs `keyCheck`, `keyCheckSalt` and `keyCheckIterations`, the proof of your key. `encryption.generateKeyProof` makes them:

```typescript
import { encryption } from "@dotenvcloud/sdk";

const { salt, proof, iterations } =
  await encryption.generateKeyProof(clientKey);
await client.projects.create({
  name: "my-project",
  storageMode: "client",
  keyCheck: proof,
  keyCheckSalt: salt,
  keyCheckIterations: iterations,
});
```

`update` sends only the fields you pass: `name`, `description`, `slug`.

Projects, targets and environments resolve to camelCase objects with a string `id`, for example `{ id, name, slug, description, secretFormat, targetCount, createdAt, ... }`.

### `client.targets`

| Method                           | Request                                   |
| -------------------------------- | ----------------------------------------- |
| `list(project)`                  | `GET /api/v1/{org}/{project}/targets`     |
| `get(project, target)`           | `GET /api/v1/{org}/{project}/{target}`    |
| `create(project, input)`         | `POST /api/v1/{org}/{project}/targets`    |
| `update(project, target, input)` | `PATCH /api/v1/{org}/{project}/{target}`  |
| `delete(project, target)`        | `DELETE /api/v1/{org}/{project}/{target}` |

`create` takes `name` and `description?`; `update` takes any of `name`, `description`, `slug`.

### `client.environments`

| Method                                        | Request                                                 |
| --------------------------------------------- | ------------------------------------------------------- |
| `list(project, target)`                       | `GET /api/v1/{org}/{project}/{target}/environments`     |
| `get(project, target, environment)`           | `GET /api/v1/{org}/{project}/{target}/{environment}`    |
| `create(project, target, input)`              | `POST /api/v1/{org}/{project}/{target}/environments`    |
| `update(project, target, environment, input)` | `PATCH /api/v1/{org}/{project}/{target}/{environment}`  |
| `delete(project, target, environment)`        | `DELETE /api/v1/{org}/{project}/{target}/{environment}` |

`create` takes `name`, `status?` and `description?`; `update` takes any of `name`, `status`, `description`, `slug`.

### `client.organizations`

| Method                 | Request                             |
| ---------------------- | ----------------------------------- |
| `list()`               | `GET /api/v1/organizations`         |
| `get(id)`              | `GET /api/v1/organizations/{id}`    |
| `create({ name })`     | `POST /api/v1/organizations`        |
| `update(id, { name })` | `PATCH /api/v1/organizations/{id}`  |
| `delete(id)`           | `DELETE /api/v1/organizations/{id}` |

`id` is the organization's ULID. An organization API key lists only its own organization; a user token lists all of the user's.

### `client.apiKeys`

| Method                           | Request                                                 |
| -------------------------------- | ------------------------------------------------------- |
| `list(org, { page?, perPage? })` | `GET /api/v1/organizations/{org}/api-keys`              |
| `create(org, input)`             | `POST /api/v1/organizations/{org}/api-keys`             |
| `update(org, keyId, { name })`   | `PUT /api/v1/organizations/{org}/api-keys/{id}`         |
| `rotate(org, keyId)`             | `POST /api/v1/organizations/{org}/api-keys/{id}/rotate` |
| `delete(org, keyId)`             | `DELETE /api/v1/organizations/{org}/api-keys/{id}`      |

`org` is the organization's ULID. `list` resolves to `{ data, meta }`, where `meta` has `currentPage`, `lastPage`, `perPage` and `total`. `create` takes `name`, `abilities` (permission names, or `["*"]`) and optionally `expiration` (`never`, `30days`, `60days`, `90days`, `1year`) or `expiresAt` (a date, sent as a custom expiry). `create` resolves to `{ token, name, abilities, expiresAt }` and `rotate` to `{ token, key }`. Those are the only times the full token is returned.

### `client.user`

| Method  | Request            |
| ------- | ------------------ |
| `get()` | `GET /api/v1/user` |

Resolves to `{ user, organizations }`: `user` is `{ id, name, email, isVerified, createdAt, updatedAt }`, and each organization is `{ id, ulid, name, role }`. With an organization API key, `user` is the user who created the key.

## Errors

```typescript
import { ApiError, ErrorCodes } from "@dotenvcloud/sdk";

try {
  await client.secretVersions.get("42");
} catch (e) {
  if (e instanceof ApiError && e.code === ErrorCodes.VERSION_LOCKED) {
    // e.status === 403, e.details holds the server's details
  }
}
```

`ApiError` has `code` (the server's machine code, or `api_error`), `message`, `status` (0 for network failures) and `details`. `ErrorCodes` has an entry for every code the server sends. Besides the server codes, the client raises:

- `request_failed` when the request could not be sent;
- `invalid_response` when a successful response is not JSON.

- `organization_required` (a `ValidationError` with status 0) when an organization-scoped call has no organization;
- `invalid_argument` (a `ValidationError` with status 0) when a path argument (project, target, environment, organization id, API key id) is empty, `.` or `..`, or contains `/`, `\`, `?`, `#` or `%`; when a version id is not a positive integer; or when `secrets.get` has an environment without a target. Other path characters are URL-encoded.

Subclasses of `ApiError` by status. Each keeps the server's `code`, so `e.code === ErrorCodes.KEY_PROOF_MISMATCH` still works on a `ValidationError`:

- `UnauthorizedError` (any 401): the API key or token is missing, invalid or expired;
- `PlanLimitExceededError` (402 `plan_limit_exceeded`): `resource` and `upgradeUrl`, each set when the server sends it;
- `PaymentOverdueError` (402 `payment_overdue`): `payUrl`, the link to the overdue invoice;
- `ForbiddenError` (any 403): `requiredPermission`, the permission the request needs, when the server sends it;
- `NotFoundError` (any 404);
- `ConflictError` (any 409);
- `ValidationError` (any 422): `errors`, the field messages keyed by field (`{ name: ["The name field is required."] }`), empty when the server sends none;
- `RateLimitedError` (a 429 after the retries): `retryAfter`, the seconds from the `Retry-After` header, when the server sends it.

```typescript
import { ValidationError } from "@dotenvcloud/sdk";

try {
  await client.projects.create({ name: "" });
} catch (e) {
  if (e instanceof ValidationError) {
    console.log(e.errors.name);
  }
}
```

## Encryption

`encryption` exports the platform's AES-256-GCM helpers, using WebCrypto. Ciphertext is `base64(IV[12] + ciphertext + tag[16])`.

Content is encrypted the same way in both storage modes. Only the key differs: a server-managed project's key is `key` in its descriptor, and a client-managed project's key is yours and never reaches the server. When the descriptor has a `keyCheckSalt` (sent in both modes), the content is encrypted with a data key derived from the key, the salt and `keyCheckIterations` by PBKDF2 (`encryptWithKey` / `decryptWithKey`). Data under a key without a salt is read with the deprecated `decryptWithLegacyProjectKey`.

```typescript
import { encryption } from "@dotenvcloud/sdk";

const desc = await client.encryptionKeys.get("my-project");
const key = desc.managed === "server" ? desc.key! : clientKey;

async function decrypt(ciphertext: string): Promise<string> {
  if (!desc.keyCheckSalt) {
    return encryption.decryptWithLegacyProjectKey(ciphertext, key);
  }
  return encryption.decryptWithKey(
    ciphertext,
    key,
    desc.keyCheckSalt,
    desc.keyCheckIterations!,
  );
}

const { data } = await client.secrets.get("my-project");
const level = data.attributes.levels?.project;
const plaintext = level ? await decrypt(level.content) : "";
```

To write, encrypt the same way. A client-managed project also needs the key proof:

```typescript
const ciphertext = await encryption.encryptWithKey(
  content,
  clientKey,
  desc.keyCheckSalt!,
  desc.keyCheckIterations!,
);

const keyProofV2 = await encryption.deriveKeyProof(
  clientKey,
  desc.keyCheckSalt!,
  desc.keyCheckIterations!,
);
await client.secrets.store("my-project", ciphertext, { keyProofV2 });
```

To encrypt or decrypt many values under one key, derive the data key once with `deriveDataKey` and use `encryptWithDataKey` / `decryptWithDataKey`, which take exactly 32 bytes. `verifyKeyProof` checks a key against a stored `v2:` proof; any other proof format never matches.

Decryption rejects with a `DecryptionError` when the ciphertext is not valid base64, is shorter than an IV and a tag, or does not open under the key. `cause` holds the underlying error when there is one.

Deprecated, kept for compatibility: `encryptWithProjectKey`, `decryptWithProjectKey` (use `encryptWithKey` / `decryptWithKey`), `deriveLegacyKeyProof` (the server no longer accepts this format) and `deriveKeyProofs` (returns only `v2`; `legacy` is empty; use `deriveKeyProof`).

For a server-managed project, `client.secrets.retrieve(project, { action: "decrypt", merge: true })` has the server decrypt and merge the levels instead.

## Development

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

CI runs these steps and `npm audit --omit=dev` on Node 22, 24 and 26.

## License

MIT
