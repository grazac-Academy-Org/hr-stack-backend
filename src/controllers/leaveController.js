const prisma = require("../config/prisma");
const { AppError } = require("../middleware/errorHandler");
const { countWorkingDays, countWorkingDaysInYear, endOfDay } = require("../utils/leaveDates");

const employeeSelect = {
  id: true,
  fullName: true,
  employeeCode: true,
  department: true,
  jobTitle: true,
};

const leaveInclude = {
  employee: { select: employeeSelect },
  reviewedBy: { select: { id: true, email: true } },
};

function roundDays(days) {
  return Math.round(days * 100) / 100;
}

async function lockWorkspace(tx, workspaceId) {
  await tx.$queryRaw`
    SELECT "id" FROM "Workspace" WHERE "id" = ${workspaceId} FOR UPDATE
  `;
}

async function findEmployeeForUser(tx, workspaceId, userId) {
  const employees = await tx.employee.findMany({
    where: { workspaceId, userId },
    select: employeeSelect,
    take: 2,
  });

  if (employees.length === 0) {
    throw new AppError("No employee profile is linked to this account", 404, "EMPLOYEE_NOT_FOUND");
  }
  if (employees.length > 1) {
    throw new AppError("More than one employee profile is linked to this account", 409, "AMBIGUOUS_EMPLOYEE_PROFILE");
  }
  return employees[0];
}

async function getWorkspaceLeaveDays(tx, workspaceId) {
  const workspace = await tx.workspace.findUnique({
    where: { id: workspaceId },
    select: { annualLeaveDays: true },
  });
  if (!workspace) {
    throw new AppError("Workspace not found", 404, "WORKSPACE_NOT_FOUND");
  }
  return workspace.annualLeaveDays;
}

async function getHolidays(tx, workspaceId) {
  return tx.holiday.findMany({
    where: { workspaceId },
    select: { date: true, isRecurring: true },
  });
}

async function getYearUsage(tx, workspaceId, employeeId, year, holidays) {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = endOfDay(new Date(Date.UTC(year, 11, 31)));
  const requests = await tx.leaveRequest.findMany({
    where: {
      workspaceId,
      employeeId,
      status: { in: ["PENDING", "APPROVED"] },
      startDate: { lte: yearEnd },
      endDate: { gte: yearStart },
    },
    select: { startDate: true, endDate: true, status: true },
  });

  return requests.reduce(
    (usage, request) => {
      const days = countWorkingDaysInYear(request.startDate, request.endDate, year, holidays);
      if (request.status === "APPROVED") {
        usage.approvedDays += days;
      } else {
        usage.pendingDays += days;
      }
      return usage;
    },
    { approvedDays: 0, pendingDays: 0 }
  );
}

