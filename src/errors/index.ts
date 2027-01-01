import { retryAfterMs } from "../retryAfter";

/**
 * API error wrapping the server's error envelope ({ error, message, details }).
 * The `code` mirrors the server machine codes (and the Go SDK sentinels).
 */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 0,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message || code);
    this.name = "ApiError";
  }
}

/** A ciphertext that is not valid base64, is too short, or does not open under the key; `cause` holds the underlying error, if any. */
export class DecryptionError extends Error {
  constructor(
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = "DecryptionError";
  }
}

export const ErrorCodes = {
  ALREADY_CANCELLING: "already_cancelling",
  APP_DISABLED: "app_disabled",
  CANCELLATION_FAILED: "cancellation_failed",
  CARDS_NOT_SUPPORTED: "cards_not_supported",
  CLIENT_MANAGED: "client_managed",
  CONNECTION_GONE: "connection_gone",
  CONNECTION_KEY: "connection_key",
  CONTENT_REQUIRED_FOR_OLD_KEY: "content_required_for_old_key",
  ENVIRONMENT_DELETE_FAILED: "environment_delete_failed",
  ENVIRONMENT_UPDATE_FAILED: "environment_update_failed",
  FUNDING_FAILED: "funding_failed",
  INSUFFICIENT_PERMISSIONS: "insufficient_permissions",
  INTERNAL_ERROR: "internal_error",
  INVALID_AUTHENTICATION: "invalid_authentication",
  INVALID_PARAMETER_COMBINATION: "invalid_parameter_combination",
  INVALID_TOKEN: "invalid_token",
  INVOICE_NOT_PAYABLE: "invoice_not_payable",
  KEY_PROOF_CLIENT_OUTDATED: "key_proof_client_outdated",
  KEY_PROOF_MISMATCH: "key_proof_mismatch",
  KEY_PROOF_REQUIRED: "key_proof_required",
  KEY_ROTATION_FAILED: "key_rotation_failed",
  LEGACY_ROUTE_SUNSET: "legacy_route_sunset",
  LIMIT_EXCEEDED: "limit_exceeded",
  METHOD_NOT_ALLOWED: "method_not_allowed",
  NO_ACTIVE_ENCRYPTION_KEY: "no_active_encryption_key",
  NO_ACTIVE_SUBSCRIPTION: "no_active_subscription",
  NO_AUTHENTICATED_USER: "no_authenticated_user",
  NO_PENDING_CHANGE: "no_pending_change",
  NOT_CANCELLING: "not_cancelling",
  NOT_FLAT: "not_flat",
  NOT_FOUND: "not_found",
  NOTE_NOT_ADDED: "note_not_added",
  ORGANIZATION_CANCELLED: "organization_cancelled",
  ORGANIZATION_LOCKED: "organization_locked",
  ORGANIZATION_NOT_FOUND: "organization_not_found",
  ORGANIZATION_SUSPENDED: "organization_suspended",
  PAYMENT_METHOD_NOT_FOUND: "payment_method_not_found",
  PAYMENT_METHOD_REJECTED: "payment_method_rejected",
  PAYMENT_OVERDUE: "payment_overdue",
  PAYMENT_REQUIRED: "payment_required",
  PDF_UNAVAILABLE: "pdf_unavailable",
  PLAN_CHANGE_NOT_ALLOWED: "plan_change_not_allowed",
  PLAN_LIMIT_EXCEEDED: "plan_limit_exceeded",
  PROJECT_CREATE_FAILED: "project_create_failed",
  PROJECT_DELETE_FAILED: "project_delete_failed",
  PROJECT_UPDATE_FAILED: "project_update_failed",
  RATE_LIMIT_EXCEEDED: "rate_limit_exceeded",
  RATE_LIMITED: "rate_limited",
  ROTATION_IN_PROGRESS: "rotation_in_progress",
  TARGET_DELETE_FAILED: "target_delete_failed",
  TARGET_UPDATE_FAILED: "target_update_failed",
  TOKEN_CREATOR_NOT_FOUND: "token_creator_not_found",
  TOKEN_NOT_IN_ORGANIZATION: "token_not_in_organization",
  TWO_FACTOR_REQUIRED: "two_factor_required",
  UNAUTHENTICATED: "unauthenticated",
  UNKNOWN_ERROR: "unknown_error",
  UNSUPPORTED_API_VERSION: "unsupported_api_version",
  USER_NOT_IN_ORGANIZATION: "user_not_in_organization",
  VALIDATION_FAILED: "validation_failed",
  /** Version is outside the organization plan's history retention window. */
  VERSION_LOCKED: "version_locked",
  VERSION_PROTECTED: "version_protected",
  ORGANIZATION_REQUIRED: "organization_required",
  INVALID_ARGUMENT: "invalid_argument",
  REQUEST_FAILED: "request_failed",
  INVALID_RESPONSE: "invalid_response",
  /** @deprecated The API no longer sends this code. */
  CLIENT_MANAGED_ENCRYPTION: "client_managed_encryption",
  /** @deprecated The API no longer sends this code. */
  KEY_VERSION_CONFLICT: "key_version_conflict",
} as const;

/** The organization is over a plan limit or its metered API allowance (402); `details` holds the server's other fields, such as usage. */
export class PlanLimitExceededError extends ApiError {
  constructor(
    message: string,
    public readonly resource?: string,
    public readonly upgradeUrl?: string,
    details: Record<string, unknown> = {},
  ) {
    super(ErrorCodes.PLAN_LIMIT_EXCEEDED, message, 402, details);
    this.name = "PlanLimitExceededError";
  }
}

