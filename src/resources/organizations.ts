import { pathSegments } from "../errors";
import type { Client } from "../client";
import { fromResource, fromResourceList } from "./jsonApi";
import type { ResourceDocument } from "./jsonApi";

const PATH = "/api/v1/organizations";

/** An organization; `id` is its ULID. */
export interface Organization {
  id: string;
  name: string;
  /** @deprecated The API no longer sends an organization slug, so this is always undefined. Use `id`. */
  slug?: string;
  planName: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationInput {
  name: string;
}

/** Organizations the credentials can reach. These calls do not use the client's organization. */
export class Organizations {
  constructor(private readonly client: Client) {}

  async list(): Promise<Organization[]> {
    const result = await this.client.request<ResourceDocument>("GET", PATH);
    return fromResourceList<Organization>(result?.data);
  }

  async get(id: string): Promise<Organization> {
    const result = await this.client.request<ResourceDocument>("GET", `${PATH}${pathSegments({ id })}`);
    return fromResource<Organization>(result?.data);
  }

  async create(input: OrganizationInput): Promise<Organization> {
    const result = await this.client.request<ResourceDocument>("POST", PATH, { name: input.name });
    return fromResource<Organization>(result?.data);
  }

  async update(id: string, input: OrganizationInput): Promise<Organization> {
    const result = await this.client.request<ResourceDocument>("PATCH", `${PATH}${pathSegments({ id })}`, { name: input.name });
    return fromResource<Organization>(result?.data);
  }

  async delete(id: string): Promise<void> {
    await this.client.request("DELETE", `${PATH}${pathSegments({ id })}`);
  }
}
