import { pathSegments, requireOrganization } from "../errors";
import type { Client } from "../client";
import { camelize } from "./jsonApi";

export interface ApiKey {
  id: string;
  name: string;
  abilities: string[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  createdBy?: { id: string; name: string };
}

export interface PaginationMeta {
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
}

export interface ApiKeyListOptions {
  page?: number;
  perPage?: number;
}

export type ApiKeyExpiration = "never" | "30days" | "60days" | "90days" | "1year" | "custom";

/** `expiresAt` alone means a custom expiry; with neither set the key never expires. */
export interface ApiKeyCreateInput {
  name: string;
  abilities: string[];
  expiration?: ApiKeyExpiration;
  expiresAt?: string;
}

export interface ApiKeyUpdateInput {
  name: string;
}

/** The full token is returned only here, once. */
export interface CreatedApiKey {
  token: string;
  name: string;
  abilities: string[];
  expiresAt: string | null;
}

/** The new full token is returned only here, once. */
export interface RotatedApiKey {
  token: string;
  key: ApiKey;
}

/** API keys of an organization, named by its ULID. */
export class ApiKeys {
  constructor(private readonly client: Client) {}

  async list(organization: string, opts: ApiKeyListOptions = {}): Promise<{ data: ApiKey[]; meta: PaginationMeta }> {
    const query = new URLSearchParams();
    if (opts.page) {
      query.set("page", String(opts.page));
    }
    if (opts.perPage) {
      query.set("per_page", String(opts.perPage));
    }
    const qs = query.toString();
    const result = await this.client.request<{ data?: unknown[]; meta?: unknown }>("GET", qs ? `${this.path(organization)}?${qs}` : this.path(organization));
    return { data: (result?.data ?? []).map((key) => camelize<ApiKey>(key)), meta: camelize<PaginationMeta>(result?.meta) };
  }

  async create(organization: string, input: ApiKeyCreateInput): Promise<CreatedApiKey> {
    const result = await this.client.request<{ token?: unknown }>("POST", this.path(organization), {
      name: input.name,
      abilities: input.abilities,
      expiration: input.expiration ?? (input.expiresAt ? "custom" : undefined),
      expires_at: input.expiresAt,
    });
    return camelize<CreatedApiKey>(result?.token);
  }

  async update(organization: string, keyId: string, input: ApiKeyUpdateInput): Promise<ApiKey> {
    const result = await this.client.request<{ data?: unknown }>("PUT", this.path(organization, keyId), { name: input.name });
    return camelize<ApiKey>(result?.data);
  }

  async rotate(organization: string, keyId: string): Promise<RotatedApiKey> {
    const result = await this.client.request<{ data?: { token?: string; api_key?: unknown } }>("POST", `${this.path(organization, keyId)}/rotate`);
    return { token: result?.data?.token ?? "", key: camelize<ApiKey>(result?.data?.api_key) };
  }

  async delete(organization: string, keyId: string): Promise<void> {
    await this.client.request("DELETE", this.path(organization, keyId));
  }

  private path(organization: string, keyId?: string): string {
    requireOrganization(organization);
    const path = `/api/v1/organizations${pathSegments({ organization })}/api-keys`;
    return keyId === undefined ? path : `${path}${pathSegments({ keyId })}`;
  }
}
