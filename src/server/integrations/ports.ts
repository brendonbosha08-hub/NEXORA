/**
 * NEXORA Integration Adapter Layer — provider-neutral ports.
 *
 * The learning engine (src/server/learning) never imports a provider. It depends only on these
 * interfaces, obtained from the registry, and must keep working when every integration is disabled.
 *
 * Rules (see docs/ECOSYSTEM_INTEGRATION.md):
 *  - Adapters call documented, officially provided APIs only. No scraping, no unofficial SDKs as
 *    the source of truth, no assumed private access.
 *  - Credentials are read server-side from environment variables; nothing here is client-safe.
 *  - Every adapter is individually switchable and defaults to disabled.
 *  - Provider output is untrusted input: validate it before it touches learner records.
 */

export type IntegrationKind = "payments" | "messaging" | "ai_model" | "learning_platform";

export type IntegrationMode = "disabled" | "sandbox" | "live";

export type IntegrationStatus = {
  id: string;
  kind: IntegrationKind;
  mode: IntegrationMode;
  /** true only when mode != disabled AND every required credential is present */
  ready: boolean;
  /** why it isn't ready — never contains secret values */
  reason?: string;
};

/** Thrown when a caller tries to use an integration that is disabled or not configured. */
export class IntegrationUnavailableError extends Error {
  constructor(
    public integrationId: string,
    reason: string,
  ) {
    super(`Integration "${integrationId}" is unavailable: ${reason}`);
  }
}

/** A webhook whose signature does not verify. Respond 401 and do not process it. */
export class InvalidSignatureError extends Error {
  constructor(public integrationId: string) {
    super(`Invalid webhook signature for "${integrationId}"`);
  }
}

/* ───────────────────────── Payments (e.g. EcoCash, future) ───────────────────────── */

export type Money = { amountMinor: number; currency: "USD" | "ZWG" };

export type PaymentRequest = {
  /** NEXORA-generated, unique per attempt — the idempotency key sent to the provider */
  reference: string;
  /** NEXORA's internal payer (user or institution) — never the phone number */
  payerAccountId: string;
  /** the wallet/MSISDN the payer chose for this payment, collected at payment time only */
  payerWallet: string;
  amount: Money;
  description: string;
};

export type PaymentState = "pending" | "succeeded" | "failed" | "cancelled" | "unknown";

export type PaymentResult = { reference: string; providerReference?: string; state: PaymentState; raw?: unknown };

export interface PaymentProvider {
  readonly id: string;
  initiate(req: PaymentRequest): Promise<PaymentResult>;
  /** authoritative status lookup — never trust a callback body alone */
  lookup(reference: string): Promise<PaymentResult>;
  refund?(reference: string, amount: Money, reason: string): Promise<PaymentResult>;
  /** verify and normalise an inbound provider notification (signature/secret checked inside) */
  parseNotification?(req: Request): Promise<PaymentResult | null>;
}

/* ───────────────────────── Messaging (SMS/A2P, WhatsApp) ───────────────────────── */

export type Recipient = {
  /** E.164 phone number, when the channel provides one */
  phone?: string;
  /** provider-scoped user id (e.g. WhatsApp business-scoped user ID) when no phone number is available */
  providerUserId?: string;
};

export type QuickReply = { id: string; title: string };

/** A tap-to-choose menu (WhatsApp list message); channels without menus render it as text. */
export type ChoiceList = { button: string; sections: { title: string; rows: { id: string; title: string; description?: string }[] }[] };

/** A provider's delivery receipt for a message we sent. */
export type DeliveryStatus = {
  providerMessageId: string;
  status: "sent" | "delivered" | "read" | "failed";
  at: Date;
  errorCode?: number;
  errorTitle?: string;
};

export type OutboundMessage = {
  /** a learner who has opted in to this channel */
  to: Recipient;
  text: string;
  /** optional tap-to-reply choices; channels without buttons render them as text */
  quickReplies?: QuickReply[];
  /** optional menu; takes the place of quickReplies when both are given */
  list?: ChoiceList;
  /** our idempotency key — the adapter must not send twice for the same key */
  messageKey: string;
  purpose: "otp" | "account_link" | "revision_reminder" | "learning_turn" | "transactional";
};

export type SendResult = {
  messageKey: string;
  providerMessageId?: string;
  /** every provider message id, when one outbound message was sent as several parts */
  providerMessageIds?: string[];
  accepted: boolean;
  error?: string;
};

export type InboundMessage = {
  channel: "sms" | "whatsapp";
  providerMessageId: string;
  /** sender's phone number, when the provider shares it */
  from?: string;
  /** sender's provider-scoped id (WhatsApp BSUID), when the provider shares it */
  fromProviderUserId?: string;
  /** typed text, or the title of a tapped quick reply */
  text: string;
  /** id of a tapped quick reply, if any */
  replyId?: string;
  /** message types we don't handle (images, voice notes…) arrive with kind "unsupported" */
  kind: "text" | "reply" | "unsupported";
  receivedAt: Date;
};

export interface MessagingChannel {
  readonly id: string;
  readonly channel: "sms" | "whatsapp";
  /** max characters per message segment the channel supports, for formatting lessons */
  readonly maxTextLength: number;
  send(msg: OutboundMessage): Promise<SendResult>;
  /**
   * Verify the provider signature over the raw body and normalise. Throws InvalidSignatureError when
   * the signature is wrong; returns [] for events that carry no learner message (delivery receipts…).
   */
  parseInbound?(rawBody: string, headers: Headers, requestUrl?: string): InboundMessage[];
  /** delivery receipts in an ALREADY VERIFIED payload (call parseInbound first) */
  parseStatuses?(json: unknown): DeliveryStatus[];
}

/* ───────────────────────── AI models (CAIMEX primary; others only if documented) ───────────────────────── */

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type StructuredRequest = {
  purpose: string;
  messages: ChatMessage[];
  /** JSON schema the response must satisfy; the caller re-validates with zod */
  jsonSchema: Record<string, unknown>;
  maxOutputTokens: number;
  timeoutMs: number;
};

export type StructuredResponse = {
  json: unknown;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
  latencyMs: number;
};

export interface AiModelProvider {
  readonly id: string;
  generateStructured(req: StructuredRequest): Promise<StructuredResponse>;
  embed?(texts: string[]): Promise<number[][]>;
}

/* ───────────────────────── Learning platforms (e.g. Akello — partnership only) ───────────────────────── */

/**
 * Neutral interoperability: content and progress exchange in open formats rather than a private
 * coupling. Only implemented against an API the partner documents and authorises us to use.
 */
export type ProgressStatement = {
  learnerRef: string; // pseudonymous partner-side reference agreed in the data-sharing terms
  objectiveCode: string;
  masteryState: string;
  evidenceCount: number;
  occurredAt: Date;
};

export interface LearningPlatformPartner {
  readonly id: string;
  /** deep link a learner can follow to related partner material, if the partner publishes one */
  relatedResourceUrl?(objectiveCode: string): Promise<string | null>;
  /** share progress only with explicit learner (and guardian) consent */
  exportProgress?(statements: ProgressStatement[]): Promise<{ accepted: number }>;
}

export type PortByKind = {
  payments: PaymentProvider;
  messaging: MessagingChannel;
  ai_model: AiModelProvider;
  learning_platform: LearningPlatformPartner;
};