/** The organization is suspended for an overdue invoice (402). */
export class PaymentOverdueError extends ApiError {
  constructor(
    message: string,
    public readonly payUrl?: string,
  ) {
    super(ErrorCodes.PAYMENT_OVERDUE, message, 402);
    this.name = "PaymentOverdueError";
  }
}

/** Any 403; `requiredPermission` names the missing permission when the server sends it. */
export class ForbiddenError extends ApiError {
  constructor(
    code: string,
    message: string,
    details: Record<string, unknown> = {},
    public readonly requiredPermission?: string,
  ) {
    super(code, message, 403, details);
    this.name = "ForbiddenError";
  }
}

/** Any 401: the API key or token is missing, invalid or expired. */
export class UnauthorizedError extends ApiError {
  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(code, message, 401, details);
    this.name = "UnauthorizedError";
  }
}

/** Any 404. */
export class NotFoundError extends ApiError {
  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(code, message, 404, details);
    this.name = "NotFoundError";
  }
}

/** Any 409. */
export class ConflictError extends ApiError {
  constructor(code: string, message: string, details: Record<string, unknown> = {}) {
    super(code, message, 409, details);
    this.name = "ConflictError";
  }
}

/** Any 422; `errors` holds the field messages the server sends, keyed by field. */
export class ValidationError extends ApiError {
  constructor(
    code: string,
    message: string,
    details: Record<string, unknown> = {},
    public readonly errors: Record<string, string[]> = {},
    status = 422,
  ) {
    super(code, message, status, details);
    this.name = "ValidationError";
  }
}

/** A 429 that outlived the client's retries; `retryAfter` is in seconds, when the server sends it. */
export class RateLimitedError extends ApiError {
  constructor(
    code: string,
    message: string,
    details: Record<string, unknown> = {},
    public readonly retryAfter?: number,
  ) {
    super(code, message, 429, details);
    this.name = "RateLimitedError";
  }
}

/** Rejects an empty organization before a request is sent. */
export function requireOrganization(organization: string): void {
  if (!organization) {
    throw new ValidationError(ErrorCodes.ORGANIZATION_REQUIRED, "organization is required", {}, { organization: ["organization context is required"] }, 0);
  }
}

/** A client-side argument error, raised before a request is sent. */
export function invalidArgument(field: string, message: string): ValidationError {
  return new ValidationError(ErrorCodes.INVALID_ARGUMENT, message, {}, { [field]: [message] }, 0);
}

/**
 * Joins named path segments as "/a/b", URL-encoding each one. Rejects an empty
 * segment, "." or "..", and any containing / \ ? # or %, which the server
 * would decode into another path before routing.
 */
export function pathSegments(segments: Record<string, string | number>): string {
  return Object.entries(segments)
    .map(([name, value]) => {
      const segment = String(value);
      if (segment === "") {
        throw invalidArgument(name, `${name} is required`);
      }
      if (segment === "." || segment === "..") {
        throw invalidArgument(name, `${name} must not be "." or ".."`);
      }
      if (/[/\\?#%]/.test(segment)) {
        throw invalidArgument(name, `${name} must not contain /, \\, ?, # or %`);
      }
      return `/${encodeURIComponent(segment)}`;
    })
    .join("");
}

interface ErrorBody {
  error?: string;
  message?: string;
  details?: Record<string, unknown>;
  errors?: Record<string, string | string[]>;
  resource?: string;
  upgrade_url?: string;
  pay_url?: string;
  required_permission?: string;
}

function fieldErrors(errors: ErrorBody["errors"]): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(errors ?? {}).map(([field, messages]) => [field, Array.isArray(messages) ? messages : [messages]]),
  );
}

export function errorFromResponse(
  status: number,
  body: ErrorBody | undefined,
  headers: Record<string, unknown> = {},
): ApiError {
  const code = body?.error ?? "api_error";
  const message = body?.message ?? "API request failed";
  const details = body?.details ?? {};

  if (status === 402 && code === ErrorCodes.PLAN_LIMIT_EXCEEDED) {
    const named = ["error", "message", "resource", "upgrade_url"];
    const rest = Object.fromEntries(Object.entries(body ?? {}).filter(([field]) => !named.includes(field)));
    return new PlanLimitExceededError(message, body?.resource, body?.upgrade_url, rest);
  }
  if (status === 402 && code === ErrorCodes.PAYMENT_OVERDUE) {
    return new PaymentOverdueError(message, body?.pay_url);
  }

  switch (status) {
    case 401:
      return new UnauthorizedError(code, message, details);
    case 403:
      return new ForbiddenError(code, message, details, body?.required_permission);
    case 404:
      return new NotFoundError(code, message, details);
    case 409:
      return new ConflictError(code, message, details);
    case 422:
      return new ValidationError(code, message, details, fieldErrors(body?.errors));
    case 429: {
      const header = headers["retry-after"];
      const ms = retryAfterMs(typeof header === "string" || typeof header === "number" ? String(header) : undefined);
      return new RateLimitedError(code, message, details, ms === undefined ? undefined : Math.ceil(ms / 1000));
    }
  }
  return new ApiError(code, message, status, details);
}
