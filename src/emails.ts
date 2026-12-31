import type { Robase, RequestOptions } from './client.ts';

/** A custom tag on an email. */
export interface EmailTag {
  name: string;
  value: string;
}

/** A file on an email. */
export interface EmailAttachment {
  filename: string;
  /** The file bytes as base64. */
  content: string;
  content_type?: string;
  /** Shows an image in the HTML with `cid:`. */
  content_id?: string;
}

/** The fields each send takes. */
export interface EmailFields {
  /** One address or up to 50. */
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  reply_to?: string | string[];
  headers?: Record<string, string>;
  tags?: EmailTag[];
  /** 20 files and 10 MB at most. Not allowed in a batch. */
  attachments?: EmailAttachment[];
  /** An ISO 8601 time, 30 days ahead at most. Not allowed in a batch. */
  scheduled_at?: string;
}

/** A send with its own content. Give `html`, `text` or both. */
export interface ContentEmailParams extends EmailFields {
  /** `Name <address>` or an address on a verified domain. */
  from: string;
  subject: string;
  html?: string;
  text?: string;
  template?: undefined;
}

/** A send with a published template. */
export interface TemplateEmailParams extends EmailFields {
  /** The template, by ID or alias, and a value for each variable. */
  template: { id: string; variables?: Record<string, string | number> };
  /** Wins over the sender of the template. */
  from?: string;
  /** Wins over the subject of the template. */
  subject?: string;
}

/** The body of `emails.send`. */
export type SendEmailParams = ContentEmailParams | TemplateEmailParams;

/** The state of an email. */
export type EmailStatus =
  | 'scheduled'
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'delivery_delayed'
  | 'bounced'
  | 'complained'
  | 'failed'
  | 'suppressed'
  | 'canceled';

/** An email as the API stores it. */
export interface Email {
  object: 'email';
  id: string;
  from: string;
  to: string[];
  cc: string[];
  bcc: string[];
  reply_to: string[];
  subject: string;
  html: string | null;
  text: string | null;
  headers?: Record<string, string>;
  tags: EmailTag[];
  last_event: EmailStatus;
  /** `null` for an email with no wait. */
  scheduled_at?: string | null;
  created_at: string;
}

/** A list from the email API. */
export interface EmailList<T> {
  object: 'list';
  has_more: boolean;
  data: T[];
}

/** Paging for `emails.list`. */
export interface ListEmailsParams {
  /** 1 to 100. The default is 20. */
  limit?: number;
  /** The ID of the last email on the page before. */
  after?: string;
}

/** A DNS record to add for a domain. */
export interface DomainRecord {
  record: string;
  name: string;
  type: string;
  value: string;
  ttl: string;
  priority?: number;
  status: DomainStatus;
}

export type DomainStatus =
  | 'not_started'
  | 'pending'
  | 'verified'
  | 'failed'
  | 'temporary_failure';

/** A sending domain. */
export interface Domain {
  object: 'domain';
  id: string;
  name: string;
  status: DomainStatus;
  region: string;
  created_at: string;
  /** Present on create, get and verify. */
  records?: DomainRecord[];
}

/** The `/v1/emails` endpoints. Access via `robase.emails`. */
export class EmailsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Sends one email.
   *
   * ```ts
   * const { id } = await robase.emails.send({
   *   from: 'Acme <hello@mail.acme.com>',
   *   to: 'ada@example.com',
   *   subject: 'Your receipt',
   *   html: '<p>Thank you.</p>',
   * });
   * ```
   */
  async send(params: SendEmailParams, options?: RequestOptions): Promise<{ id: string }> {
    return this.#client.request<{ id: string }>('POST', '/v1/emails', params, options);
  }

  /** Sends 1 to 100 emails. The IDs come back in the same order. */
  async sendBatch(
    emails: SendEmailParams[],
    options?: RequestOptions,
  ): Promise<{ data: { id: string }[] }> {
    return this.#client.request<{ data: { id: string }[] }>(
      'POST',
      '/v1/emails/batch',
      emails,
      options,
    );
  }

  /** Reads one email and its last event. */
  async get(id: string, options?: RequestOptions): Promise<Email> {
    return this.#client.request<Email>(
      'GET',
      `/v1/emails/${encodeURIComponent(id)}`,
      undefined,
      options,
    );
  }

  /** Moves a scheduled email to a new time. */
  async update(
    id: string,
    params: { scheduled_at: string },
    options?: RequestOptions,
  ): Promise<{ object: 'email'; id: string }> {
    return this.#client.request('PATCH', `/v1/emails/${encodeURIComponent(id)}`, params, options);
  }

  /** Stops a scheduled email. The credits are refunded. */
  async cancel(id: string, options?: RequestOptions): Promise<{ object: 'email'; id: string }> {
    return this.#client.request(
      'POST',
      `/v1/emails/${encodeURIComponent(id)}/cancel`,
      undefined,
      options,
    );
  }

  /** Lists emails, newest first. */
  async list(params: ListEmailsParams = {}, options?: RequestOptions): Promise<EmailList<Email>> {
    const query = new URLSearchParams();
    if (params.limit !== undefined) query.set('limit', String(params.limit));
    if (params.after) query.set('after', params.after);
    const qs = query.toString();
    return this.#client.request<EmailList<Email>>(
      'GET',
      `/v1/emails${qs ? `?${qs}` : ''}`,
      undefined,
      options,
    );
  }
}

/** The `/v1/domains` endpoints. Access via `robase.domains`. */
export class DomainsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /** Adds a domain. The answer has the DNS records to add. */
  async create(params: { name: string }, options?: RequestOptions): Promise<Domain> {
    return this.#client.request<Domain>('POST', '/v1/domains', params, options);
  }

  async list(options?: RequestOptions): Promise<EmailList<Domain>> {
    return this.#client.request<EmailList<Domain>>('GET', '/v1/domains', undefined, options);
  }

  async get(id: string, options?: RequestOptions): Promise<Domain> {
    return this.#client.request<Domain>('GET', this.#path(id), undefined, options);
  }

  /** Checks the DNS records now. */
  async verify(id: string, options?: RequestOptions): Promise<Domain> {
    return this.#client.request<Domain>('POST', `${this.#path(id)}/verify`, undefined, options);
  }

  async remove(
    id: string,
    options?: RequestOptions,
  ): Promise<{ object: 'domain'; id: string; deleted: boolean }> {
    return this.#client.request('DELETE', this.#path(id), undefined, options);
  }

  #path(id: string): string {
    return `/v1/domains/${encodeURIComponent(id)}`;
  }
}
