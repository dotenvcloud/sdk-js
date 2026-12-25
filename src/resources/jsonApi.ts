export interface ResourceDocument {
  data?: unknown;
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
