/** Query options for list endpoints, sent as page, per_page, sort and filter[key]. */
export interface ListOptions {
  page?: number;
  perPage?: number;
  sort?: string;
  filter?: Record<string, string>;
}

export interface ResourceDocument {
  data?: unknown;
}

export function withListOptions(path: string, opts: ListOptions = {}): string {
  const query = new URLSearchParams();
  if (opts.page) {
    query.set("page", String(opts.page));
  }
  if (opts.perPage) {
    query.set("per_page", String(opts.perPage));
  }
  if (opts.sort) {
    query.set("sort", opts.sort);
  }
  for (const [key, value] of Object.entries(opts.filter ?? {})) {
    query.set(`filter[${key}]`, value);
  }
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
}

const camel = (key: string) => key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Copies an object with its top-level keys in camelCase. */
export function camelize<T>(value: unknown): T {
  const entries = Object.entries((value ?? {}) as Record<string, unknown>);
  return Object.fromEntries(entries.map(([key, field]) => [camel(key), field])) as T;
}

/** Flattens a JSON:API resource object into its attributes plus a string id. */
export function fromResource<T>(resource: unknown): T {
  const { id, attributes = {} } = (resource ?? {}) as { id?: unknown; attributes?: Record<string, unknown> };
  return camelize<T>({ ...attributes, id: String(id ?? attributes.id ?? "") });
}

export function fromResourceList<T>(data: unknown): T[] {
  return Array.isArray(data) ? data.map((resource) => fromResource<T>(resource)) : [];
}
