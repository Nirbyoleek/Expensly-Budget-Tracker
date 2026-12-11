import { describe, expect, it } from "vitest";
import { fetchAllPages, PAGE_SIZE } from "../paging";

describe("fetchAllPages", () => {
  const table = Array.from({ length: PAGE_SIZE * 2 + 5 }, (_, i) => i);
  const page = (from: number, to: number) => Promise.resolve({ data: table.slice(from, to + 1), error: null });

  it("keeps asking until a page comes back short", async () => {
    expect(await fetchAllPages(page)).toEqual(table);
  });

  it("stops after one request when everything fits", async () => {
    let calls = 0;
    await fetchAllPages((f, t) => { calls++; return Promise.resolve({ data: table.slice(0, 10).slice(f, t + 1), error: null }); });
    expect(calls).toBe(1);
  });

  it("fails loudly instead of returning part of the data", async () => {
    await expect(fetchAllPages(() => Promise.resolve({ data: null, error: { message: "boom" } }), "transactions")).rejects.toThrow("Couldn't load transactions: boom");
  });
});
