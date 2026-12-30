import type { Client } from "../client";
import { fromResource } from "./jsonApi";

export interface User {
  id: string;
  name: string;
  email: string;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

/** An organization the user belongs to; `id` and `ulid` are both its ULID. */
export interface UserOrganization {
  id: string;
  ulid: string;
  name: string;
  /** @deprecated The API no longer sends an organization slug, so this is always undefined. Use `ulid`. */
  slug?: string;
  role: string;
}

/** The user behind the credentials (for an organization API key, the user who created it). */
export class Users {
  constructor(private readonly client: Client) {}

  async get(): Promise<{ user: User; organizations: UserOrganization[] }> {
    const result = await this.client.request<{ data?: unknown; included?: { type?: string }[] }>("GET", "/api/v1/user");
    return {
      user: fromResource<User>(result?.data),
      organizations: (result?.included ?? [])
        .filter((resource) => resource.type === "organizations")
        .map((resource) => fromResource<UserOrganization>(resource)),
    };
  }
}
