const { logger } = require("../utils/logger");

class AppError extends Error {
  constructor(message, statusCode = 500, code = "INTERNAL_SERVER_ERROR", details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || "INTERNAL_SERVER_ERROR";
  let message = err.message || "Internal Server Error";
  const details = err.details || null;

  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    code = "INVALID_TOKEN";
    message = "Invalid or expired authentication token";
  } else if (err.code === "P2002") {
    statusCode = 409;
    code = "UNIQUE_CONSTRAINT_VIOLATION";
    message = "A record with this unique value already exists";
  } else if (err.code === "P2025") {
    statusCode = 404;
    code = "RECORD_NOT_FOUND";
    message = "Requested record was not found";
  }

  logger.error(message, {
    requestId: req.requestId,
    code,
    statusCode,
    path: req.originalUrl,
  });

  res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(details && { details }),
  });
}

module.exports = { AppError, notFoundHandler, errorHandler };
