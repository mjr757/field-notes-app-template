/** Every change to the app itself, newest first. Each update adds its own line here, so it goes live with the change it describes.
    Never mention a customer, an amount or anything from your record. */
export interface Change {
  date: string;
  /** The screen it belongs to, or "app" for all of it. */
  on: "career" | "journal" | "people" | "portfolio" | "deals" | "dashboard" | "resume" | "changes" | "guide" | "app";
  kind: "New" | "Changed" | "Fixed" | "Removed";
  /** Work with nothing new to look at: speed, security, backups, calculations, the database. */
  behind?: true;
  title: string;
  what: string;
  /** The pull request number, or the commit. It becomes a link once REPO is set in src/brand.ts. */
  git?: number | string;
}

export const LOG: Change[] = [
  { date: "2027-01-01", on: "app", kind: "New", title: "First version", what: "Career, Journal, People, Portfolio, Deals, Dashboard, Resume, Promotion and the Guide, running on sample data." },
  { date: "2027-01-01", on: "app", kind: "New", behind: true, title: "Database and backups", what: "One migration builds the whole database. A copy is saved every night, and a test proves it can be restored." },
];
