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

export const ErrorCodes = {
  CLIENT_MANAGED_ENCRYPTION: "client_managed_encryption",
  INVALID_PARAMETER_COMBINATION: "invalid_parameter_combination",
  NO_ACTIVE_ENCRYPTION_KEY: "no_active_encryption_key",
  KEY_PROOF_MISMATCH: "key_proof_mismatch",
  KEY_PROOF_REQUIRED: "key_proof_required",
  KEY_PROOF_CLIENT_OUTDATED: "key_proof_client_outdated",
  KEY_VERSION_CONFLICT: "key_version_conflict",
  CONTENT_REQUIRED_FOR_OLD_KEY: "content_required_for_old_key",
  VERSION_PROTECTED: "version_protected",
  /** Version is outside the organization plan's history retention window. */
  VERSION_LOCKED: "version_locked",
  PLAN_LIMIT_EXCEEDED: "plan_limit_exceeded",
  PAYMENT_OVERDUE: "payment_overdue",
  INSUFFICIENT_PERMISSIONS: "insufficient_permissions",
  NOT_FOUND: "not_found",
  ORGANIZATION_REQUIRED: "organization_required",
  INVALID_ARGUMENT: "invalid_argument",
  REQUEST_FAILED: "request_failed",
  INVALID_RESPONSE: "invalid_response",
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
