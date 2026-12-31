import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { stubClient } from './helpers.ts';

const base = 'https://api.test.local/v1';

describe('templates', () => {
  it('creates, publishes and sends with a template', async () => {
    const { client, requests } = stubClient([
      { body: { object: 'template', id: 'tpl_1' } },
      { body: { object: 'template', id: 'tpl_1' } },
      { body: { id: 'em_1' } },
    ]);
    const body = {
      name: 'Receipt',
      alias: 'receipt',
      subject: 'Order {{{ORDER}}}',
      html: '<p>{{{ORDER}}}</p>',
      variables: [{ key: 'ORDER', type: 'string' as const }],
    };
    const { id } = await client.templates.create(body);
    assert.deepEqual(requests[0]!.body, body);
    await client.templates.publish(id);
    assert.equal(requests[1]!.url, `${base}/templates/tpl_1/publish`);
    // A template send needs no subject and no content.
    const send = { to: 'ada@example.com', template: { id: 'receipt', variables: { ORDER: 'A-1' } } };
    await client.emails.send(send);
    assert.deepEqual(requests[2]!.body, send);
  });

  it('reads, changes, copies and removes', async () => {
    const { client, requests } = stubClient({ body: { object: 'list', has_more: false, data: [] } });
    await client.templates.list({ limit: 5, after: 'tpl_0' });
    await client.templates.get('my alias');
    await client.templates.update('tpl_1', { subject: 'New' });
    await client.templates.duplicate('tpl_1');
    await client.templates.remove('tpl_1');
    assert.deepEqual(
      requests.map((r) => `${r.method} ${r.url.slice(base.length)}`),
      [
        'GET /templates?limit=5&after=tpl_0',
        'GET /templates/my%20alias',
        'PATCH /templates/tpl_1',
        'POST /templates/tpl_1/duplicate',
        'DELETE /templates/tpl_1',
      ],
    );
  });
});

describe('contacts and segments', () => {
  it('calls each contact route', async () => {
    const { client, requests } = stubClient({ body: { object: 'contact', id: 'con_1' } });
    const body = {
      email: 'ada@example.com',
      first_name: 'Ada',
      properties: { plan: 'pro', seats: 3 },
      segments: [{ id: 'seg_1' }],
    };
    await client.contacts.create(body);
    assert.deepEqual(requests[0]!.body, body);
    await client.contacts.list({ limit: 2 });
    await client.contacts.get('ada@example.com');
    await client.contacts.update('con_1', { unsubscribed: true, properties: { plan: null } });
    await client.contacts.segments('con_1');
    await client.contacts.addToSegment('con_1', 'seg_2');
    await client.contacts.removeFromSegment('con_1', 'seg_2');
    await client.contacts.remove('con_1');
    assert.deepEqual(
      requests.map((r) => `${r.method} ${r.url.slice(base.length)}`),
      [
        'POST /contacts',
        'GET /contacts?limit=2',
        'GET /contacts/ada%40example.com',
        'PATCH /contacts/con_1',
        'GET /contacts/con_1/segments',
        'POST /contacts/con_1/segments/seg_2',
        'DELETE /contacts/con_1/segments/seg_2',
        'DELETE /contacts/con_1',
      ],
    );
    assert.deepEqual(requests[3]!.body, { unsubscribed: true, properties: { plan: null } });
  });

  it('calls each segment route', async () => {
    const { client, requests } = stubClient({ body: { object: 'segment', id: 'seg_1', name: 'News' } });
    const made = await client.segments.create({ name: 'News' });
    assert.equal(made.name, 'News');
    await client.segments.list();
    await client.segments.get('seg_1');
    await client.segments.update('seg_1', { name: 'VIP' });
    await client.segments.contacts('seg_1', { after: 'con_9' });
    await client.segments.remove('seg_1');
    assert.deepEqual(
      requests.map((r) => `${r.method} ${r.url.slice(base.length)}`),
      [
        'POST /segments',
        'GET /segments',
        'GET /segments/seg_1',
        'PATCH /segments/seg_1',
        'GET /segments/seg_1/contacts?after=con_9',
        'DELETE /segments/seg_1',
      ],
    );
  });
});

describe('broadcasts', () => {
  it('creates a draft and sends it at a time', async () => {
    const { client, requests } = stubClient([
      { body: { object: 'broadcast', id: 'brd_1' } },
      { body: { id: 'brd_1' } },
      { body: { id: 'brd_1' } },
    ]);
    const body = {
      segment_id: 'seg_1',
      from: 'Acme <news@mail.acme.com>',
      subject: 'Hi {{{contact.first_name|there}}}',
      html: '<p>News</p>',
    };
    const { id } = await client.broadcasts.create(body);
    assert.deepEqual(requests[0]!.body, body);
    await client.broadcasts.send(id, { scheduled_at: '2027-01-20T09:00:00Z' });
    assert.equal(requests[1]!.url, `${base}/broadcasts/brd_1/send`);
    assert.deepEqual(requests[1]!.body, { scheduled_at: '2027-01-20T09:00:00Z' });
    // No time sends now.
    await client.broadcasts.send(id);
    assert.deepEqual(requests[2]!.body, {});
  });

  it('imports contacts and sends a test', async () => {
    const { client, requests } = stubClient({ body: { object: 'contact_import', created: 1 } });
    const body = { segment_id: 'seg_1', contacts: [{ email: 'ada@example.com' }] };
    await client.contacts.import(body);
    assert.equal(requests[0]!.url, `${base}/contacts/import`);
    assert.deepEqual(requests[0]!.body, body);
    await client.broadcasts.test('brd_1', { to: ['me@example.com'] });
    assert.equal(requests[1]!.url, `${base}/broadcasts/brd_1/test`);
    assert.deepEqual(requests[1]!.body, { to: ['me@example.com'] });
  });

  it('calls the other broadcast routes', async () => {
    const { client, requests } = stubClient({ body: { object: 'broadcast', id: 'brd_1' } });
    await client.broadcasts.create({ ...{ segment_id: 'seg_1' }, send: true });
    await client.broadcasts.list({ limit: 3 });
    await client.broadcasts.get('brd_1');
    await client.broadcasts.update('brd_1', { subject: 'New' });
    await client.broadcasts.cancel('brd_1');
    await client.broadcasts.duplicate('brd_1');
    await client.broadcasts.remove('brd_1');
    assert.deepEqual(
      requests.map((r) => `${r.method} ${r.url.slice(base.length)}`),
      [
        'POST /broadcasts',
        'GET /broadcasts?limit=3',
        'GET /broadcasts/brd_1',
        'PATCH /broadcasts/brd_1',
        'POST /broadcasts/brd_1/cancel',
        'POST /broadcasts/brd_1/duplicate',
        'DELETE /broadcasts/brd_1',
      ],
    );
  });
});
