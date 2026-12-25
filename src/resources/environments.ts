import type { Client } from "../client";
import { requireSegments } from "../errors";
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
    requireSegments({ project, target });
    const result = await this.client.orgRequest<ResourceDocument>("GET", withListOptions(`/${project}/${target}/environments`, opts));
    return fromResourceList<Environment>(result?.data);
  }

  async get(project: string, target: string, environment: string): Promise<Environment> {
    requireSegments({ project, target, environment });
    const result = await this.client.orgRequest<ResourceDocument>("GET", `/${project}/${target}/${environment}`);
    return fromResource<Environment>(result?.data);
  }

  async create(project: string, target: string, input: EnvironmentCreateInput): Promise<Environment> {
    requireSegments({ project, target });
    const result = await this.client.orgRequest<ResourceDocument>("POST", `/${project}/${target}/environments`, {
      name: input.name,
      status: input.status,
      description: input.description,
    });
    return fromResource<Environment>(result?.data);
  }

  async update(project: string, target: string, environment: string, input: EnvironmentUpdateInput): Promise<Environment> {
    requireSegments({ project, target, environment });
    const result = await this.client.orgRequest<ResourceDocument>("PATCH", `/${project}/${target}/${environment}`, {
      name: input.name,
      status: input.status,
      description: input.description,
      slug: input.slug,
    });
    return fromResource<Environment>(result?.data);
  }

  async delete(project: string, target: string, environment: string): Promise<void> {
    requireSegments({ project, target, environment });
    await this.client.orgRequest("DELETE", `/${project}/${target}/${environment}`);
  }
}
