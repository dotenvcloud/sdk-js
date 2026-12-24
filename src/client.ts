import axios, { AxiosInstance } from "axios";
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
}

/**
 * DotEnv API client. Speaks the same contract as the Go SDK and CLI.
 */
export class Client {
  readonly organization: string;
  readonly http: AxiosInstance;

  readonly secrets: Secrets;
  readonly secretVersions: SecretVersions;
  readonly encryptionKeys: EncryptionKeys;

  constructor(options: ClientOptions) {
    this.organization = options.organization;
    this.http = axios.create({
      baseURL: (options.baseUrl ?? "https://api.dotenv.cloud").replace(/\/$/, ""),
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        Accept: "application/json",
        "X-API-Version": "1",
      },
      timeout: options.timeout ?? 30_000,
      validateStatus: () => true,
    });

    this.secrets = new Secrets(this);
    this.secretVersions = new SecretVersions(this);
    this.encryptionKeys = new EncryptionKeys(this);
  }

  async request<T = unknown>(method: string, url: string, body?: unknown): Promise<T> {
    let response;
    try {
      response = await this.http.request({ method, url, data: body });
    } catch (cause) {
      // validateStatus never rejects on HTTP errors, so anything thrown here is
      // a network-level failure (DNS, timeout, refused). Wrap it so callers can
      // uniformly `catch (e instanceof ApiError)`.
      const message = cause instanceof Error ? cause.message : "network request failed";
      throw new ApiError("request_failed", message, 0);
    }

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
