import type { Robase, RequestOptions } from './client.ts';
import type { EmailList } from './emails.ts';

/** Paging for the email lists. */
export interface PageParams {
  /** 1 to 100. The default is 20. */
  limit?: number;
  /** The ID of the last item on the page before. */
  after?: string;
}

/** A `{{{KEY}}}` slot of a template. */
export interface TemplateVariable {
  key: string;
  type: 'string' | 'number';
  /** Used when a send gives no value. */
  fallback_value?: string | number | null;
}

/** The body of `templates.create` and `templates.update`. */
export interface TemplateParams {
  name?: string;
  /** A second name you can send with. */
  alias?: string;
  subject?: string;
  html?: string;
  text?: string;
  from?: string;
  reply_to?: string | string[];
  variables?: TemplateVariable[];
}

/** An email template. A list leaves the content out. */
export interface Template {
  object: 'template';
  id: string;
  name: string;
  alias: string | null;
  status: 'draft' | 'published';
  subject?: string;
  html?: string;
  text?: string;
  from?: string;
  reply_to?: string[];
  variables?: TemplateVariable[];
  has_unpublished_versions?: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** A value of a contact property. */
export type ContactProperty = string | number | boolean;

/** The body of `contacts.create` and `contacts.update`. */
export interface ContactParams {
  /** Read on create only. */
  email?: string;
  first_name?: string;
  last_name?: string;
  /** `true` stops each broadcast to the contact. */
  unsubscribed?: boolean;
  /** 50 at most. `null` removes a key. */
  properties?: Record<string, ContactProperty | null>;
  /** Read on create only. */
  segments?: { id: string }[];
}

/** A contact. A list leaves the properties out. */
export interface Contact {
  object?: 'contact';
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  unsubscribed: boolean;
  properties?: Record<string, ContactProperty>;
  created_at: string;
}

/** A named group of contacts. */
export interface Segment {
  object?: 'segment';
  id: string;
  name: string;
  created_at?: string;
}

/** The body of `broadcasts.create` and `broadcasts.update`. */
export interface BroadcastParams {
  name?: string;
  segment_id?: string;
  /** `Name <address>` or an address on a verified domain. */
  from?: string;
  /** Can have `{{{contact.first_name|there}}}` variables. */
  subject?: string;
  reply_to?: string | string[];
  preview_text?: string;
  html?: string;
  text?: string;
}

/** The body of `broadcasts.create`. */
export interface CreateBroadcastParams extends BroadcastParams {
  /** Starts the send with the create call. */
  send?: boolean;
  /** An ISO 8601 time, 30 days ahead at most. Needs `send`. */
  scheduled_at?: string;
}

export type BroadcastStatus = 'draft' | 'queued' | 'sending' | 'sent' | 'failed';

/** A broadcast. A list leaves the content and the counts out. */
export interface Broadcast {
  object?: 'broadcast';
  id: string;
  name: string;
  segment_id: string | null;
  status: BroadcastStatus;
  created_at: string;
  scheduled_at: string | null;
  sent_at: string | null;
  from?: string | null;
  subject?: string | null;
  reply_to?: string[] | null;
  preview_text?: string | null;
  html?: string | null;
  text?: string | null;
  /** Emails made. */
  recipients?: number;
  /** Contacts that got no email. */
  skipped?: number;
  /** Why a `failed` broadcast stopped. */
  last_error?: string | null;
}

type Ref<T extends string> = { object: T; id: string };
type Deleted<T extends string> = { object: T; id: string; deleted: boolean };

function page(params: PageParams): string {
  const query = new URLSearchParams();
  if (params.limit !== undefined) query.set('limit', String(params.limit));
  if (params.after) query.set('after', params.after);
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}

const seg = encodeURIComponent;

/** The `/v1/templates` endpoints. Access via `robase.templates`. */
export class TemplatesResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /** Stores a draft. Publish it before you send with it. */
  async create(params: TemplateParams, options?: RequestOptions): Promise<Ref<'template'>> {
    return this.#client.request('POST', '/v1/templates', params, options);
  }

  /** Lists templates, newest first. */
  async list(params: PageParams = {}, options?: RequestOptions): Promise<EmailList<Template>> {
    return this.#client.request('GET', `/v1/templates${page(params)}`, undefined, options);
  }

