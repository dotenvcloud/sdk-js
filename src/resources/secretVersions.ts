import type { Client } from "../client";

export interface VersionListOptions {
  target?: string;
  environment?: string;
  page?: number;
  perPage?: number;
}

/** Secret backup/version history. */
export class SecretVersions {
  constructor(private readonly client: Client) {}

  list(project: string, opts: VersionListOptions = {}): Promise<{ data: unknown[]; meta: unknown }> {
    return this.client.request("POST", `/api/v1/${this.client.organization}/secrets/versions`, {
      project,
      target: opts.target,
      environment: opts.environment,
      page: opts.page,
      per_page: opts.perPage,
    });
  }

  get(versionId: number | string): Promise<{ data: unknown }> {
    return this.client.request("GET", `/api/v1/${this.client.organization}/secrets/versions/${versionId}`);
  }

  /** For client-managed old-key versions, pass content + keyProof. */
  restore(versionId: number | string, content?: string, keyProof?: string): Promise<{ data: unknown }> {
    const body = content != null ? { content, key_proof: keyProof } : undefined;
    return this.client.request("POST", `/api/v1/${this.client.organization}/secrets/versions/${versionId}/restore`, body);
  }

  delete(versionId: number | string): Promise<unknown> {
    return this.client.request("DELETE", `/api/v1/${this.client.organization}/secrets/versions/${versionId}`);
  }

  async purgeHistory(project: string, opts: { target?: string; environment?: string; scope?: "level" | "project" } = {}): Promise<number> {
    const result = await this.client.request<{ data: { purged_count: number } }>(
      "POST",
      `/api/v1/${this.client.organization}/secrets/versions/purge`,
      { project, target: opts.target, environment: opts.environment, scope: opts.scope ?? "level", confirmed: true },
    );
    return result?.data?.purged_count ?? 0;
  }
}
