import { describe, expect, it } from "vitest";
import { moveItem } from "./move-item";

describe("moveItem", () => {
  it("moves an item to a new index without mutating the input", () => {
    const input = ["a", "b", "c"];
    const result = moveItem(input, 1, 0);

    expect(result).toEqual(["b", "a", "c"]);
    expect(input).toEqual(["a", "b", "c"]);
  });

  it("returns a copy when the move is out of range", () => {
    const input = ["a", "b", "c"];
    const result = moveItem(input, 0, -1);

    expect(result).toEqual(["a", "b", "c"]);
    expect(result).not.toBe(input);
  });
});
