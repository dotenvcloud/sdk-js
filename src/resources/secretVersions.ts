import type { Client } from "../client";
import { invalidArgument } from "../errors";

export interface VersionListOptions {
  target?: string;
  environment?: string;
  page?: number;
  perPage?: number;
}

/** Metadata of a single backup version (no content). */
export interface SecretVersionAttributes {
  action: string;
  size_bytes: number;
  is_client_encrypted: boolean;
  encryption_key_version: string | null;
  key_version?: string | null;
  created_at: string | null;
  created_by?: { id: number; name: string } | null;
  metadata?: Record<string, unknown> | null;
  /**
   * True when this version is outside the organization plan's retention window.
   * Its metadata is still listed, but fetching content or restoring it returns
   * a `version_locked` ApiError until the plan is upgraded. Older servers omit
   * the field (treat as false).
   */
  locked?: boolean;
  locked_reason?: string | null;
}

export interface SecretVersionResource {
  type: "secret-versions";
  id: string;
  attributes: SecretVersionAttributes;
}

/** A single version with its encrypted content and key descriptor (never plaintext). */
export interface SecretVersionContentResource {
  type: "secret-versions";
  id: string;
  attributes: SecretVersionAttributes;
  /** Client-layer ciphertext, or null for a delete snapshot of an empty level. */
  content: string | null;
  /** Encryption-key descriptor; never carries client-managed key material. */
  key?: Record<string, unknown> | null;
}

function versionPath(versionId: number | string): string {
  if (!/^[1-9]\d*$/.test(String(versionId))) {
    throw invalidArgument("versionId", "versionId must be a positive integer");
  }
  return `/${versionId}`;
}

/** Secret backup/version history. */
export class SecretVersions {
  constructor(private readonly client: Client) {}

  list(project: string, opts: VersionListOptions = {}): Promise<{ data: SecretVersionResource[]; meta: { current_page: number; last_page: number; per_page: number; total: number } }> {
    return this.client.orgRequest("POST", "/secrets/versions", {
      project,
      target: opts.target,
      environment: opts.environment,
      page: opts.page,
      per_page: opts.perPage,
    });
  }

  async get(versionId: number | string): Promise<{ data: SecretVersionContentResource }> {
    return this.client.orgRequest("GET", `/secrets/versions${versionPath(versionId)}`);
  }

  /**
   * For client-managed old-key versions, pass content and keyProofV2 (see encryption.deriveKeyProof).
   * keyProof is deprecated; pass undefined.
   */
  async restore(versionId: number | string, content?: string, keyProof?: string, keyProofV2?: string): Promise<{ message?: string; data: { type: string; secret_id: number; restored_from: string } }> {
    const body = content != null ? { content, ...(keyProof ? { key_proof: keyProof } : {}), key_proof_v2: keyProofV2 } : undefined;
    return this.client.orgRequest("POST", `/secrets/versions${versionPath(versionId)}/restore`, body);
  }

  /** Pass force to delete a version the server reports as version_protected. */
  async delete(versionId: number | string, opts: { force?: boolean } = {}): Promise<void> {
    const query = opts.force ? "?force=1" : "";
    await this.client.orgRequest("DELETE", `/secrets/versions${versionPath(versionId)}${query}`);
  }

  async purgeHistory(project: string, opts: { target?: string; environment?: string; scope?: "level" | "project" } = {}): Promise<number> {
    const result = await this.client.orgRequest<{ data: { purged_count: number } }>(
      "POST",
      "/secrets/versions/purge",
      { project, target: opts.target, environment: opts.environment, scope: opts.scope ?? "level", confirmed: true },
    );
    return result?.data?.purged_count ?? 0;
  }
}
