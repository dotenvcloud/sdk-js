import type { Client } from "../client";
import { KEY_PROOF_PREFIX } from "../encryption";
import { ApiError, pathSegments } from "../errors";
import { camelize } from "./jsonApi";

export interface ReencryptedVersion {
  id: number;
  content: string;
}

/** A current secret re-encrypted under the new client key. */
export interface RotatedSecret {
  id: number | string;
  content: string;
}

/** The re-encrypted secrets and the new key's proof (see encryption.generateKeyProof). */
export interface ClientKeyRotationInput {
  secrets: RotatedSecret[];
  keyCheck: string;
  keyCheckSalt: string;
  keyCheckIterations: number;
  historyPolicy?: "keep" | "re_encrypt";
}

export interface ClientKeyRotation {
  count: number;
  newKeyVersion: number | string;
  historyPolicy: string;
  reencryptProgressId: number | string | null;
}

const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
const asNumber = (value: unknown) => (typeof value === "number" ? value : undefined);

/**
 * A project's active key descriptor. Server-managed projects also carry the
 * key; client-managed ones never do. keyCheckSalt and keyCheckIterations are
 * sent in both modes when the key has a salt.
 */
export interface EncryptionKeyDescriptor {
  managed?: "server" | "client";
  key?: string;
  version?: number;
  hint?: string;
  keyCheckSalt?: string;
  keyCheckIterations?: number;
  createdAt?: string;
}

/** One key version in a project's key history (wire format). */
export interface EncryptionKeyVersion {
  version: string;
  managed: "server" | "client";
  key_check_salt: string | null;
  key_check_iterations: number | null;
  is_active: boolean;
  created_at: string;
  rotated_at: string | null;
}

/** The new key returned by rotate (wire format); key is sent only to tokens that also hold key:retrieve. */
export interface EncryptionKeyResource {
  type: "encryption-keys";
  id: string;
  attributes: {
    managed: "server" | "client";
    key?: string | null;
    version: number;
    key_check_salt?: string | null;
    key_check_iterations?: number | null;
    created_at: string;
  };
}

/** A history version waiting to be re-encrypted under the current key (wire format). */
export interface PendingReencryptVersion {
  id: number;
  content: string;
  key_version: string;
}

/** Encryption key descriptor, history and re-encryption. */
export class EncryptionKeys {
  constructor(private readonly client: Client) {}

  async get(project: string): Promise<EncryptionKeyDescriptor> {
    const result = await this.client.orgRequest<{ data?: { attributes?: { content?: string } } }>(
      "GET",
      `${pathSegments({ project })}/encryption-key`,
    );

    let key: Record<string, unknown>;
    try {
      key = (JSON.parse(result?.data?.attributes?.content ?? "") as { key?: Record<string, unknown> }).key ?? {};
    } catch {
      throw new ApiError("invalid_response", "encryption key descriptor is not JSON", 200);
    }

    return {
      managed: key.managed === "server" || key.managed === "client" ? key.managed : undefined,
      key: asString(key.key),
      version: asNumber(key.version),
      hint: asString(key.hint),
      keyCheckSalt: asString(key.key_check_salt),
      keyCheckIterations: asNumber(key.key_check_iterations),
      createdAt: asString(key.created_at),
    };
  }

  async history(project: string): Promise<EncryptionKeyVersion[]> {
    const result = await this.client.orgRequest<{ data: EncryptionKeyVersion[] }>("GET", `${pathSegments({ project })}/encryption-key/history`);
    return result?.data ?? [];
  }

  async rotate(project: string, historyPolicy?: "keep" | "re_encrypt"): Promise<{ message?: string; data: { key: EncryptionKeyResource } }> {
    const body = historyPolicy ? { history_policy: historyPolicy } : undefined;
    return this.client.orgRequest("POST", `${pathSegments({ project })}/encryption-key/rotate`, body);
  }

  /** Rotates a client-managed key; "re_encrypt" also queues history for pendingReencrypt / submitReencrypted. */
  async rotateClientKeys(project: string, input: ClientKeyRotationInput): Promise<ClientKeyRotation> {
    const result = await this.client.orgRequest<{ data?: unknown }>("POST", `${pathSegments({ project })}/secrets/rotate-client-keys`, {
      secrets: input.secrets,
      key_check: input.keyCheck,
      key_check_salt: input.keyCheckSalt,
      key_check_iterations: input.keyCheckIterations,
      history_policy: input.historyPolicy,
    });
    return camelize<ClientKeyRotation>(result?.data);
  }

  async pendingReencrypt(project: string, limit = 50): Promise<{ data: PendingReencryptVersion[]; meta: { remaining: number } }> {
    return this.client.orgRequest("POST", `${pathSegments({ project })}/secrets/re-encrypt-history/pending`, { limit });
  }

  /** Pass keyProofV2 (see encryption.deriveKeyProof); a v2 proof passed as keyProof is sent as keyProofV2, any other keyProof is deprecated. */
  async submitReencrypted(project: string, versions: ReencryptedVersion[], keyProof?: string, keyProofV2?: string): Promise<{ data: { updated: number; remaining: number } }> {
    if (keyProofV2 === undefined && keyProof?.startsWith(KEY_PROOF_PREFIX)) [keyProof, keyProofV2] = [undefined, keyProof];
    return this.client.orgRequest("POST", `${pathSegments({ project })}/secrets/re-encrypt-history`, {
      versions,
      ...(keyProof ? { key_proof: keyProof } : {}),
      key_proof_v2: keyProofV2,
    });
  }
}
