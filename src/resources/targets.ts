import type { Client } from "../client";
import { requireSegments } from "../errors";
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
    requireSegments({ project });
    const result = await this.client.orgRequest<ResourceDocument>("GET", withListOptions(`/${project}/targets`, opts));
    return fromResourceList<Target>(result?.data);
  }

  async get(project: string, target: string): Promise<Target> {
    requireSegments({ project, target });
    const result = await this.client.orgRequest<ResourceDocument>("GET", `/${project}/${target}`);
    return fromResource<Target>(result?.data);
  }

  async create(project: string, input: TargetCreateInput): Promise<Target> {
    requireSegments({ project });
    const result = await this.client.orgRequest<ResourceDocument>("POST", `/${project}/targets`, {
      name: input.name,
      description: input.description,
    });
    return fromResource<Target>(result?.data);
  }

  async update(project: string, target: string, input: TargetUpdateInput): Promise<Target> {
    requireSegments({ project, target });
    const result = await this.client.orgRequest<ResourceDocument>("PATCH", `/${project}/${target}`, {
      name: input.name,
      description: input.description,
      slug: input.slug,
    });
    return fromResource<Target>(result?.data);
  }

  async delete(project: string, target: string): Promise<void> {
    requireSegments({ project, target });
    await this.client.orgRequest("DELETE", `/${project}/${target}`);
  }
}
