import type { Client } from "../client";

export interface ReencryptedVersion {
  id: number;
  content: string;
}

/** Encryption key descriptor, history and re-encryption. */
export class EncryptionKeys {
  constructor(private readonly client: Client) {}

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
