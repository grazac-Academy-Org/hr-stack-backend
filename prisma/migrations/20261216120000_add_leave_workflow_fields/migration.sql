ALTER TABLE "Workspace"
ADD COLUMN "annualLeaveDays" DOUBLE PRECISION NOT NULL DEFAULT 7;

ALTER TABLE "LeaveRequest"
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "reviewedById" TEXT;

CREATE INDEX "LeaveRequest_workspaceId_startDate_endDate_idx"
ON "LeaveRequest"("workspaceId", "startDate", "endDate");

ALTER TABLE "LeaveRequest"
ADD CONSTRAINT "LeaveRequest_reviewedById_fkey"
FOREIGN KEY ("reviewedById") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
