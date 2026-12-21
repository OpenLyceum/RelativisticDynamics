/**
 * Number formatting shared by every readout. formatSignificant must match the old
 * toPrecision-based output for ordinary values, never print exponent notation, and
 * round the same way in every browser (dot's roundSymmetric, not Number.toPrecision).
 */

import { describe, expect, it } from "vitest";
import { formatSignificant } from "../src/common/view/chartUtils.js";

describe("formatSignificant", () => {
  it("rounds to significant figures and drops trailing zeros", () => {
    expect(formatSignificant(1.23456, 3)).toBe("1.23");
    expect(formatSignificant(7.0, 4)).toBe("7");
    expect(formatSignificant(0.000123456, 2)).toBe("0.00012");
    expect(formatSignificant(-2.5, 3)).toBe("-2.5");
  });

  it("rounds large values to significant figures without exponent notation", () => {
    expect(formatSignificant(12345, 3)).toBe("12300");
    expect(formatSignificant(7071.07, 4)).toBe("7071");
  });

  it("carries into the next decade", () => {
    expect(formatSignificant(9.996, 3)).toBe("10");
    expect(formatSignificant(0.09999, 2)).toBe("0.1");
  });

  it("rounds halves away from zero, symmetrically", () => {
    expect(formatSignificant(1.25, 2)).toBe("1.3");
    expect(formatSignificant(-1.25, 2)).toBe("-1.3");
  });

  it("never prints exponent notation or negative zero", () => {
    expect(formatSignificant(5.55e-17, 3)).toBe("0.0000000000000000555");
    expect(formatSignificant(-1e-30, 3)).toBe("0");
    expect(formatSignificant(0, 3)).toBe("0");
    expect(formatSignificant(-0, 3)).toBe("0");
  });

  it("shows a dash for non-finite input", () => {
    expect(formatSignificant(Number.POSITIVE_INFINITY)).toBe("—");
    expect(formatSignificant(Number.NaN)).toBe("—");
  });
});
