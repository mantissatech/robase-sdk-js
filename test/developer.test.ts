import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { AuthenticationError, NotFoundError, Robase, ValidationError } from '../src/index.ts';
import { stubClient } from './helpers.ts';

describe('mode', () => {
  it('is test for a robe_test_ key and live for other keys', () => {
    const fetch = async () => new Response('{}');
    assert.equal(new Robase({ apiKey: 'robe_test_abc', fetch }).mode, 'test');
    assert.equal(new Robase({ apiKey: 'robe_abc', fetch }).mode, 'live');
  });
});

describe('sandbox', () => {
  it('reads the inbox with a filter', async () => {
    const { client, requests } = stubClient({
      body: {
        data: [{ id: 'm1', kind: 'otp', phone_number: '+2348030000000', body: 'Your code is 123456', outcome: 'delivered', created_at: '2026-12-29T10:00:00Z' }],
        total: 1,
        limit: 50,
        offset: 0,
      },
    });
    const page = await client.sandbox.inbox({ phone_number: '+2348030000000', limit: 50 });
    assert.equal(requests[0]!.method, 'GET');
    assert.equal(
      requests[0]!.url,
      'https://api.test.local/v1/sandbox/inbox?phone_number=%2B2348030000000&limit=50',
    );
    assert.equal(page.data[0]!.body, 'Your code is 123456');
  });

  it('resets the credits', async () => {
    const { client, requests } = stubClient({ body: { credits: 10000 } });
    const res = await client.sandbox.reset();
    assert.equal(requests[0]!.method, 'POST');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/sandbox/reset');
    assert.equal(res.credits, 10000);
  });

  it('surfaces sandbox_only for a live key', async () => {
    const { client } = stubClient({
      status: 403,
      body: { error: { type: 'sandbox_only', message: 'this endpoint needs a test key' } },
    });
    await assert.rejects(client.sandbox.inbox(), (err: unknown) => {
      assert.ok(err instanceof AuthenticationError);
      assert.equal(err.type, 'sandbox_only');
      return true;
    });
  });
});

describe('requests', () => {
  it('lists with filters and leaves out unset values', async () => {
    const { client, requests } = stubClient({ body: { data: [], total: 0, limit: 25, offset: 0 } });
    await client.requests.list({ status: '2xx', method: 'POST', path: undefined });
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/requests?status=2xx&method=POST');
    await client.requests.list();
    assert.equal(requests[1]!.url, 'https://api.test.local/v1/requests');
  });

  it('gets one request by its Robase-Request-Id', async () => {
    const { client, requests } = stubClient({
      body: { id: 'req_0123', created_at: '2026-12-29T10:00:00Z', method: 'POST', path: '/v1/sms/send', status: 202, duration_ms: 30 },
    });
    const req = await client.requests.get('req_0123');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/requests/req_0123');
    assert.equal(req.status, 202);
  });

  it('rejects an empty id without calling the API', async () => {
    const { client, requests } = stubClient({ body: {} });
    await assert.rejects(client.requests.get(''), ValidationError);
    assert.equal(requests.length, 0);
  });

  it('maps request_not_found to NotFoundError', async () => {
    const { client } = stubClient({
      status: 404,
      body: { error: { type: 'request_not_found', message: 'request not found' } },
    });
    await assert.rejects(client.requests.get('req_x'), NotFoundError);
  });
});

describe('events', () => {
  it('lists by status and type', async () => {
    const { client, requests } = stubClient({ body: { data: [], total: 0, limit: 25, offset: 0 } });
    await client.events.list({ status: 'failed', type: 'sms.failed' });
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/events?status=failed&type=sms.failed');
  });

  it('gets one event with its attempts', async () => {
    const { client, requests } = stubClient({
      body: {
        id: 'd-1', type: 'sms.failed', status: 'failed', url: 'https://example.com/hook', attempt_count: 3,
        created_at: '2026-12-29T10:00:00Z',
        attempts: [{ attempt: 1, trigger: 'auto', status_code: 500, duration_ms: 12, created_at: '2026-12-29T10:00:00Z' }],
      },
    });
    const event = await client.events.get('d-1');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/events/d-1');
    assert.equal(event.attempts![0]!.trigger, 'auto');
  });

  it('replays with a POST and an idempotency key', async () => {
    const { client, requests } = stubClient({ status: 202, body: { id: 'd-1', type: 'sms.failed', status: 'pending' } });
    const res = await client.events.replay('d-1');
    assert.equal(requests[0]!.method, 'POST');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/events/d-1/replay');
    assert.ok(requests[0]!.headers['idempotency-key']);
    assert.equal(res.status, 'pending');
  });
});
