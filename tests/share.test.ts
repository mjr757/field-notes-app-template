import { expect, test, vi } from "vitest";

// The real file is made by the build. The words on these pages don't need its styles.
vi.mock("../.site/share.ts", () => ({ ART: {}, CSS: "", FONTS: {} }));
import share from "../worker/share.tsx";

const open = (path: string) => (share.fetch as unknown as (r: Request, e: unknown, c: unknown) => Promise<Response>)(new Request(`https://portfolio.example.com${path}`), {}, {});

test("the address itself says each page needs its own link", async () => {
  for (const path of ["/", "/?from=somewhere"]) {
    const r = await open(path);
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("Each page here opens with its own link");
  }
});

test("any other wrong address says the page isn't available", async () => {
  for (const path of ["/about", "/0123abc"]) {
    const r = await open(path), body = await r.text();
    expect(r.status).toBe(404);
    expect(body).toContain("This page isn't available");
    expect(body).not.toContain("its own link");
  }
});
