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
  NOT_FOUND: "not_found",
  REQUEST_FAILED: "request_failed",
  INVALID_RESPONSE: "invalid_response",
} as const;
