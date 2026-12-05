import type { IntegrationKind } from "./ports";

/**
 * What NEXORA knows about each candidate provider. `access` records what is publicly documented
 * versus what needs an agreement. Nothing here implies a partnership or affiliation.
 * An integration can only be enabled once `access` is "confirmed" for the account NEXORA holds.
 */
export type ProviderDescriptor = {
  id: string;
  kind: IntegrationKind;
  name: string;
  /** prefix for env vars: <PREFIX>_MODE and credentials */
  envPrefix: string;
  /** credentials required server-side before the adapter may run (names only) */
  requiredEnv: string[];
  /** each group needs at least one of its variables (e.g. a signing secret OR a fallback key) */
  requiredOneOf?: string[][];
  access:
    | "confirmed" // NEXORA holds an account and has read the official docs for it
    | "documented_unconfirmed" // official docs exist; NEXORA has no approved account yet
    | "agreement_required" // no public API; requires a commercial/partnership agreement
    | "not_available"; // no documented integration surface is known
  officialSource?: string;
  notes: string;
  /** an adapter implementation exists in the codebase */
  implemented: boolean;
};

export const PROVIDERS: ProviderDescriptor[] = [
  {
    id: "ecocash",
    kind: "payments",
    name: "EcoCash Open API",
    envPrefix: "ECOCASH",
    requiredEnv: ["ECOCASH_API_KEY", "ECOCASH_MERCHANT_CODE", "ECOCASH_BASE_URL"],
    access: "documented_unconfirmed",
    officialSource: "https://developers.ecocash.co.zw/",
    notes:
      "Developer portal with sandbox and merchant onboarding. Endpoint paths and callback behaviour must be taken from the portal after onboarding — community SDKs disagree and are not a source of truth.",
    implemented: false,
  },
  {
    id: "econet_a2p_sms",
    kind: "messaging",
    name: "Econet A2P / Bulk SMS",
    envPrefix: "ECONET_A2P",
    requiredEnv: ["ECONET_A2P_API_KEY", "ECONET_A2P_SENDER_ID", "ECONET_A2P_BASE_URL"],
    access: "agreement_required",
    officialSource: "https://www.econet.co.zw/a2p/",
    notes:
      "Econet advertises A2P SMS with API integration; API docs, sender-ID approval and pricing come with an enterprise agreement. Reaches Econet subscribers only — a multi-network route is needed for NetOne/Telecel learners.",
    implemented: false,
  },
  {
    id: "sms_aggregator",
    kind: "messaging",
    name: "Licensed multi-network SMS aggregator (to be selected)",
    envPrefix: "SMS_AGGREGATOR",
    requiredEnv: ["SMS_AGGREGATOR_API_KEY", "SMS_AGGREGATOR_BASE_URL"],
    access: "documented_unconfirmed",
    notes: "Optional route reaching Econet, NetOne and Telecel numbers. Choose a provider with public API docs and sender-ID registration.",
    implemented: false,
  },
  {
    id: "whatsapp_cloud",
    kind: "messaging",
    name: "Meta WhatsApp Cloud API",
    envPrefix: "WHATSAPP",
    requiredEnv: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_VERIFY_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ID_HASH_KEY"],
    // Webhooks are authenticated by Meta's signature (App Secret). In sandbox only, a secret key in
    // the callback URL is accepted instead; live mode always requires the App Secret.
    requiredOneOf: [["WHATSAPP_APP_SECRET", "WHATSAPP_WEBHOOK_URL_KEY"]],
    access: "confirmed",
    officialSource: "https://developers.facebook.com/documentation/business-messaging/whatsapp/overview",
    notes:
      "Self-serve Meta developer access; adapter built from the official Cloud API docs (Nov 2026). Sandbox = Meta's test business number (a handful of pre-registered recipients). Live use needs Meta business verification and a registered number. Network-independent: works on any mobile network with data.",
    implemented: true,
  },
  {
    id: "caimex",
    kind: "ai_model",
    name: "CAIMEX",
    envPrefix: "CAIMEX",
    requiredEnv: ["CAIMEX_API_KEY", "CAIMEX_BASE_URL", "CAIMEX_CHAT_MODEL"],
    access: "documented_unconfirmed",
    officialSource: "https://api.caimex.ai/",
    notes: "Primary AI gateway per the blueprint (Phase 5).",
    implemented: false,
  },
  {
    id: "ecochat",
    kind: "ai_model",
    name: "EcoChat AI (Econet)",
    envPrefix: "ECOCHAT",
    requiredEnv: [],
    access: "not_available",
    notes:
      "Consumer USSD chatbot (*449#). No public developer API is known. Treat as a possible future channel/distribution conversation with Econet, not as a model provider.",
    implemented: false,
  },
  {
    id: "akello",
    kind: "learning_platform",
    name: "Akello SmartLearning (Cassava / Econet-associated)",
    envPrefix: "AKELLO",
    requiredEnv: [],
    access: "agreement_required",
    officialSource: "https://www.akello.co/products/smartlearning",
    notes: "No public API is known. Any integration (deep links, content licensing, progress exchange) requires a partnership agreement.",
    implemented: false,
  },
];
