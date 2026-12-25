import axios, { AxiosInstance, AxiosResponse } from "axios";
import { ApiError, errorFromResponse, pathSegments, requireOrganization } from "./errors";
import { retryAfterMs } from "./retryAfter";
import { VERSION } from "./version";
import { Secrets } from "./resources/secrets";
import { SecretVersions } from "./resources/secretVersions";
import { EncryptionKeys } from "./resources/encryptionKeys";
import { Projects } from "./resources/projects";
import { Targets } from "./resources/targets";
import { Environments } from "./resources/environments";
import { Organizations } from "./resources/organizations";
import { ApiKeys } from "./resources/apiKeys";
import { Users } from "./resources/user";

export interface ClientOptions {
  apiKey: string;
  /** Organization ULID; required by every call scoped to an organization. */
  organization?: string;
  baseUrl?: string;
  /** Request timeout in milliseconds (default 30000). */
  timeout?: number;
  /**
   * Retries after a 429 (any method), or after a 500/502/503/504 or network
   * error on GET, HEAD, OPTIONS, PUT or DELETE (default 3).
   */
  maxRetries?: number;
  /** Sent as User-Agent outside browsers (default `dotenv-js-sdk/<version>`). */
  userAgent?: string;
}

const isBrowser = typeof (globalThis as { document?: unknown }).document !== "undefined";

const RETRYABLE_STATUSES = new Set([500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);
const MAX_RETRY_WAIT_MS = 30_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelay(attempt: number, retryAfter?: string): number {
  const base = 1000 * 2 ** attempt;
  const backoff = Math.min(base + Math.random() * (base / 4), MAX_RETRY_WAIT_MS);
  const ms = retryAfterMs(retryAfter);
  return ms === undefined ? backoff : Math.min(ms, MAX_RETRY_WAIT_MS);
}

/**
 * DotEnv API client. Speaks the same contract as the Go SDK and CLI.
 */
export class Client {
  readonly organization: string;
  readonly http: AxiosInstance;
  readonly #apiKey: string;
  private readonly maxRetries: number;

  readonly secrets: Secrets;
  readonly secretVersions: SecretVersions;
  readonly encryptionKeys: EncryptionKeys;
  readonly projects: Projects;
  readonly targets: Targets;
  readonly environments: Environments;
  readonly organizations: Organizations;
  readonly apiKeys: ApiKeys;
  readonly user: Users;

  constructor(options: ClientOptions) {
    this.organization = options.organization ?? "";
    this.#apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 3;
    this.http = axios.create({
      baseURL: (options.baseUrl ?? "https://api.dotenv.cloud").replace(/\/$/, ""),
      headers: {
        Accept: "application/json",
        "X-API-Version": "1",
        ...(isBrowser ? {} : { "User-Agent": options.userAgent ?? `dotenv-js-sdk/${VERSION}` }),
      },
      timeout: options.timeout ?? 30_000,
      validateStatus: () => true,
    });
    this.http.interceptors.request.use((config) => {
      config.headers.set("Authorization", `Bearer ${this.#apiKey}`);
      return config;
    });

    this.secrets = new Secrets(this);
    this.secretVersions = new SecretVersions(this);
    this.encryptionKeys = new EncryptionKeys(this);
    this.projects = new Projects(this);
    this.targets = new Targets(this);
    this.environments = new Environments(this);
    this.organizations = new Organizations(this);
    this.apiKeys = new ApiKeys(this);
    this.user = new Users(this);
  }

  /** Sends a request under /api/v1/{organization}. */
  async orgRequest<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    requireOrganization(this.organization);
    return this.request<T>(method, `/api/v1${pathSegments({ organization: this.organization })}${path}`, body);
  }

  async request<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
    const safe = IDEMPOTENT_METHODS.has(method.toUpperCase());

    for (let attempt = 0; ; attempt++) {
      const canRetry = attempt < this.maxRetries;
      let response: AxiosResponse;
      try {
        response = await this.http.request({ method, url, data: body });
      } catch (cause) {
        if (safe && canRetry) {
          await sleep(retryDelay(attempt));
          continue;
        }
        // validateStatus accepts every HTTP status, so only transport errors throw.
        const message = cause instanceof Error ? cause.message : "network request failed";
        throw new ApiError("request_failed", message, 0);
      }

      if (canRetry && (response.status === 429 || (safe && RETRYABLE_STATUSES.has(response.status)))) {
        await sleep(retryDelay(attempt, response.headers?.["retry-after"]));
        continue;
      }

      return this.result<T>(response);
    }
  }

  private result<T>(response: AxiosResponse): T {
    if (response.status >= 400) {
      throw errorFromResponse(response.status, response.data, response.headers);
    }

    if (response.status === 204 || response.data === "") {
      return undefined as T;
    }

    if (typeof response.data !== "object" || response.data === null) {
      throw new ApiError("invalid_response", "API returned a response that is not JSON", response.status);
    }

    return response.data as T;
  }
}
