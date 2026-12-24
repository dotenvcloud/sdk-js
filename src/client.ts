import axios, { AxiosInstance, AxiosResponse } from "axios";
import { ApiError } from "./errors";
import { Secrets } from "./resources/secrets";
import { SecretVersions } from "./resources/secretVersions";
import { EncryptionKeys } from "./resources/encryptionKeys";

export interface ClientOptions {
  apiKey: string;
  organization: string;
  baseUrl?: string;
  /** Request timeout in milliseconds (default 30000). */
  timeout?: number;
  /**
   * Retries after a 429 (any method), or after a 500/502/503/504 or network
   * error on GET, HEAD, OPTIONS, PUT or DELETE (default 3).
   */
  maxRetries?: number;
}

const RETRYABLE_STATUSES = new Set([500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "OPTIONS", "PUT", "DELETE"]);
const MAX_RETRY_WAIT_MS = 30_000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function retryDelay(attempt: number, retryAfter?: string): number {
  const base = 1000 * 2 ** attempt;
  const backoff = Math.min(base + Math.random() * (base / 4), MAX_RETRY_WAIT_MS);
  if (!retryAfter) {
    return backoff;
  }
  const seconds = Number(retryAfter);
  const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
  return Number.isNaN(ms) ? backoff : Math.min(Math.max(ms, 0), MAX_RETRY_WAIT_MS);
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

  constructor(options: ClientOptions) {
    this.organization = options.organization;
    this.#apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 3;
    this.http = axios.create({
      baseURL: (options.baseUrl ?? "https://api.dotenv.cloud").replace(/\/$/, ""),
      headers: {
        Accept: "application/json",
        "X-API-Version": "1",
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
    const data = response.data as { error?: string; message?: string; details?: Record<string, unknown> } & T;

    if (response.status >= 400) {
      throw new ApiError(
        data?.error ?? "api_error",
        data?.message ?? "API request failed",
        response.status,
        data?.details ?? {},
      );
    }

    if (response.status === 204 || response.data === "") {
      return undefined as T;
    }

    if (typeof response.data !== "object" || response.data === null) {
      throw new ApiError("invalid_response", "API returned a response that is not JSON", response.status);
    }

    return data as T;
  }
}