  /** Reads one template by its ID or alias. */
  async get(id: string, options?: RequestOptions): Promise<Template> {
    return this.#client.request('GET', `/v1/templates/${seg(id)}`, undefined, options);
  }

  /** Changes the draft. Sends use the published content. */
  async update(
    id: string,
    params: TemplateParams,
    options?: RequestOptions,
  ): Promise<Ref<'template'>> {
    return this.#client.request('PATCH', `/v1/templates/${seg(id)}`, params, options);
  }

  /** Makes the draft the content that sends use. */
  async publish(id: string, options?: RequestOptions): Promise<Ref<'template'>> {
    return this.#client.request('POST', `/v1/templates/${seg(id)}/publish`, undefined, options);
  }

  /** Copies a template into a new draft. */
  async duplicate(id: string, options?: RequestOptions): Promise<Ref<'template'>> {
    return this.#client.request('POST', `/v1/templates/${seg(id)}/duplicate`, undefined, options);
  }

  async remove(id: string, options?: RequestOptions): Promise<Deleted<'template'>> {
    return this.#client.request('DELETE', `/v1/templates/${seg(id)}`, undefined, options);
  }
}

/** The `/v1/contacts` endpoints. Access via `robase.contacts`. */
/** The result of a contact import. */
export interface ContactImport {
  object: 'contact_import';
  created: number;
  existing: number;
  /** Rows that are not valid, by position from 0. */
  invalid: { index: number; reason: string }[];
}

export class ContactsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /** Adds a contact. A second create with the same email is refused. */
  async create(
    params: ContactParams & { email: string },
    options?: RequestOptions,
  ): Promise<Ref<'contact'>> {
    return this.#client.request('POST', '/v1/contacts', params, options);
  }

  /** Adds 1 to 1,000 contacts. A known email is not changed. */
  async import(
    params: { contacts: (ContactParams & { email: string })[]; segment_id?: string },
    options?: RequestOptions,
  ): Promise<ContactImport> {
    return this.#client.request('POST', '/v1/contacts/import', params, options);
  }

  /** Lists contacts, newest first. */
  async list(params: PageParams = {}, options?: RequestOptions): Promise<EmailList<Contact>> {
    return this.#client.request('GET', `/v1/contacts${page(params)}`, undefined, options);
  }

  /** Reads one contact by its ID or email. */
  async get(idOrEmail: string, options?: RequestOptions): Promise<Contact> {
    return this.#client.request('GET', `/v1/contacts/${seg(idOrEmail)}`, undefined, options);
  }

  async update(
    idOrEmail: string,
    params: ContactParams,
    options?: RequestOptions,
  ): Promise<Ref<'contact'>> {
    return this.#client.request('PATCH', `/v1/contacts/${seg(idOrEmail)}`, params, options);
  }

  async remove(
    idOrEmail: string,
    options?: RequestOptions,
  ): Promise<{ object: 'contact'; contact: string; deleted: boolean }> {
    return this.#client.request('DELETE', `/v1/contacts/${seg(idOrEmail)}`, undefined, options);
  }

  /** Lists the segments of a contact. */
  async segments(
    idOrEmail: string,
    params: PageParams = {},
    options?: RequestOptions,
  ): Promise<EmailList<Segment>> {
    const path = `/v1/contacts/${seg(idOrEmail)}/segments${page(params)}`;
    return this.#client.request('GET', path, undefined, options);
  }

  /** Puts a contact in a segment. */
  async addToSegment(
    idOrEmail: string,
    segmentId: string,
    options?: RequestOptions,
  ): Promise<{ id: string }> {
    const path = `/v1/contacts/${seg(idOrEmail)}/segments/${seg(segmentId)}`;
    return this.#client.request('POST', path, undefined, options);
  }

  /** Takes a contact out of a segment. */
  async removeFromSegment(
    idOrEmail: string,
    segmentId: string,
    options?: RequestOptions,
  ): Promise<{ id: string; deleted: boolean }> {
    const path = `/v1/contacts/${seg(idOrEmail)}/segments/${seg(segmentId)}`;
    return this.#client.request('DELETE', path, undefined, options);
  }
}

