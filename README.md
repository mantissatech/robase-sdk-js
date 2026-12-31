# Robase JavaScript SDK

Official JavaScript/TypeScript client for the [Robase](https://robase.dev) SMS OTP
and transactional SMS API.

Zero runtime dependencies. Ships ESM and CommonJS builds with full type
definitions. Works on Node 20+, Deno, Bun, and edge runtimes with `fetch` and
WebCrypto.

## Install

```bash
npm install @robasedev/sdk
```

## Quick start

```ts
import { Robase } from '@robasedev/sdk';

const robase = new Robase({ apiKey: process.env.ROBASE_API_KEY });

const sent = await robase.otp.send({ phone_number: '+2348012345678' });
console.log(sent.id, sent.expires_at);

// ...after the user types in the code they received:
const result = await robase.otp.verify({ otp_id: sent.id, code: '123456' });
if (result.valid) {
  console.log('verified');
}
```

CommonJS works too:

```js
const { Robase } = require('@robasedev/sdk');
```

Field names mirror the wire format exactly — `snake_case` in and out. There's no
camelCase mapping layer to drift out of sync with the API.

## Client options

```ts
const robase = new Robase({
  apiKey: 'robe_...',                  // or set ROBASE_API_KEY
  baseUrl: 'http://localhost:8080',    // default: https://api.robase.dev
  timeout: 10_000,                     // default: 30000 ms
  maxRetries: 3,                       // default: 2
  headers: { 'X-App': 'checkout' },    // sent with every request
  fetch: myFetch,                      // custom fetch implementation
});
```

Every method also takes per-call options:

```ts
await robase.sms.send(params, {
  idempotencyKey: `order-${orderId}`,
  signal: AbortSignal.timeout(5_000),
  maxRetries: 0,
  headers: { 'X-Trace-Id': traceId },
});
```

## API

### OTP

| Method | Endpoint |
|---|---|
| `robase.otp.send(params, options?)` | `POST /v1/otp/send` |
| `robase.otp.verify(params, options?)` | `POST /v1/otp/verify` |
| `robase.otp.get(id, options?)` | `GET /v1/otp/{id}` |

```ts
const sent = await robase.otp.send({
  phone_number: '+2348012345678',  // required, E.164
  code: '908172',                  // optional, 4 to 8 digits; omit to generate
  code_length: 6,                  // optional, 4–8, defaults to 6
  ttl_seconds: 600,                // optional, ≤3600, defaults to 600
  metadata: { user_id: 'u_123' },
});
```

A wrong-but-not-yet-exhausted code is **not** an error — `verify` resolves with
`valid: false` and `attempts_remaining` set:

```ts
import { ConflictError } from '@robasedev/sdk';

try {
  const result = await robase.otp.verify({ otp_id, code });
  if (result.valid) {
    // success
  } else {
    console.log(`wrong code, ${result.attempts_remaining} attempts left`);
  }
} catch (error) {
  if (error instanceof ConflictError) {
    // error.type is 'otp_expired' | 'otp_already_verified' | 'max_attempts_exceeded'
  }
  throw error;
}
```

Send the code by email in place of SMS. Give `phone_number` or `email`, never both:

```ts
const mailed = await robase.otp.send({ email: 'user@example.com' });
await robase.otp.verify({ otp_id: mailed.id, code: '123456' });
```

### SMS

| Method | Endpoint |
|---|---|
| `robase.sms.send(params, options?)` | `POST /v1/sms/send` |
| `robase.sms.get(id, options?)` | `GET /v1/sms/{id}` |

```ts
const msg = await robase.sms.send({
  phone_number: '+2348012345678',
  message: 'Your order #12345 has shipped.',   // ≤918 characters
  metadata: { order_id: '12345' },
});
```

`send` resolves as soon as the message is queued and charged — `status` is always
`pending`. Subscribe to the `sms.delivered` / `sms.failed` webhooks, or poll
`sms.get`, to learn the outcome.

### Sender IDs

| Method | Endpoint |
|---|---|
| `robase.senderIds.list(options?)` | `GET /v1/sender-ids` |

With more than one approved sender ID, pass `sender_id` to choose one for a
request. Without it, the workspace default is used.

```ts
const { data } = await robase.senderIds.list();

const msg = await robase.sms.send({
  phone_number: '+2348012345678',
  message: 'Your order #12345 has shipped.',
  sender_id: 'MAVIPAY',
});
msg.sender_id; // the name that was used

await robase.otp.send({ phone_number: '+2348012345678', sender_id: 'MAVIPAY' });
```

A name that is not approved for the country throws a `SenderIDError` with
`type === 'sender_id_not_approved'`. Nothing is charged.

### Email

| Method | Endpoint |
|---|---|
| `robase.emails.send(params, options?)` | `POST /v1/emails` |
| `robase.emails.sendBatch(emails, options?)` | `POST /v1/emails/batch` |
| `robase.emails.get(id, options?)` | `GET /v1/emails/{id}` |
| `robase.emails.update(id, params, options?)` | `PATCH /v1/emails/{id}` |
| `robase.emails.cancel(id, options?)` | `POST /v1/emails/{id}/cancel` |
| `robase.emails.list(params?, options?)` | `GET /v1/emails` |
| `robase.domains.create({ name }, options?)` | `POST /v1/domains` |
| `robase.domains.list(options?)` | `GET /v1/domains` |
| `robase.domains.get(id, options?)` | `GET /v1/domains/{id}` |
| `robase.domains.verify(id, options?)` | `POST /v1/domains/{id}/verify` |
| `robase.domains.remove(id, options?)` | `DELETE /v1/domains/{id}` |

Add a domain, put its DNS records at your DNS host, then verify it. A key
needs the `email:send` scope to send.

```ts
const domain = await robase.domains.create({ name: 'mail.acme.com' });
domain.records; // the DNS records to add
await robase.domains.verify(domain.id);

const { id } = await robase.emails.send({
  from: 'Acme <hello@mail.acme.com>',
  to: 'ada@example.com',
  subject: 'Your receipt',
  html: '<p>Thank you for your order.</p>',
});

const email = await robase.emails.get(id);
email.last_event; // 'queued', 'sent', 'delivered', 'bounced', ...
```

A batch has 1 to 100 emails. Each email is checked before one is sent.

Send a file as base64, or send at a later time:

```ts
await robase.emails.send({
  from: 'Acme <orders@mail.acme.com>',
  to: 'ada@example.com',
  subject: 'Your receipt',
  html: '<p>Thank you.</p>',
  attachments: [{ filename: 'receipt.pdf', content: pdf.toString('base64') }],
});

const { id } = await robase.emails.send({
  from: 'Acme <billing@mail.acme.com>',
  to: 'ada@example.com',
  subject: 'Your invoice is due tomorrow',
  text: 'Pay invoice 1042 before 16 January.',
  scheduled_at: '2027-01-15T09:00:00Z',
});
await robase.emails.cancel(id); // refunds the credits
```

An email takes 20 files and 10 MB at most. A scheduled email takes no
attachments.

### Templates

| Method | Endpoint |
|---|---|
| `robase.templates.create(params, options?)` | `POST /v1/templates` |
| `robase.templates.list(params?, options?)` | `GET /v1/templates` |
| `robase.templates.get(id, options?)` | `GET /v1/templates/{id}` |
| `robase.templates.update(id, params, options?)` | `PATCH /v1/templates/{id}` |
| `robase.templates.publish(id, options?)` | `POST /v1/templates/{id}/publish` |
| `robase.templates.duplicate(id, options?)` | `POST /v1/templates/{id}/duplicate` |
| `robase.templates.remove(id, options?)` | `DELETE /v1/templates/{id}` |

```ts
const { id } = await robase.templates.create({
  name: 'Receipt',
  alias: 'receipt',
  subject: 'Your receipt for order {{{ORDER}}}',
  html: '<p>Thank you for order {{{ORDER}}}.</p>',
  variables: [{ key: 'ORDER', type: 'string' }],
});
await robase.templates.publish(id);

await robase.emails.send({
  from: 'Acme <billing@mail.acme.com>',
  to: 'ada@example.com',
  template: { id: 'receipt', variables: { ORDER: 'A-1042' } },
});
```

A send uses the published content. Publish again after a change.

### Contacts, segments and broadcasts

| Method | Endpoint |
|---|---|
| `robase.segments.create({ name }, options?)` | `POST /v1/segments` |
| `robase.segments.list(params?, options?)` | `GET /v1/segments` |
| `robase.segments.get(id, options?)` | `GET /v1/segments/{id}` |
| `robase.segments.update(id, { name }, options?)` | `PATCH /v1/segments/{id}` |
| `robase.segments.remove(id, options?)` | `DELETE /v1/segments/{id}` |
| `robase.segments.contacts(id, params?, options?)` | `GET /v1/segments/{id}/contacts` |
| `robase.contacts.create(params, options?)` | `POST /v1/contacts` |
| `robase.contacts.import({ contacts, segment_id? }, options?)` | `POST /v1/contacts/import` |
| `robase.contacts.list(params?, options?)` | `GET /v1/contacts` |
| `robase.contacts.get(idOrEmail, options?)` | `GET /v1/contacts/{id}` |
| `robase.contacts.update(idOrEmail, params, options?)` | `PATCH /v1/contacts/{id}` |
| `robase.contacts.remove(idOrEmail, options?)` | `DELETE /v1/contacts/{id}` |
| `robase.contacts.segments(idOrEmail, params?, options?)` | `GET /v1/contacts/{id}/segments` |
| `robase.contacts.addToSegment(idOrEmail, segmentId, options?)` | `POST /v1/contacts/{id}/segments/{segment_id}` |
| `robase.contacts.removeFromSegment(idOrEmail, segmentId, options?)` | `DELETE /v1/contacts/{id}/segments/{segment_id}` |
| `robase.broadcasts.create(params, options?)` | `POST /v1/broadcasts` |
| `robase.broadcasts.list(params?, options?)` | `GET /v1/broadcasts` |
| `robase.broadcasts.get(id, options?)` | `GET /v1/broadcasts/{id}` |
| `robase.broadcasts.update(id, params, options?)` | `PATCH /v1/broadcasts/{id}` |
| `robase.broadcasts.test(id, { to }, options?)` | `POST /v1/broadcasts/{id}/test` |
| `robase.broadcasts.send(id, { scheduled_at }?, options?)` | `POST /v1/broadcasts/{id}/send` |
| `robase.broadcasts.cancel(id, options?)` | `POST /v1/broadcasts/{id}/cancel` |
| `robase.broadcasts.duplicate(id, options?)` | `POST /v1/broadcasts/{id}/duplicate` |
| `robase.broadcasts.remove(id, options?)` | `DELETE /v1/broadcasts/{id}` |

```ts
const segment = await robase.segments.create({ name: 'Newsletter' });
await robase.contacts.create({
  email: 'ada@example.com',
  first_name: 'Ada',
  segments: [{ id: segment.id }],
});

const { id } = await robase.broadcasts.create({
  segment_id: segment.id,
  from: 'Acme <news@mail.acme.com>',
  subject: 'Hi {{{contact.first_name|there}}}',
  html: '<p>News of the month.</p>',
});
await robase.broadcasts.send(id); // or { scheduled_at: '2027-01-20T09:00:00Z' }

const broadcast = await robase.broadcasts.get(id);
broadcast.status; // 'queued', 'sending', 'sent' or 'failed'
```

A broadcast sends one email to each subscribed contact of the segment. Each
email has an unsubscribe link. A second `contacts.create` with the same email
is refused, so an import cannot subscribe a person again.

### Sandbox

A test key starts with `robe_test_`. With a test key, no message reaches a phone
and no real credit is used. `robase.mode` is `'test'` for a test key.

| Method | Endpoint |
|---|---|
| `robase.sandbox.inbox(params?, options?)` | `GET /v1/sandbox/inbox` |
| `robase.sandbox.reset(options?)` | `POST /v1/sandbox/reset` |

```ts
const robase = new Robase({ apiKey: process.env.ROBASE_TEST_KEY });

const sent = await robase.otp.send({ phone_number: '+2348030000000' });
sent.sandbox?.code;                       // the code, test keys only

const { data } = await robase.sandbox.inbox({ phone_number: '+2348030000000' });
data[0].body;                             // the full message text
```

The last 4 digits of the phone number select the result:

| Ending | Result |
|---|---|
| `0001` | Failed delivery report, credit refunded |
| `0002` | No delivery report |
| `0003` | Delivered by the fallback route |
| `0004` | Delivered after 60 seconds |
| `0005` | Blocked (SMS only) |
| `0006` | `402 insufficient_credits` |
| `0007` | `429 rate_limited` |
| other | Delivered after 2 seconds |

A test key can call `otp`, `sms`, `sandbox`, `requests` and `events`. Other calls
throw with `error.type === 'sandbox_unsupported'`.

### Requests and events

Read the API requests of the workspace and the webhook events Robase sent. A test
key reads the sandbox.

| Method | Endpoint |
|---|---|
| `robase.requests.list(params?, options?)` | `GET /v1/requests` |
| `robase.requests.get(id, options?)` | `GET /v1/requests/{id}` |
| `robase.events.list(params?, options?)` | `GET /v1/events` |
| `robase.events.get(id, options?)` | `GET /v1/events/{id}` |
| `robase.events.replay(id, options?)` | `POST /v1/events/{id}/replay` |

```ts
// Find the refused requests of the last hour.
const refused = await robase.requests.list({
  status: 'error',
  from: new Date(Date.now() - 3_600_000).toISOString(),
});

// Send each failed webhook again, after you fix the endpoint.
const failed = await robase.events.list({ status: 'failed' });
for (const event of failed.data) {
  await robase.events.replay(event.id);
}
```

A request ID is the `Robase-Request-Id` response header. An event ID is the
`X-Robase-Delivery-Id` header of the webhook. A replay goes to the endpoint URL
that is saved now, has the same delivery ID, and needs a full API key.

## Errors

Every non-2xx response throws a subclass of `RobaseError`. Match on the class, or
on `error.type` for finer-grained cases:

```ts
import { InsufficientCreditsError, isRobaseError } from '@robasedev/sdk';

try {
  await robase.otp.send({ phone_number });
} catch (error) {
  if (error instanceof InsufficientCreditsError) {
    // top up and retry
  } else if (isRobaseError(error)) {
    console.error(error.type, error.message, error.status);
  }
}
```

| Class | HTTP | `type` |
|---|---|---|
| `ValidationError` | 400 | `validation_error`, `invalid_phone`, `country_not_supported` |
| `AuthenticationError` | 401 | `unauthorized` |
| `PermissionError` (extends `AuthenticationError`) | 403 | `kyc_required`, `workspace_suspended`, and other 403 types |
| `InsufficientCreditsError` | 402 | `insufficient_credits` |
| `SpamDetectedError` | 403 | `spam_detected` |
| `NotFoundError` | 404 | `otp_not_found`, `sms_not_found` |
| `ConflictError` | 409 | `otp_expired`, `otp_already_verified`, `max_attempts_exceeded` |
| `SenderIDError` | 422 | `sender_id_required`, `sender_id_not_approved`, `sender_id_network_pending` |
| `RateLimitError` | 429 | `rate_limited` — see `error.retryAfter` |
| `ServerError` | 5xx | `internal_error` |
| `ConnectionError` | — | network failure, timeout, or abort |

`ValidationError` is also thrown locally, before any request, for obviously bad
arguments — a missing `phone_number`, an over-long `message`.

When anti-spam blocks a message, `error.detail` carries `score`, `category` and
`reason`.

## Retries and idempotency

Network errors, `429`s and `5xx`s are retried with exponential backoff and full
jitter, honouring `Retry-After` when the server sends it. Every `POST` carries an
auto-generated `Idempotency-Key`, and a retry reuses the same key — so a retried
send replays the original response instead of charging you twice.

Pass `idempotencyKey` explicitly to reuse a key across processes. Keys are
honoured for 24 hours.

## Webhooks

Robase signs every delivery with `X-Robase-Signature` — a hex HMAC-SHA256 of the
raw body under your webhook secret. Verification is async because it uses
WebCrypto, which works in every modern runtime.

```ts
import express from 'express';
import { parseWebhook, SignatureVerificationError } from '@robasedev/sdk';

const app = express();

// The raw bytes matter — express.json() would re-encode and break the signature.
app.post('/webhooks/robase', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;
  try {
    event = await parseWebhook(req.body, req.header('x-robase-signature'), SECRET);
  } catch (error) {
    if (error instanceof SignatureVerificationError) return res.sendStatus(401);
    throw error;
  }

  switch (event.event) {
    case 'otp.verified':
      console.log('verified', event.data.id);
      break;
    case 'sms.delivered':
      console.log('delivered', event.data.id);
      break;
    case 'credit_balance.low':
      console.log('balance low', event.data.balance);
      break;
  }

  res.sendStatus(200);
});
```

`event.event` discriminates the union, so a `switch` narrows `event.data` to the
right payload type.

A sandbox event has `event.mode === 'test'`. A live event has no `mode`.

Events: `otp.sent`, `otp.delivered`, `otp.verified`, `otp.expired`, `otp.failed`,
`sms.sent`, `sms.delivered`, `sms.failed`, `credit_balance.low`,
`credit_balance.exhausted`, `credit_balance.topped_up`.

## Countries and guides

Robase lists prepaid routes for Nigeria, Ghana, Kenya, South Africa, Benin,
Côte d'Ivoire, the United Kingdom and the United States. The current list and
prices are on the [pricing page](https://robase.dev/pricing) and at
`GET /v1/pricing`.

| Country | SMS OTP API | Transactional SMS API |
| --- | --- | --- |
| Nigeria | [Guide](https://robase.dev/guides/sms-otp-api-nigeria) | [Guide](https://robase.dev/guides/transactional-sms-api-nigeria) |
| Ghana | [Page](https://robase.dev/sms-otp-api/ghana) | [Page](https://robase.dev/transactional-sms-api/ghana) |
| Kenya | [Page](https://robase.dev/sms-otp-api/kenya) | [Page](https://robase.dev/transactional-sms-api/kenya) |
| South Africa | [Page](https://robase.dev/sms-otp-api/south-africa) | [Page](https://robase.dev/transactional-sms-api/south-africa) |
| Benin | [Page](https://robase.dev/sms-otp-api/benin) | [Page](https://robase.dev/transactional-sms-api/benin) |
| Côte d'Ivoire | [Page](https://robase.dev/sms-otp-api/cote-divoire) | [Page](https://robase.dev/transactional-sms-api/cote-divoire) |

API reference: [docs.robase.dev](https://docs.robase.dev).

## Development

```bash
npm install
npm test        # node --test, runs the TypeScript directly
npm run typecheck
npm run build   # emits dist/esm and dist/cjs
```

## License

MIT