async function createLeaveRequest(req, res, next) {
  try {
    const { workspaceId, userId } = req.tenant;
    const { startDate, endDate, reason } = req.validatedBody;

    const created = await prisma.withTenant(workspaceId, async (tx) => {
      await lockWorkspace(tx, workspaceId);
      const employee = await findEmployeeForUser(tx, workspaceId, userId);
      const holidays = await getHolidays(tx, workspaceId);
      const days = countWorkingDays(startDate, endDate, holidays);
      if (days === 0) {
        throw new AppError("The requested period contains no working days", 400, "NO_WORKING_DAYS");
      }

      const overlap = await tx.leaveRequest.findFirst({
        where: {
          workspaceId,
          employeeId: employee.id,
          status: { in: ["PENDING", "APPROVED"] },
          startDate: { lte: endOfDay(endDate) },
          endDate: { gte: startDate },
        },
        select: { id: true },
      });
      if (overlap) {
        throw new AppError("This request overlaps an existing pending or approved leave request", 409, "LEAVE_REQUEST_OVERLAP");
      }

      const entitlement = await getWorkspaceLeaveDays(tx, workspaceId);
      const firstYear = startDate.getUTCFullYear();
      const lastYear = endDate.getUTCFullYear();
      for (let year = firstYear; year <= lastYear; year += 1) {
        const usage = await getYearUsage(tx, workspaceId, employee.id, year, holidays);
        const requestedDays = countWorkingDaysInYear(startDate, endDate, year, holidays);
        if (usage.approvedDays + usage.pendingDays + requestedDays > entitlement) {
          throw new AppError(
            `This request exceeds the ${year} leave entitlement`,
            409,
            "LEAVE_BALANCE_EXCEEDED",
            {
              year,
              entitlementDays: entitlement,
              approvedDays: usage.approvedDays,
              pendingDays: usage.pendingDays,
              requestedDays,
            }
          );
        }
      }

      return tx.leaveRequest.create({
        data: {
          workspaceId,
          employeeId: employee.id,
          startDate,
          endDate,
          days,
          reason,
        },
        include: leaveInclude,
      });
    });

    return res.status(201).json({
      success: true,
      message: "Leave request submitted successfully",
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

async function listLeaveRequests(req, res, next) {
  try {
    const { workspaceId, userId, role } = req.tenant;
    const { status, from, to } = req.validatedQuery;
    const leaves = await prisma.withTenant(workspaceId, async (tx) => {
      const where = { workspaceId };
      if (status) where.status = status;
      if (to) where.startDate = { lte: to };
      if (from) where.endDate = { gte: from };
      if (role === "EMPLOYEE") {
        const employee = await findEmployeeForUser(tx, workspaceId, userId);
        where.employeeId = employee.id;
      }

      return tx.leaveRequest.findMany({
        where,
        include: leaveInclude,
        orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
      });
    });

    return res.status(200).json({ success: true, count: leaves.length, data: leaves });
  } catch (error) {
    return next(error);
  }
}

async function getLeaveBalance(req, res, next) {
  try {
    const { workspaceId, userId, role } = req.tenant;
    const { year, employeeId } = req.validatedQuery;
    const balance = await prisma.withTenant(workspaceId, async (tx) => {
      let employee;
      if (role === "EMPLOYEE") {
        employee = await findEmployeeForUser(tx, workspaceId, userId);
        if (employeeId && employeeId !== employee.id) {
          throw new AppError("You can only view your own leave balance", 403, "FORBIDDEN");
        }
      } else if (employeeId) {
        employee = await tx.employee.findFirst({
          where: { id: employeeId, workspaceId },
          select: employeeSelect,
        });
        if (!employee) {
          throw new AppError("Employee not found in this workspace", 404, "EMPLOYEE_NOT_FOUND");
        }
      } else {
        employee = await findEmployeeForUser(tx, workspaceId, userId);
      }

      const [entitlementDays, holidays] = await Promise.all([
        getWorkspaceLeaveDays(tx, workspaceId),
        getHolidays(tx, workspaceId),
      ]);
      const usage = await getYearUsage(tx, workspaceId, employee.id, year, holidays);
      const remainingDays = Math.max(0, entitlementDays - usage.approvedDays);

      return {
        employee,
        year,
        entitlementDays,
        approvedDays: roundDays(usage.approvedDays),
        pendingDays: roundDays(usage.pendingDays),
        remainingDays: roundDays(remainingDays),
        availableAfterPendingDays: roundDays(Math.max(0, remainingDays - usage.pendingDays)),
      };
    });

    return res.status(200).json({ success: true, data: balance });
  } catch (error) {
    return next(error);
  }
}

async function reviewLeaveRequest(req, res, next, status, rejectionReason = null) {
  try {
    const { workspaceId, userId } = req.tenant;
    const { id } = req.params;
    const updated = await prisma.withTenant(workspaceId, async (tx) => {
      await lockWorkspace(tx, workspaceId);
      const existing = await tx.leaveRequest.findFirst({
        where: { id, workspaceId },
        select: { id: true, status: true },
      });
      if (!existing) {
        throw new AppError("Leave request not found in this workspace", 404, "LEAVE_REQUEST_NOT_FOUND");
      }
      if (existing.status !== "PENDING") {
        throw new AppError("Only pending leave requests can be reviewed", 409, "LEAVE_REQUEST_NOT_PENDING");
      }

      const result = await tx.leaveRequest.updateMany({
        where: { id, workspaceId, status: "PENDING" },
        data: {
          status,
          rejectionReason,
          reviewedAt: new Date(),
          reviewedById: userId,
        },
      });
      if (result.count !== 1) {
        throw new AppError("Leave request has already been reviewed", 409, "LEAVE_REQUEST_NOT_PENDING");
      }

      return tx.leaveRequest.findUnique({
        where: { id },
        include: leaveInclude,
      });
    });

    return res.status(200).json({
      success: true,
      message: status === "APPROVED" ? "Leave request approved" : "Leave request rejected",
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

function approveLeaveRequest(req, res, next) {
  return reviewLeaveRequest(req, res, next, "APPROVED");
}

function rejectLeaveRequest(req, res, next) {
  return reviewLeaveRequest(req, res, next, "REJECTED", req.validatedBody.reason);
}

async function getLeaveCalendar(req, res, next) {
  try {
    const { workspaceId } = req.tenant;
    const { from, to } = req.validatedQuery;
    const calendar = await prisma.withTenant(workspaceId, (tx) =>
      tx.leaveRequest.findMany({
        where: {
          workspaceId,
          status: "APPROVED",
          startDate: { lte: to },
          endDate: { gte: from },
        },
        select: {
          id: true,
          startDate: true,
          endDate: true,
          days: true,
          employee: { select: employeeSelect },
        },
        orderBy: [{ startDate: "asc" }, { employee: { fullName: "asc" } }],
      })
    );

    return res.status(200).json({ success: true, count: calendar.length, data: calendar });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createLeaveRequest,
  listLeaveRequests,
  getLeaveBalance,
  approveLeaveRequest,
  rejectLeaveRequest,
  getLeaveCalendar,
};
