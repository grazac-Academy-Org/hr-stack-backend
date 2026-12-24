const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  validateCreateLeaveRequest,
  validateRejectLeaveRequest,
} = require("../src/validators/leaveValidator");

function runMiddleware(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

describe("leave request validation", () => {
  it("normalizes valid date-only request fields", () => {
    const req = {
      body: {
        startDate: "2026-12-21",
        endDate: "2026-12-22",
        reason: "  Family event  ",
      },
    };

    assert.equal(runMiddleware(validateCreateLeaveRequest, req), undefined);
    assert.equal(req.validatedBody.startDate.toISOString(), "2026-12-21T00:00:00.000Z");
    assert.equal(req.validatedBody.endDate.toISOString(), "2026-12-22T00:00:00.000Z");
    assert.equal(req.validatedBody.reason, "Family event");
  });

  it("rejects impossible request dates with a client error", () => {
    const req = { body: { startDate: "2026-02-31", endDate: "2026-03-02" } };
    const error = runMiddleware(validateCreateLeaveRequest, req);

    assert.equal(error.statusCode, 400);
    assert.equal(error.code, "VALIDATION_ERROR");
  });

  it("rejects request ranges that exceed 366 days", () => {
    const req = { body: { startDate: "2026-01-01", endDate: "2027-01-02" } };
    const error = runMiddleware(validateCreateLeaveRequest, req);

    assert.equal(error.statusCode, 400);
    assert.equal(error.code, "VALIDATION_ERROR");
  });

  it("requires a non-empty rejection reason", () => {
    const error = runMiddleware(validateRejectLeaveRequest, { body: { reason: "  " } });

    assert.equal(error.statusCode, 400);
    assert.equal(error.code, "VALIDATION_ERROR");
  });
});
