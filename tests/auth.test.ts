import { generateKeyPair, SignJWT } from "jose";
import { beforeAll, expect, test } from "vitest";
import { isAllowed, isSameSite } from "../worker/auth.ts";
import type { Env } from "../worker/env.ts";

const env = { TEAM_DOMAIN: "https://team.example.com", POLICY_AUD: "aud-1", ALLOWED_EMAIL: "owner@example.com" } as Env;
let good: CryptoKeyPair, other: CryptoKeyPair;
beforeAll(async () => { good = (await generateKeyPair("RS256")) as CryptoKeyPair; other = (await generateKeyPair("RS256")) as CryptoKeyPair; });

const token = (o: { email?: string; aud?: string; iss?: string; exp?: string; key?: CryptoKey } = {}) =>
  new SignJWT({ email: o.email ?? "owner@example.com" }).setProtectedHeader({ alg: "RS256" }).setIssuer(o.iss ?? env.TEAM_DOMAIN!)
    .setAudience(o.aud ?? "aud-1").setIssuedAt().setExpirationTime(o.exp ?? "5m").sign(o.key ?? good.privateKey);
const ask = (jwt?: string, e: Env = env, url = "https://notes.example.com/") =>
  isAllowed(new Request(url, { headers: jwt ? { "Cf-Access-Jwt-Assertion": jwt } : {} }), e, async () => good.publicKey);

test("lets the owner in", async () => expect(await ask(await token())).toBe(true));
test("ignores letter case in the email", async () => expect(await ask(await token({ email: "Owner@Example.com" }))).toBe(true));
test("refuses a missing token", async () => expect(await ask()).toBe(false));
test("refuses nonsense", async () => expect(await ask("a.b.c")).toBe(false));
test("refuses a forged token", async () => expect(await ask(await token({ key: other.privateKey }))).toBe(false));
test("refuses an expired token", async () => expect(await ask(await token({ exp: "-1m" }))).toBe(false));
test("refuses another person", async () => expect(await ask(await token({ email: "else@example.com" }))).toBe(false));
test("refuses another app's token", async () => expect(await ask(await token({ aud: "aud-2" }))).toBe(false));
test("refuses another team's token", async () => expect(await ask(await token({ iss: "https://evil.example.com" }))).toBe(false));
test("refuses everyone when settings are missing", async () => expect(await ask(await token(), {} as Env)).toBe(false));
test("the local shortcut never works on a real address", async () => {
  expect(await ask(undefined, { LOCAL_DEV: "yes" } as Env)).toBe(false);
  expect(await ask(undefined, { LOCAL_DEV: "yes" } as Env, "http://localhost:5173/")).toBe(true);
});
test("changes must come from the app itself", () => {
  const r = (method: string, origin?: string) => new Request("https://notes.example.com/api/notes", { method, headers: origin ? { Origin: origin } : {} });
  expect(isSameSite(r("GET"))).toBe(true);
  expect(isSameSite(r("POST", "https://notes.example.com"))).toBe(true);
  expect(isSameSite(r("POST", "https://evil.example.com"))).toBe(false);
  expect(isSameSite(r("DELETE"))).toBe(false);
});
