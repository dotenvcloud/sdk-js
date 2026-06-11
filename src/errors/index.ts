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
  KEY_PROOF_MISMATCH: "key_proof_mismatch",
  KEY_PROOF_REQUIRED: "key_proof_required",
  KEY_VERSION_CONFLICT: "key_version_conflict",
  CONTENT_REQUIRED_FOR_OLD_KEY: "content_required_for_old_key",
  NOT_FOUND: "not_found",
} as const;
