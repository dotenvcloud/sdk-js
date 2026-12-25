import type { Client } from "../client";
import { pathSegments } from "../errors";
import { fromResource, fromResourceList, withListOptions } from "./jsonApi";
import type { ListOptions, ResourceDocument } from "./jsonApi";

export interface Target {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  apiAccessCount: number;
  environmentCount: number;
  secretCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TargetCreateInput {
  name: string;
  description?: string;
}

export interface TargetUpdateInput {
  name?: string;
  description?: string;
  slug?: string;
}

/** Deployment targets of a project. */
export class Targets {
  constructor(private readonly client: Client) {}

  async list(project: string, opts: ListOptions = {}): Promise<Target[]> {
    const result = await this.client.orgRequest<ResourceDocument>("GET", withListOptions(`${pathSegments({ project })}/targets`, opts));
    return fromResourceList<Target>(result?.data);
  }

  async get(project: string, target: string): Promise<Target> {
    const result = await this.client.orgRequest<ResourceDocument>("GET", pathSegments({ project, target }));
    return fromResource<Target>(result?.data);
  }

  async create(project: string, input: TargetCreateInput): Promise<Target> {
    const result = await this.client.orgRequest<ResourceDocument>("POST", `${pathSegments({ project })}/targets`, {
      name: input.name,
      description: input.description,
    });
    return fromResource<Target>(result?.data);
  }

  async update(project: string, target: string, input: TargetUpdateInput): Promise<Target> {
    const result = await this.client.orgRequest<ResourceDocument>("PATCH", pathSegments({ project, target }), {
      name: input.name,
      description: input.description,
      slug: input.slug,
    });
    return fromResource<Target>(result?.data);
  }

  async delete(project: string, target: string): Promise<void> {
    await this.client.orgRequest("DELETE", pathSegments({ project, target }));
  }
}
