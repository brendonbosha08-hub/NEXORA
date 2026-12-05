import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { PROVIDERS } from "@/server/integrations/catalog";
import { allIntegrationStatuses, getIntegration, integrationStatus, requireIntegration } from "@/server/integrations/registry";
import { IntegrationUnavailableError } from "@/server/integrations/ports";

describe("integration registry", () => {
  it("every integration is disabled by default", () => {
    for (const s of allIntegrationStatuses({})) {
      expect(s.mode).toBe("disabled");
      expect(s.ready).toBe(false);
    }
  });

  it("no adapter is returned while access is unconfirmed, even with a mode and credentials set", () => {
    const env = { ECOCASH_MODE: "live", ECOCASH_API_KEY: "x", ECOCASH_MERCHANT_CODE: "x", ECOCASH_BASE_URL: "x" };
    const ecocash = PROVIDERS.find((p) => p.id === "ecocash")!;
    expect(integrationStatus(ecocash, env)).toMatchObject({ ready: false, reason: expect.stringMatching(/access not confirmed/) });
    expect(getIntegration("payments", undefined, env)).toBeNull();
    expect(() => requireIntegration("payments", "ecocash", env)).toThrow(IntegrationUnavailableError);
  });

  it("integrations are switched independently", () => {
    const statuses = allIntegrationStatuses({ WHATSAPP_MODE: "sandbox" });
    expect(statuses.find((s) => s.id === "whatsapp_cloud")!.mode).toBe("sandbox");
    expect(statuses.filter((s) => s.id !== "whatsapp_cloud").every((s) => s.mode === "disabled")).toBe(true);
  });

  it("an unknown mode value is treated as disabled", () => {
    expect(allIntegrationStatuses({ ECOCASH_MODE: "on" }).find((s) => s.id === "ecocash")!.mode).toBe("disabled");
  });

  it("status reasons never contain credential values", () => {
    const env = { CAIMEX_MODE: "sandbox", CAIMEX_API_KEY: "sk-secret-value" };
    expect(JSON.stringify(allIntegrationStatuses(env))).not.toContain("sk-secret-value");
  });

  it("no provider is marked confirmed or implemented yet (nothing is claimed as live)", () => {
    expect(PROVIDERS.filter((p) => p.access === "confirmed" || p.implemented)).toEqual([]);
  });
});

describe("core independence", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = path.join(dir, f);
      return statSync(p).isDirectory() ? files(p) : [p];
    });

  it("the learning engine does not import any integration", () => {
    for (const f of files(path.resolve("src/server/learning")))
      expect(readFileSync(f, "utf8"), f).not.toMatch(/server\/integrations/);
  });

  it("no client component imports the integration layer", () => {
    for (const f of files(path.resolve("src")).filter((f) => /\.(tsx?|jsx?)$/.test(f))) {
      const src = readFileSync(f, "utf8");
      if (/^["']use client["']/.test(src.trimStart())) expect(src, f).not.toMatch(/server\/integrations/);
    }
  });
});
