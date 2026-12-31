export { Robase, DEFAULT_BASE_URL, VERSION } from './client.ts';
export type { FetchLike, RequestOptions, RobaseOptions } from './client.ts';

export { OTPResource } from './otp.ts';
export { SMSResource } from './sms.ts';
export { SenderIDsResource } from './sender-ids.ts';
export { DomainsResource, EmailsResource } from './emails.ts';
export type {
  ContentEmailParams,
  Domain,
  DomainRecord,
  DomainStatus,
  Email,
  EmailAttachment,
  EmailFields,
  EmailList,
  EmailStatus,
  EmailTag,
  ListEmailsParams,
  SendEmailParams,
  TemplateEmailParams,
} from './emails.ts';
export {
  BroadcastsResource,
  ContactsResource,
  SegmentsResource,
  TemplatesResource,
} from './audience.ts';
export type {
  Broadcast,
  BroadcastParams,
  BroadcastStatus,
  Contact,
  ContactImport,
  ContactParams,
  ContactProperty,
  CreateBroadcastParams,
  PageParams,
  Segment,
  Template,
  TemplateParams,
  TemplateVariable,
} from './audience.ts';
export { SandboxResource } from './sandbox.ts';
export type { SandboxInboxParams } from './sandbox.ts';
export { EventsResource, RequestsResource } from './developer.ts';
export type { ListEventsParams, ListRequestsParams } from './developer.ts';

export {
  AuthenticationError,
  PermissionError,
  ConflictError,
  ConnectionError,
  InsufficientCreditsError,
  NotFoundError,
  RateLimitError,
  SenderIDError,
  RobaseError,
  ServerError,
  SpamDetectedError,
  ValidationError,
  isRobaseError,
} from './errors.ts';
export type { RobaseErrorType } from './errors.ts';

export { MAX_MESSAGE_LENGTH } from './types.ts';
export type {
  APIRequest,
  EventAttempt,
  EventDelivery,
  EventStatus,
  ListParams,
  Message,
  MessageStatus,
  OTP,
  OTPStatus,
  Page,
  SandboxMessage,
  SenderID,
  SenderNetworkStatus,
  SendOTPEmailParams,
  SendOTPEmailResponse,
  SendOTPParams,
  SendOTPResponse,
  SendSMSParams,
  SendSMSResponse,
  VerifyOTPParams,
  VerifyOTPResponse,
} from './types.ts';

export {
  EVENT_HEADER,
  SIGNATURE_HEADER,
  SignatureVerificationError,
  parseWebhook,
  signWebhookPayload,
  verifyWebhookSignature,
} from './webhook.ts';
export type {
  CreditWebhookData,
  EmailWebhookData,
  OTPWebhookData,
  SMSWebhookData,
  WebhookEvent,
  WebhookPayload,
} from './webhook.ts';

export { Robase as default } from './client.ts';
