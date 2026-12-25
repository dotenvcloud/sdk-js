import { webcrypto } from "node:crypto";
import BaseJSDOMEnvironment from "@jest/environment-jsdom-abstract";
import type { EnvironmentContext, JestEnvironmentConfig } from "@jest/environment";
import * as jsdom from "jsdom";

/** jsdom with the WebCrypto it lacks, and without Node's Buffer. */
export default class BrowserEnvironment extends BaseJSDOMEnvironment {
  constructor(config: JestEnvironmentConfig, context: EnvironmentContext) {
    super(config, context, jsdom);
    Object.defineProperty(this.global, "crypto", { value: webcrypto, configurable: true });
    delete (this.global as { Buffer?: unknown }).Buffer;
  }
}
