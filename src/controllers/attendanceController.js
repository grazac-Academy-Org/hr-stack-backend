const prisma = require("../config/prisma");
const { AppError } = require("../middleware/errorHandler");

async function findEmployee(workspaceId, userId) {
  const employee = await prisma.employee.findFirst({
    where: {
      workspaceId,
      userId,
    },
    select: {
      id: true,
    },
  });

  if (!employee) {
    throw new AppError("Employee record not found", 404, "EMPLOYEE_NOT_FOUND");
  }

  return employee;
}

async function clockIn(req, res, next) {
  try {
    const employee = await findEmployee(
      req.tenant.workspaceId,
      req.tenant.userId
    );

    const openRecord = await prisma.attendanceRecord.findFirst({
      where: {
        workspaceId: req.tenant.workspaceId,
        employeeId: employee.id,
        clockOutAt: null,
      },
      select: {
        id: true,
      },
    });

    if (openRecord) {
      throw new AppError(
        "Employee is already clocked in",
        409,
        "ALREADY_CLOCKED_IN"
      );
    }

    const record = await prisma.attendanceRecord.create({
      data: {
        workspaceId: req.tenant.workspaceId,
        employeeId: employee.id,
        clockInAt: new Date(),
      },
    });

    return res.status(201).json({
      success: true,
      message: "Clock-in recorded successfully",
      data: record,
    });
  } catch (error) {
    return next(error);
  }
}

async function clockOut(req, res, next) {
  try {
    const employee = await findEmployee(
      req.tenant.workspaceId,
      req.tenant.userId
    );

    const openRecord = await prisma.attendanceRecord.findFirst({
      where: {
        workspaceId: req.tenant.workspaceId,
        employeeId: employee.id,
        clockOutAt: null,
      },
      orderBy: {
        clockInAt: "desc",
      },
      select: {
        id: true,
      },
    });

    if (!openRecord) {
      throw new AppError(
        "No active clock-in found",
        409,
        "NOT_CLOCKED_IN"
      );
    }

    const record = await prisma.attendanceRecord.update({
      where: {
        id: openRecord.id,
      },
      data: {
        clockOutAt: new Date(),
      },
    });

    return res.status(200).json({
      success: true,
      message: "Clock-out recorded successfully",
      data: record,
    });
  } catch (error) {
    return next(error);
  }
}

async function getHistory(req, res, next) {
  try {
    const employee = await findEmployee(
      req.tenant.workspaceId,
      req.tenant.userId
    );

    const records = await prisma.attendanceRecord.findMany({
      where: {
        workspaceId: req.tenant.workspaceId,
        employeeId: employee.id,
      },
      orderBy: {
        clockInAt: "desc",
      },
    });

    return res.status(200).json({
      success: true,
      message: "Attendance history retrieved successfully",
      data: records,
    });
  } catch (error) {
    return next(error);
  }
}

// handlers export the functions for use in routes
module.exports = {
  clockIn,
  clockOut,
  getHistory,
};


