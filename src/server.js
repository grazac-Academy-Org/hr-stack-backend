
require("dotenv").config();

const express = require("express");
const prisma = require("./config/prisma");
const authRoutes = require("./routes/authRoutes");
const workspaceRoutes = require("./features/taskFlows/routes/workspaceRoutes");
const roleRoutes = require("./routes/roleRoute");
const invitationRoutes = require("./routes/invitationRoute");
const cors = require("cors");

const app = express();

app.use(express.json());

// Allow requests from our local Google OAuth test page
app.use(cors({
  origin: [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
  ],
}));
app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/roles", roleRoutes);
app.use("/api/invitations", invitationRoutes);

app.get("/", (req, res) => {
  res.status(200).json({
    message: "HRStack Backend API is running",
  });
});

const PORT = process.env.PORT || 8080;

async function startServer() {
  try {
    await prisma.$connect();

    console.log("Database connected successfully");

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();
