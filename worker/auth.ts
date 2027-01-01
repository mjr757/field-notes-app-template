import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { Env } from "./env.ts";

// Cloudflare Access sits in front of the app and signs a token for each request. Verify it here too,
// so a mistake in the Access settings still can't let anyone else in.
let keys: { domain: string; get: JWTVerifyGetKey } | undefined;
const keysFor = (domain: string) => {
  if (keys?.domain !== domain) keys = { domain, get: createRemoteJWKSet(new URL(`${domain}/cdn-cgi/access/certs`)) };
  return keys.get;
};

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** True only for the owner. Anything missing, wrong or unexpected is a no. */
export async function isAllowed(request: Request, env: Env, getKey?: JWTVerifyGetKey): Promise<boolean> {
  if (env.LOCAL_DEV === "yes" && LOCAL.has(new URL(request.url).hostname)) return true;
  if (!env.TEAM_DOMAIN || !env.POLICY_AUD || !env.ALLOWED_EMAIL) return false;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, getKey ?? keysFor(env.TEAM_DOMAIN), {
      issuer: env.TEAM_DOMAIN, audience: env.POLICY_AUD, algorithms: ["RS256"], requiredClaims: ["exp", "email"],
    });
    return String(payload.email).toLowerCase() === env.ALLOWED_EMAIL.toLowerCase();
  } catch {
    return false;
  }
}

/** A change must come from the app's own pages, not from another website using the owner's sign-in. */
export const isSameSite = (request: Request) =>
  request.method === "GET" || request.method === "HEAD" || request.headers.get("Origin") === new URL(request.url).origin;
