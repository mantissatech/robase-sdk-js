import type { Robase, RequestOptions } from './client.ts';
import { ValidationError } from './errors.ts';
import type {
  APIRequest,
  EventDelivery,
  EventStatus,
  ListParams,
  Page,
} from './types.ts';

/** Parameters of `requests.list`. */
export interface ListRequestsParams extends ListParams {
  /** `2xx`, `3xx`, `4xx`, `5xx`, `error` (4xx and 5xx) or one status code. */
  status?: string | number;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** Only requests whose path starts with this value. */
  path?: string;
}

/** Parameters of `events.list`. */
export interface ListEventsParams extends ListParams {
  status?: EventStatus;
  /** An event type, for example `sms.delivered`. */
  type?: string;
}

function needID(id: string): void {
  if (!id) {
    throw new ValidationError({ type: 'validation_error', message: 'id is required' });
  }
}

/**
 * The `/v1/requests` endpoints: the API requests of the workspace.
 * Access via `robase.requests`.
 */
export class RequestsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Lists API requests, newest first. A request that passed stays for 7
   * days. A refused request stays for 30 days. The list has no bodies.
   */
  async list(
    params: ListRequestsParams = {},
    options?: RequestOptions,
  ): Promise<Page<APIRequest>> {
    return this.#client.request<Page<APIRequest>>(
      'GET',
      '/v1/requests' + this.#client.query(params),
      undefined,
      options,
    );
  }

  /**
   * Returns one request with its headers and bodies.
   * `id` is the `Robase-Request-Id` response header.
   */
  async get(id: string, options?: RequestOptions): Promise<APIRequest> {
    needID(id);
    return this.#client.request<APIRequest>(
      'GET',
      `/v1/requests/${encodeURIComponent(id)}`,
      undefined,
      options,
    );
  }
}

/**
 * The `/v1/events` endpoints: the webhook events Robase sent.
 * Access via `robase.events`.
 */
export class EventsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /** Lists webhook events, newest first. */
  async list(
    params: ListEventsParams = {},
    options?: RequestOptions,
  ): Promise<Page<EventDelivery>> {
    return this.#client.request<Page<EventDelivery>>(
      'GET',
      '/v1/events' + this.#client.query(params),
      undefined,
      options,
    );
  }

  /**
   * Returns one event with the signed body and each attempt.
   * `id` is the `X-Robase-Delivery-Id` header of the webhook.
   */
  async get(id: string, options?: RequestOptions): Promise<EventDelivery> {
    needID(id);
    return this.#client.request<EventDelivery>(
      'GET',
      `/v1/events/${encodeURIComponent(id)}`,
      undefined,
      options,
    );
  }

  /**
   * Sends the stored payload again, to the endpoint URL saved now.
   * The webhook has the same delivery ID and `X-Robase-Replay: true`.
   * Needs a full API key.
   */
  async replay(
    id: string,
    options?: RequestOptions,
  ): Promise<{ id: string; type: string; status: 'pending' }> {
    needID(id);
    return this.#client.request(
      'POST',
      `/v1/events/${encodeURIComponent(id)}/replay`,
      undefined,
      options,
    );
  }
}
