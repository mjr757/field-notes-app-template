import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { SCREENS } from "../src/shell/Nav.tsx";
test.each([...SCREENS.map((s) => s.id), "stored", "behind"])("the Guide has a page for %s", (id) =>
  expect(existsSync(new URL(`../docs/guide/${id}.md`, import.meta.url))).toBe(true));
