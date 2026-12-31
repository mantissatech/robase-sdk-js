/** Lifecycle state of an OTP. */
export type OTPStatus = 'pending' | 'sent' | 'verified' | 'expired' | 'failed';

/** Delivery state of a transactional SMS. */
/** `scheduled` is a marketing SMS that waits for sending hours. */
export type MessageStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'scheduled';

/** `marketing` is an offer, a greeting or a newsletter. Robase sends it as a campaign. */
export type SMSType = 'transactional' | 'marketing';

/** The most phone numbers `sms.sendBatch` accepts. */
export const MAX_BATCH_NUMBERS = 1000;

/**
 * The longest GSM-7 body `sms.send` accepts: 6 parts. A body with other
 * characters is limited to 6 parts of 67, and the API checks that.
 */
export const MAX_MESSAGE_LENGTH = 918;

// Field names mirror the wire format exactly — snake_case in and out. There is
// no camelCase mapping layer to drift out of sync with the API.

export interface SendOTPParams {
  /** Destination in E.164 format, e.g. `+2348012345678`. */
  phone_number: string;
  /** Optional 4 to 8 digit code. Omit to let Robase generate one. */
  code?: string;
  /** Digits in the generated code, 4–8. Defaults to 6. */
  code_length?: number;
  /** How long the code stays valid, in seconds, up to 3600. Defaults to 600. */
  ttl_seconds?: number;
  /** Arbitrary data stored with the OTP and echoed back by `otp.get`. */
  metadata?: Record<string, unknown>;
  /**
   * One of your approved sender IDs for the country of the number. Omit to
   * use the workspace default. See `senderIds.list`.
   */
  sender_id?: string;
}

export interface SendOTPResponse {
  /** Identifies the OTP. Pass it to `verify` and `get`. */
  id: string;
  phone_number: string;
  /** ISO 3166-1 alpha-2 code derived from the number. */
  country_code: string;
  /** Credits the send consumed. */
  credit_cost: number;
  /** `pending` on accept — delivery happens asynchronously. */
  status: OTPStatus;
  code_length: number;
  /** RFC 3339 timestamp after which the code can no longer be verified. */
  expires_at: string;
  created_at: string;
  /** The sender name on the first attempt. Absent on a WhatsApp code. */
  sender_id?: string;
  /** Present only with a test key. No phone gets a test code. */
  sandbox?: { code: string };
}

export interface VerifyOTPParams {
  /** The id returned by `send`. */
  otp_id: string;
  /** The code the user entered. */
  code: string;
}

/**
 * A wrong-but-still-usable code is not an error: the call resolves with
 * `valid: false` and `attempts_remaining` set. Terminal states — expired,
 * already verified, attempts exhausted — reject with a {@link ConflictError}.
 */
export interface VerifyOTPResponse {
  valid: boolean;
  status: OTPStatus;
  /** Attempts made so far, including this one. */
  attempts_used: number;
  /** Attempts left. Only present when `valid` is false. */
  attempts_remaining?: number;
}

