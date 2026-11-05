import { describe, expect, it } from "vitest";
import { likePattern } from "../src/services/search.js";

describe("likePattern", () => {
  it("envolve o texto em % e escapa os curingas do ILIKE", () => {
    expect(likePattern("mercado")).toBe("%mercado%");
    expect(likePattern("50%")).toBe("%50\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
    expect(likePattern("c\\d")).toBe("%c\\\\d%");
  });
});
