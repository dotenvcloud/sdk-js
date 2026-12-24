import type { Client } from "../client";

export interface StoreOptions {
  target?: string;
  environment?: string;
  keyProof?: string;
  keyProofV2?: string;
  noBackup?: boolean;
}

export interface SecretLevel {
  encrypted: boolean;
  content: string;
  source: string;
}

/** Each level's stored content, as returned by GET .../secrets. */
export interface SecretsHierarchy {
  data: {
    type: string;
    attributes: {
      encrypted: boolean;
      format: string;
      levels: Record<string, SecretLevel>;
    };
  };
  meta: Record<string, unknown>;
}

/** Per-level encrypted secrets blob. */
export class Secrets {
  constructor(private readonly client: Client) {}

  /** environment is used only together with target. */
  get(project: string, opts: { target?: string; environment?: string } = {}): Promise<SecretsHierarchy> {
    let path = `/api/v1/${this.client.organization}/${project}`;
    if (opts.target) {
      path += `/${opts.target}`;
      if (opts.environment) {
        path += `/${opts.environment}`;
      }
    }
    return this.client.request("GET", `${path}/secrets`);
  }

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
