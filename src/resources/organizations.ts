import { requireOrganization } from "../errors";
import type { Client } from "../client";
import { fromResource, fromResourceList, withListOptions } from "./jsonApi";
import type { ListOptions, ResourceDocument } from "./jsonApi";

const PATH = "/api/v1/organizations";

/** An organization; `id` is its ULID. */
export interface Organization {
  id: string;
  name: string;
  slug: string;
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

  async list(opts: ListOptions = {}): Promise<Organization[]> {
    const result = await this.client.request<ResourceDocument>("GET", withListOptions(PATH, opts));
    return fromResourceList<Organization>(result?.data);
  }

  async get(id: string): Promise<Organization> {
    requireOrganization(id);
    const result = await this.client.request<ResourceDocument>("GET", `${PATH}/${id}`);
    return fromResource<Organization>(result?.data);
  }

  async create(input: OrganizationInput): Promise<Organization> {
    const result = await this.client.request<ResourceDocument>("POST", PATH, { name: input.name });
    return fromResource<Organization>(result?.data);
  }

  async update(id: string, input: OrganizationInput): Promise<Organization> {
    requireOrganization(id);
    const result = await this.client.request<ResourceDocument>("PATCH", `${PATH}/${id}`, { name: input.name });
    return fromResource<Organization>(result?.data);
  }

  async delete(id: string): Promise<void> {
    requireOrganization(id);
    await this.client.request("DELETE", `${PATH}/${id}`);
  }
}
