/**
 * API error wrapping the F-19 envelope ({ error, message, details }). The `code`
 * mirrors the server machine codes (and the Go SDK sentinels).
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
  REQUEST_FAILED: "request_failed",
  INVALID_RESPONSE: "invalid_response",
} as const;

/** The organization is over a plan limit or its metered API allowance (402). */
export class PlanLimitExceededError extends ApiError {
  constructor(
    message: string,
    public readonly resource?: string,
    public readonly upgradeUrl?: string,
  ) {
    super(ErrorCodes.PLAN_LIMIT_EXCEEDED, message, 402);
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

interface ErrorBody {
  error?: string;
  message?: string;
  details?: Record<string, unknown>;
  resource?: string;
  upgrade_url?: string;
  pay_url?: string;
  required_permission?: string;
}

export function errorFromResponse(
  status: number,
  body: ErrorBody | undefined,
): ApiError {
  const code = body?.error ?? "api_error";
  const message = body?.message ?? "API request failed";

  if (status === 402 && code === ErrorCodes.PLAN_LIMIT_EXCEEDED) {
    return new PlanLimitExceededError(
      message,
      body?.resource,
      body?.upgrade_url,
    );
  }
  if (status === 402 && code === ErrorCodes.PAYMENT_OVERDUE) {
    return new PaymentOverdueError(message, body?.pay_url);
  }
  if (status === 403) {
    return new ForbiddenError(
      code,
      message,
      body?.details ?? {},
      body?.required_permission,
    );
  }
  return new ApiError(code, message, status, body?.details ?? {});
}