/** The `/v1/segments` endpoints. Access via `robase.segments`. */
export class SegmentsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  async create(params: { name: string }, options?: RequestOptions): Promise<Segment> {
    return this.#client.request('POST', '/v1/segments', params, options);
  }

  async list(params: PageParams = {}, options?: RequestOptions): Promise<EmailList<Segment>> {
    return this.#client.request('GET', `/v1/segments${page(params)}`, undefined, options);
  }

  async get(id: string, options?: RequestOptions): Promise<Segment> {
    return this.#client.request('GET', `/v1/segments/${seg(id)}`, undefined, options);
  }

  /** Renames a segment. */
  async update(id: string, params: { name: string }, options?: RequestOptions): Promise<Segment> {
    return this.#client.request('PATCH', `/v1/segments/${seg(id)}`, params, options);
  }

  /** Deletes a segment. Its contacts stay. */
  async remove(id: string, options?: RequestOptions): Promise<Deleted<'segment'>> {
    return this.#client.request('DELETE', `/v1/segments/${seg(id)}`, undefined, options);
  }

  /** Lists the contacts of a segment. */
  async contacts(
    id: string,
    params: PageParams = {},
    options?: RequestOptions,
  ): Promise<EmailList<Contact>> {
    const path = `/v1/segments/${seg(id)}/contacts${page(params)}`;
    return this.#client.request('GET', path, undefined, options);
  }
}

/** The `/v1/broadcasts` endpoints. Access via `robase.broadcasts`. */
export class BroadcastsResource {
  readonly #client: Robase;

  constructor(client: Robase) {
    this.#client = client;
  }

  /**
   * Stores a draft. With `send: true` it also starts the send.
   *
   * ```ts
   * const { id } = await robase.broadcasts.create({
   *   segment_id: segment.id,
   *   from: 'Acme <news@mail.acme.com>',
   *   subject: 'Hi {{{contact.first_name|there}}}',
   *   html: '<p>News</p>',
   * });
   * await robase.broadcasts.send(id);
   * ```
   */
  async create(
    params: CreateBroadcastParams,
    options?: RequestOptions,
  ): Promise<Ref<'broadcast'>> {
    return this.#client.request('POST', '/v1/broadcasts', params, options);
  }

  /** Lists broadcasts, newest first. */
  async list(params: PageParams = {}, options?: RequestOptions): Promise<EmailList<Broadcast>> {
    return this.#client.request('GET', `/v1/broadcasts${page(params)}`, undefined, options);
  }

  /** Reads one broadcast with its status and counts. */
  async get(id: string, options?: RequestOptions): Promise<Broadcast> {
    return this.#client.request('GET', `/v1/broadcasts/${seg(id)}`, undefined, options);
  }

  /** Changes a draft. */
  async update(
    id: string,
    params: BroadcastParams,
    options?: RequestOptions,
  ): Promise<Ref<'broadcast'>> {
    return this.#client.request('PATCH', `/v1/broadcasts/${seg(id)}`, params, options);
  }

  /** Sends a draft or a failed broadcast, now or at a time. */
  async send(
    id: string,
    params: { scheduled_at?: string } = {},
    options?: RequestOptions,
  ): Promise<{ id: string }> {
    return this.#client.request('POST', `/v1/broadcasts/${seg(id)}/send`, params, options);
  }

  /** Sends the content to 1 to 3 addresses as normal emails. */
  async test(
    id: string,
    params: { to: string[] },
    options?: RequestOptions,
  ): Promise<{ object: 'list'; data: { id: string }[] }> {
    return this.#client.request('POST', `/v1/broadcasts/${seg(id)}/test`, params, options);
  }

  /** Stops a broadcast that waits or is in a send. */
  async cancel(id: string, options?: RequestOptions): Promise<Ref<'broadcast'>> {
    return this.#client.request('POST', `/v1/broadcasts/${seg(id)}/cancel`, undefined, options);
  }

  /** Copies a broadcast into a new draft. */
  async duplicate(id: string, options?: RequestOptions): Promise<Ref<'broadcast'>> {
    return this.#client.request('POST', `/v1/broadcasts/${seg(id)}/duplicate`, undefined, options);
  }

  /** Deletes a broadcast that is not in a send. */
  async remove(id: string, options?: RequestOptions): Promise<Deleted<'broadcast'>> {
    return this.#client.request('DELETE', `/v1/broadcasts/${seg(id)}`, undefined, options);
  }
}
