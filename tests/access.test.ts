import { describe, expect, test } from "vitest";
import { portalFor } from "@/config/portals";
import { testAccess } from "@/core/test-access";
import { TEXTS } from "@/i18n/texts";

describe("portal by address", () => {
  const online = { ADMIN_HOSTS: "x-admin.vercel.app", BUSINESS_HOSTS: "x-objekat.vercel.app" };
  test.each([
    ["localhost:3000", {}, "web"], ["business.localhost:3000", {}, "business"], ["ADMIN.localhost:3000", {}, "admin"],
    ["x-admin.vercel.app", online, "admin"], ["x-objekat.vercel.app", online, "business"],
    ["x-admin.vercel.app.evil.com", online, "web"], ["unknown.example", online, "web"],
  ])("%s", (host, env, portal) => expect(portalFor(host, env)).toBe(portal));
  test("no address", () => expect(portalFor(null, {})).toBe("web"));
});

describe("test password", () => {
  const basic = (password: string) => `Basic ${Buffer.from(`test:${password}`).toString("base64")}`;
  const env = { VERCEL: "1", STAGING_PASSWORD: "tajna:čaj" };
  test("online without a password stays closed", () => expect(testAccess(null, { VERCEL: "1" })).toBe("not-configured"));
  test.each(["open", " Open "])("%j opens it for everybody", (STAGING_PASSWORD) => expect(testAccess(null, { VERCEL: "1", STAGING_PASSWORD })).toBe("open"));
  test("an empty one stays closed", () => expect(testAccess(null, { VERCEL: "1", STAGING_PASSWORD: "" })).toBe("not-configured"));
  test("own computer needs none", () => expect(testAccess(null, {})).toBe("open"));
  test("asks", () => expect(testAccess(null, env)).toBe("ask"));
  test("refuses a wrong one", () => expect(testAccess(basic("x"), env)).toBe("ask"));
  test("accepts the right one", () => expect(testAccess(basic("tajna:čaj"), env)).toBe("allowed"));
});

test("every text has both languages", () => {
  for (const [key, both] of Object.entries(TEXTS)) for (const text of both) expect(text.trim(), key).not.toBe("");
});
