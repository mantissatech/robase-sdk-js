import type { Robase, RequestOptions } from './client.ts';
import { ValidationError } from './errors.ts';
import {
  MAX_BATCH_NUMBERS,
  MAX_MESSAGE_LENGTH,
  type Message,
  type SendSMSBatchParams,
  type SendSMSParams,
  type SendSMSResponse,
  type SMSBatch,
  type SMSBatchAccepted,
} from './types.ts';

/** The `/v1/sms` endpoints. Access via `robase.sms`. */
export class SMSResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Queues a transactional SMS. Routing, billing and provider failover are the
   * same as for OTPs.
   *
   * Resolves as soon as the message is queued and charged — `status` is always
   * `pending`. Subscribe to the `sms.delivered` / `sms.failed` webhooks, or poll
   * {@link get}, to learn the outcome.
   *
   * If anti-spam blocks the message this rejects with a `SpamDetectedError`
   * whose `detail` holds the score, category and reason.
   */
  async send(
    params: SendSMSParams,
    options?: RequestOptions,
  ): Promise<SendSMSResponse> {
    if (!params?.phone_number) {
      throw new ValidationError({
        type: 'validation_error',
        message: 'phone_number is required',
      });
    }
    if (!params?.message) {
      throw new ValidationError({
        type: 'validation_error',
        message: 'message is required',
      });
    }
    if (params.message.length > MAX_MESSAGE_LENGTH) {
      throw new ValidationError({
        type: 'validation_error',
        message: `message must be at most ${MAX_MESSAGE_LENGTH} characters`,
      });
    }
    return this.#client.request<SendSMSResponse>(
      'POST',
      '/v1/sms/send',
      params,
      options,
    );
  }

  /**
   * Sends one message to many numbers. Each number becomes one SMS with its
   * own ID, price and webhooks. Read the result with {@link getBatch}, or
   * subscribe to the `sms.batch.completed` webhook.
   */
  async sendBatch(
    params: SendSMSBatchParams,
    options?: RequestOptions,
  ): Promise<SMSBatchAccepted> {
    const count = params?.phone_numbers?.length ?? 0;
    if (count === 0 || count > MAX_BATCH_NUMBERS) {
      throw new ValidationError({
        type: 'validation_error',
        message: `phone_numbers needs 1 to ${MAX_BATCH_NUMBERS} numbers`,
      });
    }
    if (!params.message) {
      throw new ValidationError({
        type: 'validation_error',
        message: 'message is required',
      });
    }
    return this.#client.request<SMSBatchAccepted>(
      'POST',
      '/v1/sms/send',
      params,
      options,
    );
  }

  /** Retrieves the state of a batch and the result of each number. */
  async getBatch(batchId: string, options?: RequestOptions): Promise<SMSBatch> {
    if (!batchId) {
      throw new ValidationError({
        type: 'validation_error',
        message: 'batchId is required',
      });
    }
    return this.#client.request<SMSBatch>(
      'GET',
      `/v1/sms/batches/${encodeURIComponent(batchId)}`,
      undefined,
      options,
    );
  }

  /** Retrieves the current state of a transactional SMS. */
  async get(id: string, options?: RequestOptions): Promise<Message> {
    if (!id) {
      throw new ValidationError({ type: 'validation_error', message: 'id is required' });
    }
    return this.#client.request<Message>(
      'GET',
      `/v1/sms/${encodeURIComponent(id)}`,
      undefined,
      options,
    );
  }
}
