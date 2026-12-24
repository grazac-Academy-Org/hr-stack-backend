const DAY_IN_MS = 24 * 60 * 60 * 1000;

function endOfDay(date) {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999)
  );
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function holidayKeys(holidays) {
  const exact = new Set();
  const recurring = new Set();

  for (const holiday of holidays) {
    const key = dateKey(holiday.date);
    if (holiday.isRecurring) {
      recurring.add(key.slice(5));
    } else {
      exact.add(key);
    }
  }

  return { exact, recurring };
}

function countWorkingDays(startDate, endDate, holidays = []) {
  const { exact, recurring } = holidayKeys(holidays);
  let count = 0;

  for (
    let day = Date.UTC(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth(),
      startDate.getUTCDate()
    );
    day <= endDate.getTime();
    day += DAY_IN_MS
  ) {
    const date = new Date(day);
    const weekday = date.getUTCDay();
    const key = dateKey(date);

    if (
      weekday !== 0 &&
      weekday !== 6 &&
      !exact.has(key) &&
      !recurring.has(key.slice(5))
    ) {
      count += 1;
    }
  }

  return count;
}

function countWorkingDaysInYear(startDate, endDate, year, holidays = []) {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year, 11, 31));
  const clippedStart = new Date(Math.max(startDate.getTime(), yearStart.getTime()));
  const clippedEnd = new Date(Math.min(endDate.getTime(), yearEnd.getTime()));

  if (clippedStart > clippedEnd) {
    return 0;
  }

  return countWorkingDays(clippedStart, clippedEnd, holidays);
}

module.exports = {
  countWorkingDays,
  countWorkingDaysInYear,
  endOfDay,
};
