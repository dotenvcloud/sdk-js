import type { Client } from "../client";

export interface StoreOptions {
  target?: string;
  environment?: string;
  keyProof?: string;
  keyProofV2?: string;
  noBackup?: boolean;
}

/** Per-level encrypted secrets blob. */
export class Secrets {
  constructor(private readonly client: Client) {}

  store(project: string, content: string, opts: StoreOptions = {}): Promise<{ data: unknown }> {
    return this.client.request("POST", `/api/v1/${this.client.organization}/secrets/store`, {
      project,
      target: opts.target,
      environment: opts.environment,
      content,
      key_proof: opts.keyProof,
      key_proof_v2: opts.keyProofV2,
      no_backup: opts.noBackup || undefined,
    });
  }

  async delete(project: string, opts: { target?: string; environment?: string; noBackup?: boolean } = {}): Promise<void> {
    await this.client.request("POST", `/api/v1/${this.client.organization}/secrets/delete`, {
      project,
      target: opts.target,
      environment: opts.environment,
      no_backup: opts.noBackup || undefined,
      confirmed: opts.noBackup || undefined,
    });
  }
}
