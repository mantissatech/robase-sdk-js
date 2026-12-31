import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ValidationError } from '../src/index.ts';
import { stubClient } from './helpers.ts';

const params = {
  from: 'Acme <hello@mail.acme.com>',
  to: 'ada@example.com',
  subject: 'Your receipt',
  html: '<p>Thank you.</p>',
};

describe('emails', () => {
  it('sends one email with an idempotency key', async () => {
    const { client, requests } = stubClient({ body: { id: 'em_1' } });
    const { id } = await client.emails.send(params);
    assert.equal(id, 'em_1');
    assert.equal(requests[0]!.method, 'POST');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/emails');
    assert.deepEqual(requests[0]!.body, params);
    assert.ok(requests[0]!.headers['idempotency-key']);
  });

  it('sends a batch as a JSON array', async () => {
    const { client, requests } = stubClient({ body: { data: [{ id: 'em_1' }, { id: 'em_2' }] } });
    const { data } = await client.emails.sendBatch([params, { ...params, to: ['b@example.com'] }]);
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/emails/batch');
    assert.ok(Array.isArray(requests[0]!.body));
    assert.deepEqual(
      data.map((d) => d.id),
      ['em_1', 'em_2'],
    );
  });

  it('reads and lists emails', async () => {
    const email = { object: 'email', id: 'em 1', last_event: 'delivered' };
    const { client, requests } = stubClient([
      { body: email },
      { body: { object: 'list', has_more: true, data: [email] } },
      { body: { object: 'list', has_more: false, data: [] } },
    ]);
    assert.equal((await client.emails.get('em 1')).last_event, 'delivered');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/emails/em%201');
    const page = await client.emails.list({ limit: 10, after: 'em_0' });
    assert.equal(requests[1]!.url, 'https://api.test.local/v1/emails?limit=10&after=em_0');
    assert.equal(page.has_more, true);
    await client.emails.list();
    assert.equal(requests[2]!.url, 'https://api.test.local/v1/emails');
  });

  it('sends a file and a schedule', async () => {
    const { client, requests } = stubClient({ body: { id: 'em_1' } });
    const body = {
      ...params,
      attachments: [{ filename: 'receipt.pdf', content: 'JVBERi0=' }],
    };
    await client.emails.send(body);
    assert.deepEqual(requests[0]!.body, body);
    await client.emails.send({ ...params, scheduled_at: '2027-01-15T09:00:00Z' });
    assert.equal(
      (requests[1]!.body as { scheduled_at: string }).scheduled_at,
      '2027-01-15T09:00:00Z',
    );
  });

  it('moves and cancels a scheduled email', async () => {
    const { client, requests } = stubClient([
      { body: { object: 'email', id: 'em_1' } },
      { body: { object: 'email', id: 'em_1' } },
    ]);
    await client.emails.update('em_1', { scheduled_at: '2027-01-16T09:00:00Z' });
    assert.equal(requests[0]!.method, 'PATCH');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/emails/em_1');
    assert.deepEqual(requests[0]!.body, { scheduled_at: '2027-01-16T09:00:00Z' });
    const { id } = await client.emails.cancel('em_1');
    assert.equal(id, 'em_1');
    assert.equal(requests[1]!.method, 'POST');
    assert.equal(requests[1]!.url, 'https://api.test.local/v1/emails/em_1/cancel');
  });

  it('throws a typed error on a refused send', async () => {
    const { client } = stubClient({
      status: 400,
      body: { error: { type: 'validation_error', message: 'template is not supported yet' } },
    });
    await assert.rejects(client.emails.send(params), ValidationError);
  });
});

describe('domains', () => {
  it('adds, verifies and removes a domain', async () => {
    const domain = { object: 'domain', id: 'dom_1', name: 'mail.acme.com', status: 'pending' };
    const { client, requests } = stubClient([
      { status: 201, body: { ...domain, records: [{ type: 'TXT', name: 'robase._domainkey.mail' }] } },
      { body: { ...domain, status: 'verified' } },
      { body: { object: 'list', has_more: false, data: [domain] } },
      { body: domain },
      { body: { object: 'domain', id: 'dom_1', deleted: true } },
    ]);
    const created = await client.domains.create({ name: 'mail.acme.com' });
    assert.equal(created.records![0]!.type, 'TXT');
    assert.equal((await client.domains.verify('dom_1')).status, 'verified');
    assert.equal(requests[1]!.url, 'https://api.test.local/v1/domains/dom_1/verify');
    assert.equal((await client.domains.list()).data.length, 1);
    assert.equal((await client.domains.get('dom_1')).id, 'dom_1');
    const removed = await client.domains.remove('dom_1');
    assert.equal(requests[4]!.method, 'DELETE');
    assert.equal(requests[4]!.headers['idempotency-key'], undefined);
    assert.equal(removed.deleted, true);
  });
});
