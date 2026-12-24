const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { countWorkingDays, countWorkingDaysInYear, endOfDay } = require("../src/utils/leaveDates");
const { parseDateOnly } = require("../src/validators/leaveValidator");

const date = (value) => new Date(`${value}T00:00:00.000Z`);

describe("leave date calculations", () => {
  it("rejects malformed or impossible date-only inputs", () => {
    assert.equal(parseDateOnly("2026-02-29"), null);
    assert.equal(parseDateOnly("2026-13-01"), null);
    assert.equal(parseDateOnly("2026-02-28").toISOString(), "2026-02-28T00:00:00.000Z");
  });

  it("uses inclusive end-of-day bounds for date-only filters", () => {
    assert.equal(endOfDay(date("2026-12-31")).toISOString(), "2026-12-31T23:59:59.999Z");
  });

  it("counts weekdays inclusively and excludes weekends", () => {
    assert.equal(countWorkingDays(date("2026-12-18"), date("2026-12-21")), 2);
  });

  it("excludes exact and recurring workspace holidays", () => {
    const holidays = [
      { date: date("2026-12-21"), isRecurring: false },
      { date: date("2020-12-22"), isRecurring: true },
    ];

    assert.equal(countWorkingDays(date("2026-12-21"), date("2026-12-23"), holidays), 1);
  });

  it("clips requests that cross a calendar year boundary", () => {
    const holidays = [];

    assert.equal(
      countWorkingDaysInYear(date("2026-12-31"), date("2027-01-04"), 2026, holidays),
      1
    );
    assert.equal(
      countWorkingDaysInYear(date("2026-12-31"), date("2027-01-04"), 2027, holidays),
      2
    );
  });
});
