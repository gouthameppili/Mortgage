import { describe, expect, it } from "vitest";
import { getTimeBasedGreeting } from "../ApplicantDashboardPage";

describe("getTimeBasedGreeting deterministic boundary tests", () => {
  function makeDate(hours, minutes = 0) {
    const d = new Date(2026, 10, 4, hours, minutes, 0);
    return d;
  }

  it("returns 'Good morning' between 05:00 and 11:59", () => {
    expect(getTimeBasedGreeting(makeDate(5, 0))).toBe("Good morning");
    expect(getTimeBasedGreeting(makeDate(8, 30))).toBe("Good morning");
    expect(getTimeBasedGreeting(makeDate(11, 59))).toBe("Good morning");
  });

  it("returns 'Good afternoon' between 12:00 and 16:59", () => {
    expect(getTimeBasedGreeting(makeDate(12, 0))).toBe("Good afternoon");
    expect(getTimeBasedGreeting(makeDate(14, 15))).toBe("Good afternoon");
    expect(getTimeBasedGreeting(makeDate(16, 59))).toBe("Good afternoon");
  });

  it("returns 'Good evening' from 17:00 through 04:59", () => {
    expect(getTimeBasedGreeting(makeDate(17, 0))).toBe("Good evening");
    expect(getTimeBasedGreeting(makeDate(21, 0))).toBe("Good evening");
    expect(getTimeBasedGreeting(makeDate(23, 59))).toBe("Good evening");
    expect(getTimeBasedGreeting(makeDate(0, 0))).toBe("Good evening");
    expect(getTimeBasedGreeting(makeDate(3, 30))).toBe("Good evening");
    expect(getTimeBasedGreeting(makeDate(4, 59))).toBe("Good evening");
  });
});

