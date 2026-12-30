import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SenderIDError } from '../src/index.ts';
import { stubClient } from './helpers.ts';

describe('sender IDs', () => {
  it('lists the approved names', async () => {
    const { client, requests } = stubClient({
      body: {
        data: [
          {
            sender_id: 'MAVIPAY',
            country_code: 'NG',
            traffic: 'both',
            default: true,
            networks: { mtn: 'approved', glo: 'pending' },
          },
        ],
      },
    });
    const { data } = await client.senderIds.list();
    assert.equal(requests[0]!.method, 'GET');
    assert.equal(requests[0]!.url, 'https://api.test.local/v1/sender-ids');
    assert.equal(data[0]!.sender_id, 'MAVIPAY');
    assert.equal(data[0]!.networks!.glo, 'pending');
  });

  it('sends sender_id with an SMS and reads it back', async () => {
    const { client, requests } = stubClient({
      body: { id: 'm1', phone_number: '+2348012345678', country_code: 'NG', credit_cost: 1, status: 'pending', sender_id: 'MAVIPAY', created_at: '2026-12-30T10:00:00Z' },
    });
    const msg = await client.sms.send({
      phone_number: '+2348012345678',
      message: 'Your order shipped.',
      sender_id: 'MAVIPAY',
    });
    assert.equal((requests[0]!.body as { sender_id: string }).sender_id, 'MAVIPAY');
    assert.equal(msg.sender_id, 'MAVIPAY');
  });

  it('sends sender_id with an OTP', async () => {
    const { client, requests } = stubClient({
      body: { id: 'o1', phone_number: '+2348012345678', country_code: 'NG', credit_cost: 1, status: 'pending', code_length: 6, sender_id: 'MAVIPAY', expires_at: '2026-12-30T10:10:00Z', created_at: '2026-12-30T10:00:00Z' },
    });
    const sent = await client.otp.send({ phone_number: '+2348012345678', sender_id: 'MAVIPAY' });
    assert.equal((requests[0]!.body as { sender_id: string }).sender_id, 'MAVIPAY');
    assert.equal(sent.sender_id, 'MAVIPAY');
  });

  it('throws SenderIDError for a name that is not approved', async () => {
    const { client } = stubClient({
      status: 422,
      body: { error: { type: 'sender_id_not_approved', message: 'Sender ID is not approved for this country.' } },
    });
    await assert.rejects(
      client.sms.send({ phone_number: '+2348012345678', message: 'Hi', sender_id: 'NOPE' }),
      (err: unknown) => {
        assert.ok(err instanceof SenderIDError);
        assert.equal(err.type, 'sender_id_not_approved');
        assert.equal(err.status, 422);
        return true;
      },
    );
  });
});
