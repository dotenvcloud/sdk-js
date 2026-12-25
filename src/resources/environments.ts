import type { Client } from "../client";
import { pathSegments } from "../errors";
import { fromResource, fromResourceList, withListOptions } from "./jsonApi";
import type { ListOptions, ResourceDocument } from "./jsonApi";

export interface Environment {
  id: string;
  name: string;
  slug: string;
  status: string;
  description: string | null;
  isProduction: boolean;
  apiAccessCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface EnvironmentCreateInput {
  name: string;
  status?: string;
  description?: string;
}

export interface EnvironmentUpdateInput {
  name?: string;
  status?: string;
  description?: string;
  slug?: string;
}

/** Environments of a project's target. */
export class Environments {
  constructor(private readonly client: Client) {}

  async list(project: string, target: string, opts: ListOptions = {}): Promise<Environment[]> {
    const result = await this.client.orgRequest<ResourceDocument>("GET", withListOptions(`${pathSegments({ project, target })}/environments`, opts));
    return fromResourceList<Environment>(result?.data);
  }

  async get(project: string, target: string, environment: string): Promise<Environment> {
    const result = await this.client.orgRequest<ResourceDocument>("GET", pathSegments({ project, target, environment }));
    return fromResource<Environment>(result?.data);
  }

  async create(project: string, target: string, input: EnvironmentCreateInput): Promise<Environment> {
    const result = await this.client.orgRequest<ResourceDocument>("POST", `${pathSegments({ project, target })}/environments`, {
      name: input.name,
      status: input.status,
      description: input.description,
    });
    return fromResource<Environment>(result?.data);
  }

  async update(project: string, target: string, environment: string, input: EnvironmentUpdateInput): Promise<Environment> {
    const result = await this.client.orgRequest<ResourceDocument>("PATCH", pathSegments({ project, target, environment }), {
      name: input.name,
      status: input.status,
      description: input.description,
      slug: input.slug,
    });
    return fromResource<Environment>(result?.data);
  }

  async delete(project: string, target: string, environment: string): Promise<void> {
    await this.client.orgRequest("DELETE", pathSegments({ project, target, environment }));
  }
}
