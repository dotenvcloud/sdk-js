import type { Client } from "../client";
import { ApiError } from "../errors";

export interface ReencryptedVersion {
  id: number;
  content: string;
}

const asString = (value: unknown) => (typeof value === "string" ? value : undefined);
const asNumber = (value: unknown) => (typeof value === "number" ? value : undefined);

/**
 * A project's active key descriptor. Server-managed projects carry the key;
 * client-managed ones carry only the proof parameters.
 */
export interface EncryptionKeyDescriptor {
  id?: string;
  managed?: "server" | "client";
  key?: string;
  version?: number;
  keyCheckSalt?: string;
  keyCheckIterations?: number;
  createdAt?: string;
}

/** Encryption key descriptor, history and re-encryption. */
export class EncryptionKeys {
  constructor(private readonly client: Client) {}

  async get(project: string): Promise<EncryptionKeyDescriptor> {
    const result = await this.client.request<{ data?: { id?: string; attributes?: { content?: string } } }>(
      "GET",
      `/api/v1/${this.client.organization}/${project}/encryption-key`,
    );

    let key: Record<string, unknown>;
    try {
      key = (JSON.parse(result?.data?.attributes?.content ?? "") as { key?: Record<string, unknown> }).key ?? {};
    } catch {
      throw new ApiError("invalid_response", "encryption key descriptor is not JSON", 200);
    }

    return {
      id: asString(result?.data?.id),
      managed: key.managed === "server" || key.managed === "client" ? key.managed : undefined,
      key: asString(key.key),
      version: asNumber(key.version),
      keyCheckSalt: asString(key.key_check_salt),
      keyCheckIterations: asNumber(key.key_check_iterations),
      createdAt: asString(key.created_at),
    };
  }

  async history(project: string): Promise<unknown[]> {
    const result = await this.client.request<{ data: unknown[] }>(
      "GET",
      `/api/v1/${this.client.organization}/${project}/encryption-key/history`,
    );
    return result?.data ?? [];
  }

  rotate(project: string, historyPolicy?: "keep" | "re_encrypt"): Promise<{ data: unknown }> {
    const body = historyPolicy ? { history_policy: historyPolicy } : undefined;
    return this.client.request("POST", `/api/v1/${this.client.organization}/${project}/encryption-key/rotate`, body);
  }

  pendingReencrypt(project: string, limit = 50): Promise<{ data: unknown[]; meta: { remaining: number } }> {
    return this.client.request("POST", `/api/v1/${this.client.organization}/${project}/secrets/re-encrypt-history/pending`, { limit });
  }

  submitReencrypted(project: string, versions: ReencryptedVersion[], keyProof: string, keyProofV2?: string): Promise<{ data: { updated: number; remaining: number } }> {
    return this.client.request("POST", `/api/v1/${this.client.organization}/${project}/secrets/re-encrypt-history`, {
      versions,
      key_proof: keyProof,
      key_proof_v2: keyProofV2,
    });
  }
}