/** The full OTP record returned by `otp.get`. The code itself is never returned. */
export interface OTP {
  id: string;
  workspace_id: string;
  phone_number: string;
  country_code: string;
  credit_cost: number;
  provider?: string;
  provider_msg_id?: string;
  status: OTPStatus;
  code_length: number;
  ttl_seconds: number;
  attempt_count: number;
  max_attempts: number;
  sent_at?: string;
  delivered_at?: string;
  verified_at?: string;
  expired_at: string;
  /** The sender name on the first attempt. */
  sender_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface SendSMSParams {
  /** Destination in E.164 format. */
  phone_number: string;
  /** Message body, at most 6 SMS parts. See {@link MAX_MESSAGE_LENGTH}. */
  message: string;
  /** Arbitrary data stored with the message and echoed back by `sms.get`. */
  metadata?: Record<string, unknown>;
  /** `transactional` (default) or `marketing`. */
  type?: SMSType;
  /** The campaign name of a marketing SMS. */
  campaign?: string;
  /** `false` keeps marketing text out of a campaign. */
  redirect?: boolean;

  /**
   * One of your approved sender IDs for the country of the number. Omit to
   * use the workspace default. See `senderIds.list`.
   */
  sender_id?: string;
}

export interface SendSMSResponse {
  id: string;
  phone_number: string;
  country_code: string;
  credit_cost: number;
  /** `pending`, or `scheduled` for a marketing SMS outside sending hours. */
  status: MessageStatus;
  /** The sender name on the first attempt. */
  sender_id?: string;
  created_at: string;
  /** `promotional` on a marketing SMS. */
  class?: string;
  /** The campaign a marketing SMS joined. */
  campaign_id?: string;
  /** `true` when Robase sent marketing text as a campaign. */
  redirected?: boolean;
  /** Set with the status `scheduled`. */
  send_at?: string;
}

/** One message for many numbers. */
export interface SendSMSBatchParams extends Omit<SendSMSParams, 'phone_number'> {
  /** Destinations in E.164 format, 1 to {@link MAX_BATCH_NUMBERS}. */
  phone_numbers: string[];
}

export type SMSBatchStatus = 'processing' | 'completed';

export interface SMSBatchAccepted {
  /** Pass it to `sms.getBatch`. */
  batch_id: string;
  status: SMSBatchStatus;
  /** The numbers, with repeats removed. */
  total: number;
  created_at: string;
}

export interface SMSBatchResult {
  phone_number: string;
  status: 'pending' | 'accepted' | 'failed';
  /** The SMS of an accepted number. */
  id?: string;
  /** Why a number failed. */
  error_type?: string;
}

/** The batch record returned by `sms.getBatch`. */
export interface SMSBatch {
  batch_id: string;
  status: SMSBatchStatus;
  total: number;
  accepted: number;
  failed: number;
  pending: number;
  created_at: string;
  completed_at?: string;
  results: SMSBatchResult[];
}

/** The full message record returned by `sms.get`. */
export interface Message {
  id: string;
  phone_number: string;
  country_code: string;
  message: string;
  credit_cost: number;
  status: MessageStatus;
  /** The sender name on the first attempt. */
  sender_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
  class?: string;
  campaign_id?: string;
  redirected?: boolean;
  send_at?: string;
}

/** State of a sender ID on one Nigeria network. */
export type SenderNetworkStatus = 'approved' | 'pending' | 'rejected';

/** An approved sender ID. Returned by `senderIds.list`. */
export interface SenderID {
  sender_id: string;
  /** ISO 3166-1 alpha-2 code of the country the name is approved for. */
  country_code: string;
  /** A `marketing` name is for marketing SMS only. */
  traffic: 'transactional' | 'marketing' | 'both';
  /** True for the name used when a request has no `sender_id`. */
  default: boolean;
  /** Nigeria only, by network: `mtn`, `airtel`, `glo`, `9mobile`. */
  networks?: Record<string, SenderNetworkStatus>;
}

/** Paging and time filters shared by the list endpoints. */
export interface ListParams {
  /** RFC 3339. Only rows created at or after this time. */
  from?: string;
  /** RFC 3339. Only rows created before this time. */
  to?: string;
  /** 1 to 100. */
  limit?: number;
  offset?: number;
}

/** One page of a list endpoint. */
export interface Page<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
}

/** A message the sandbox accepted. Returned by `sandbox.inbox`. */
export interface SandboxMessage {
  id: string;
  /** `otp`, `sms` or `whatsapp`. */
  kind: string;
  phone_number: string;
  /** The full text, with the OTP code. */
  body: string;
  /** The simulated result, for example `delivered` or `failed`. */
  outcome: string;
  /** The OTP or SMS id that `otp.get` or `sms.get` takes. */
  message_id?: string;
  sender?: string;
  created_at: string;
}

/** One API request. Returned by `requests.list` and `requests.get`. */
export interface APIRequest {
  /** The `Robase-Request-Id` value. */
  id: string;
  created_at: string;
  method: string;
  path: string;
  query?: string;
  status: number;
  /** `error.type` of the response. Absent when the request passed. */
  error_type?: string;
  api_key_id?: string;
  ip?: string;
  user_agent?: string;
  duration_ms: number;
  // The fields below are returned by `requests.get` only. Secrets, phone
  // numbers and message text show as `[masked]`.
  request_headers?: Record<string, string>;
  request_body?: string;
  request_body_truncated?: boolean;
  response_headers?: Record<string, string>;
  response_body?: string;
  response_body_truncated?: boolean;
}

/** Delivery state of a webhook event. */
export type EventStatus = 'pending' | 'delivered' | 'failed';

/** One attempt to deliver a webhook event. */
export interface EventAttempt {
  attempt: number;
  /** `auto` for the queue, `retry` for a replay. */
  trigger: 'auto' | 'retry';
  /** 0 when no HTTP answer came back. */
  status_code: number;
  error?: string;
  duration_ms: number;
  created_at: string;
}

/** One webhook event Robase sent. Returned by `events.list` and `events.get`. */
export interface EventDelivery {
  /** The `X-Robase-Delivery-Id` value. */
  id: string;
  /** The event type, for example `sms.delivered`. */
  type: string;
  status: EventStatus;
  /** The last HTTP status of the endpoint. */
  status_code?: number;
  url: string;
  attempt_count: number;
  last_error?: string;
  created_at: string;
  completed_at?: string;
  // The fields below are returned by `events.get` only.
  /** The body Robase signed. */
  request_body?: string;
  /** The `X-Robase-Signature` value. */
  signature?: string;
  /** The answer of the endpoint. */
  response_body?: string;
  attempts?: EventAttempt[];
}
