import type { Client } from "../client";
import { requireSegments } from "../errors";
import { fromResource, fromResourceList, withListOptions } from "./jsonApi";
import type { ListOptions, ResourceDocument } from "./jsonApi";

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  secretFormat: string;
  encryptionType: string | null;
  versioningEnabled: boolean;
  rotationHistoryPolicy: string;
  apiAccessCount: number;
  targetCount: number;
  secretCount: number;
  environmentCount: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * A new project. Leave storageMode unset for a server-managed project with a
 * server-generated key. A client-managed project needs keyCheck, keyCheckSalt
 * and keyCheckIterations, the proof of the client's key.
 */
export interface ProjectCreateInput {
  name: string;
  description?: string;
  secretFormat?: "env" | "json" | "yaml" | "text";
  storageMode?: "server" | "client";
  encryptionKey?: string;
  keyHint?: string;
  keyCheck?: string;
  keyCheckSalt?: string;
  keyCheckIterations?: number;
}

export interface ProjectUpdateInput {
  name?: string;
  description?: string;
  slug?: string;
}

/** Projects of the client's organization. */
export class Projects {
  constructor(private readonly client: Client) {}

  async list(opts: ListOptions = {}): Promise<Project[]> {
    const result = await this.client.orgRequest<ResourceDocument>("GET", withListOptions("/projects", opts));
    return fromResourceList<Project>(result?.data);
  }

  async get(project: string): Promise<Project> {
    requireSegments({ project });
    const result = await this.client.orgRequest<ResourceDocument>("GET", `/${project}`);
    return fromResource<Project>(result?.data);
  }

  async create(input: ProjectCreateInput): Promise<Project> {
    const result = await this.client.orgRequest<ResourceDocument>("POST", "/projects", {
      name: input.name,
      description: input.description,
      secret_format: input.secretFormat,
      storage_mode: input.storageMode,
      encryption_key: input.encryptionKey,
      key_hint: input.keyHint,
      key_check: input.keyCheck,
      key_check_salt: input.keyCheckSalt,
      key_check_iterations: input.keyCheckIterations,
    });
    return fromResource<Project>(result?.data);
  }

  async update(project: string, input: ProjectUpdateInput): Promise<Project> {
    requireSegments({ project });
    const result = await this.client.orgRequest<ResourceDocument>("PATCH", `/${project}`, {
      name: input.name,
      description: input.description,
      slug: input.slug,
    });
    return fromResource<Project>(result?.data);
  }

  async delete(project: string): Promise<void> {
    requireSegments({ project });
    await this.client.orgRequest("DELETE", `/${project}`);
  }
}
