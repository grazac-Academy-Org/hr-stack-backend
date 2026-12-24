const { AppError } = require("../middleware/errorHandler");
const { endOfDay } = require("../utils/leaveDates");

const LEAVE_STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"];
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_LEAVE_REQUEST_DAYS = 366;

function parseDateOnly(value) {
  if (typeof value !== "string" || !DATE_ONLY_PATTERN.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString().slice(0, 10) === value ? date : null;
}

function invalid(message, field) {
  throw new AppError(message, 400, "VALIDATION_ERROR", [{ field, message }]);
}

function validateCreateLeaveRequest(req, _res, next) {
  try {
    const { startDate, endDate, reason } = req.body || {};
    const parsedStart = parseDateOnly(startDate);
    const parsedEnd = parseDateOnly(endDate);

    if (!parsedStart) {
      invalid("startDate must be a valid YYYY-MM-DD date", "startDate");
    }
    if (!parsedEnd) {
      invalid("endDate must be a valid YYYY-MM-DD date", "endDate");
    }
    if (parsedEnd < parsedStart) {
      invalid("endDate must be on or after startDate", "endDate");
    }
    if (
      parsedStart.getUTCFullYear() < 2000 ||
      parsedEnd.getUTCFullYear() > 2100 ||
      (parsedEnd - parsedStart) / (24 * 60 * 60 * 1000) + 1 > MAX_LEAVE_REQUEST_DAYS
    ) {
      invalid("Leave dates must be between 2000 and 2100 and span no more than 366 days", "endDate");
    }
    if (reason !== undefined && (typeof reason !== "string" || reason.length > 1000)) {
      invalid("reason must be a string of at most 1000 characters", "reason");
    }

    req.validatedBody = {
      startDate: parsedStart,
      endDate: parsedEnd,
      reason: typeof reason === "string" ? reason.trim() || null : null,
    };
    return next();
  } catch (error) {
    return next(error);
  }
}

function validateListLeaveRequests(req, _res, next) {
  const { status, from, to } = req.query;

  if (status !== undefined && !LEAVE_STATUSES.includes(status)) {
    return next(new AppError("Invalid leave status", 400, "VALIDATION_ERROR"));
  }

  const parsedFrom = from === undefined ? undefined : parseDateOnly(from);
  const parsedTo = to === undefined ? undefined : parseDateOnly(to);

  if ((from !== undefined && !parsedFrom) || (to !== undefined && !parsedTo)) {
    return next(new AppError("from and to must be valid YYYY-MM-DD dates", 400, "VALIDATION_ERROR"));
  }
  if (parsedFrom && parsedTo && parsedFrom > parsedTo) {
    return next(new AppError("from must be on or before to", 400, "VALIDATION_ERROR"));
  }

  req.validatedQuery = { status, from: parsedFrom, to: parsedTo ? endOfDay(parsedTo) : undefined };
  return next();
}

function validateLeaveBalanceQuery(req, _res, next) {
  const year = req.query.year === undefined ? new Date().getUTCFullYear() : Number(req.query.year);
  const { employeeId } = req.query;

  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    return next(new AppError("year must be an integer from 2000 to 2100", 400, "VALIDATION_ERROR"));
  }
  if (employeeId !== undefined && !UUID_PATTERN.test(employeeId)) {
    return next(new AppError("employeeId must be a valid UUID", 400, "VALIDATION_ERROR"));
  }

  req.validatedQuery = { year, employeeId };
  return next();
}

function validateLeaveCalendarQuery(req, _res, next) {
  const { from, to, year } = req.query;

  if ((from === undefined) !== (to === undefined)) {
    return next(new AppError("Both from and to are required for a date range", 400, "VALIDATION_ERROR"));
  }

  if (from !== undefined) {
    const parsedFrom = parseDateOnly(from);
    const parsedTo = parseDateOnly(to);
    if (!parsedFrom || !parsedTo || parsedFrom > parsedTo) {
      return next(new AppError("from and to must be valid dates with from on or before to", 400, "VALIDATION_ERROR"));
    }
    if (year !== undefined) {
      return next(new AppError("Use either year or from/to, not both", 400, "VALIDATION_ERROR"));
    }
    req.validatedQuery = { from: parsedFrom, to: endOfDay(parsedTo) };
    return next();
  }

  const parsedYear = year === undefined ? new Date().getUTCFullYear() : Number(year);
  if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
    return next(new AppError("year must be an integer from 2000 to 2100", 400, "VALIDATION_ERROR"));
  }
  req.validatedQuery = {
    from: new Date(Date.UTC(parsedYear, 0, 1)),
    to: endOfDay(new Date(Date.UTC(parsedYear, 11, 31))),
  };
  return next();
}

function validateLeaveIdParam(req, _res, next) {
  if (!UUID_PATTERN.test(req.params.id)) {
    return next(new AppError("Invalid leave request ID", 400, "VALIDATION_ERROR"));
  }
  return next();
}

function validateRejectLeaveRequest(req, _res, next) {
  const { reason } = req.body || {};
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 1000) {
    return next(new AppError("A rejection reason of at most 1000 characters is required", 400, "VALIDATION_ERROR"));
  }

  req.validatedBody = { reason: reason.trim() };
  return next();
}

module.exports = {
  validateCreateLeaveRequest,
  validateListLeaveRequests,
  validateLeaveBalanceQuery,
  validateLeaveCalendarQuery,
  validateLeaveIdParam,
  validateRejectLeaveRequest,
  parseDateOnly,
};
