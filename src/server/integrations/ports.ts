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

export type OutboundMessage = {
  /** E.164 number of a learner who has opted in to this channel */
  to: string;
  text: string;
  /** our idempotency key — the adapter must not send twice for the same key */
  messageKey: string;
  purpose: "otp" | "account_link" | "revision_reminder" | "learning_turn" | "transactional";
};

export type SendResult = { messageKey: string; providerMessageId?: string; accepted: boolean; error?: string };

export type InboundMessage = {
  channel: "sms" | "whatsapp";
  providerMessageId: string;
  from: string;
  text: string;
  receivedAt: Date;
};

export interface MessagingChannel {
  readonly id: string;
  readonly channel: "sms" | "whatsapp";
  /** max characters per message segment the channel supports, for formatting lessons */
  readonly maxTextLength: number;
  send(msg: OutboundMessage): Promise<SendResult>;
  /** verify signature + normalise; return null for non-message events (delivery receipts etc.) */
  parseInbound?(req: Request): Promise<InboundMessage[] | null>;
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
