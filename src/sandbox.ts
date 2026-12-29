import type { Robase, RequestOptions } from './client.ts';
import type { ListParams, Page, SandboxMessage } from './types.ts';

/** Parameters of `sandbox.inbox`. */
export interface SandboxInboxParams extends ListParams {
  /** Only messages to this E.164 number. */
  phone_number?: string;
}

/**
 * The `/v1/sandbox` endpoints. Access via `robase.sandbox`.
 * They need a test key (`robe_test_`). A live key gets `sandbox_only`.
 */
export class SandboxResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Lists the messages the sandbox accepted, newest first, with the full
   * text. A test reads an OTP message here.
   *
   * ```ts
   * const { data } = await robase.sandbox.inbox({ phone_number: '+2348030000000' });
   * ```
   */
  async inbox(
    params: SandboxInboxParams = {},
    options?: RequestOptions,
  ): Promise<Page<SandboxMessage>> {
    return this.#client.request<Page<SandboxMessage>>(
      'GET',
      '/v1/sandbox/inbox' + this.#client.query(params),
      undefined,
      options,
    );
  }

  /** Puts the test credits back to the start and empties the inbox. */
  async reset(options?: RequestOptions): Promise<{ credits: number }> {
    return this.#client.request<{ credits: number }>(
      'POST',
      '/v1/sandbox/reset',
      undefined,
      options,
    );
  }
}
