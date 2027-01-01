export interface Env {
  DB: Hyperdrive;
  BACKUPS: R2Bucket;
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  ALLOWED_EMAIL?: string;
  LOCAL_DEV?: string;
  /** Cloudflare Email Routing. It only sends to an address you have verified there. */
  MAIL?: SendEmail;
  /** The address reminders come from, on a domain with Email Routing. */
  MAIL_FROM?: string;
  /** This app's own address, for the link in a reminder. */
  APP_URL?: string;
  /** Your time zone, such as "America/New_York". It decides when 5am is. UTC when it's missing. */
  TIME_ZONE?: string;
  /** Cloudflare's browser, which turns the portfolio into a PDF. */
  BROWSER?: BrowserRun;
  /** Where portfolio links open. Empty until the public site exists. */
  SHARE_URL?: string;
}
