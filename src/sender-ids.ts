import type { Robase, RequestOptions } from './client.ts';
import type { SenderID } from './types.ts';

/** The `/v1/sender-ids` endpoint. Access via `robase.senderIds`. */
export class SenderIDsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Lists the approved sender IDs. Pass one as `sender_id` to `sms.send` or
   * `otp.send`.
   *
   * ```ts
   * const { data } = await robase.senderIds.list();
   * ```
   */
  async list(options?: RequestOptions): Promise<{ data: SenderID[] }> {
    return this.#client.request<{ data: SenderID[] }>(
      'GET',
      '/v1/sender-ids',
      undefined,
      options,
    );
  }
}
