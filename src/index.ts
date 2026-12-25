export { Client } from "./client";
export type { ClientOptions } from "./client";
export {
  ApiError,
  ConflictError,
  ErrorCodes,
  ForbiddenError,
  NotFoundError,
  PaymentOverdueError,
  PlanLimitExceededError,
  RateLimitedError,
  UnauthorizedError,
  ValidationError,
} from "./errors";
export { Secrets } from "./resources/secrets";
export type { SecretLevel, SecretsHierarchy } from "./resources/secrets";
export { SecretVersions } from "./resources/secretVersions";
export type { VersionListOptions, SecretVersionAttributes, SecretVersionResource, SecretVersionContentResource } from "./resources/secretVersions";
export { EncryptionKeys } from "./resources/encryptionKeys";
export type { EncryptionKeyDescriptor } from "./resources/encryptionKeys";
export * as encryption from "./encryption";
