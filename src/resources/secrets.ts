import type { Client } from "../client";
import { invalidArgument, pathSegments } from "../errors";

export interface StoreOptions {
  target?: string;
  environment?: string;
  /** @deprecated Pass keyProofV2. */
  keyProof?: string;
  /** The v2 key proof (see encryption.deriveKeyProof), needed for client-managed projects. */
  keyProofV2?: string;
  noBackup?: boolean;
}

export interface SecretLevel {
  /** The level's secret id (for rotateClientKeys); older servers omit it. */
  id?: number;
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
      /** Absent when no level has secrets. */
      levels?: Record<string, SecretLevel>;
    };
  };
  meta: Record<string, unknown>;
}

/**
 * `action` defaults to "read" (each level as stored). "decrypt" has the server
 * decrypt server-managed levels; `merge` then returns them merged into one
 * `content` (true) or both merged and per level ("both"). "key:retrieve"
 * returns the project's key descriptor as `content`.
 */
export interface RetrieveOptions {
  target?: string;
  environment?: string;
  action?: "read" | "decrypt" | "key:retrieve";
  merge?: boolean | "both";
}

/** The response of POST .../secrets/retrieve. */
export interface RetrievedSecrets {
  data: {
    type: string;
    attributes: {
      encrypted: boolean;
      format: string;
      content?: string;
      levels?: Record<string, SecretLevel>;
    };
  };
  meta: Record<string, unknown>;
}

/** The response of POST .../secrets/store: the level written and its slug as `source`. */
export interface StoredSecrets {
  data: {
    type: string;
    level: "project" | "target" | "environment";
    source: string;
    bytes: number;
  };
  message: string;
}

/** Per-level encrypted secrets blob. */
export class Secrets {
  constructor(private readonly client: Client) {}

  /** environment requires target. */
  async get(project: string, opts: { target?: string; environment?: string } = {}): Promise<SecretsHierarchy> {
    if (opts.environment && !opts.target) {
      throw invalidArgument("target", "target is required with environment");
    }
    const segments: Record<string, string> = { project };
    if (opts.target) {
      segments.target = opts.target;
    }
    if (opts.environment) {
      segments.environment = opts.environment;
    }
    return this.client.orgRequest("GET", `${pathSegments(segments)}/secrets`);
  }

  retrieve(project: string, opts: RetrieveOptions = {}): Promise<RetrievedSecrets> {
    return this.client.orgRequest("POST", "/secrets/retrieve", {
      project,
      target: opts.target,
      environment: opts.environment,
      action: opts.action ?? "read",
      merge: opts.merge === undefined ? undefined : String(opts.merge),
    });
  }

  store(project: string, content: string, opts: StoreOptions = {}): Promise<StoredSecrets> {
    return this.client.orgRequest("POST", "/secrets/store", {
      project,
      target: opts.target,
      environment: opts.environment,
      content,
      ...(opts.keyProof ? { key_proof: opts.keyProof } : {}),
      key_proof_v2: opts.keyProofV2,
      no_backup: opts.noBackup || undefined,
    });
  }

  async delete(project: string, opts: { target?: string; environment?: string; noBackup?: boolean } = {}): Promise<void> {
    await this.client.orgRequest("POST", "/secrets/delete", {
      project,
      target: opts.target,
      environment: opts.environment,
      no_backup: opts.noBackup || undefined,
      confirmed: opts.noBackup || undefined,
    });
  }
}
