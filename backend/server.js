import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "./models/user.js";
import Task from "./models/task.js";
import Category from "./models/category.js";
import auth from "./middleware/auth.js";

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5000;

const FIREBASE_API_KEY = "AIzaSyBRmFjVLoh6Q_bYjMTX0SJE2Rlzj-vXHQQ";

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("Connected to MongoDB"))
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  });

// --- SOCKET.IO JWT AUTH ---
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Authentication error: No token"));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.userId;
    next();
  } catch {
    return next(new Error("Authentication error: Invalid token"));
  }
});

io.on("connection", (socket) => {
  socket.join(socket.userId);
  console.log(`Socket connected for user: ${socket.userId}`);
  socket.on("disconnect", () => {
    console.log(`Socket disconnected for user: ${socket.userId}`);
  });
});

// Helper to serialize safe user fields
function formatUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    isVerified: Boolean(user.isVerified),
    profileImage: user.profileImage || "",
    avatarId: user.avatarId || "avatar-1",
    themePreference: user.themePreference || "dark",
    createdAt: user.createdAt,
  };
}

// --- FIREBASE AUTH SYNC ROUTE ---
app.post("/api/auth/firebase-login", async (req, res) => {
  try {
    const { idToken, name } = req.body;
    if (!idToken) {
      return res.status(400).json({ error: "Firebase ID token is required." });
    }

    const fbRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );

    const fbData = await fbRes.json();
    const fbUser = fbData?.users?.[0];

    if (!fbRes.ok || !fbUser) {
      return res.status(401).json({ error: "Invalid or expired Firebase token." });
    }

    if (!fbUser.emailVerified) {
      return res.status(403).json({ error: "Please verify your email before signing in." });
    }

    const email = fbUser.email.toLowerCase().trim();
    let user = await User.findOne({ email });

    if (!user) {
      user = await User.create({
        name: (name || fbUser.displayName || email.split("@")[0]).trim(),
        email,
        password: crypto.randomBytes(32).toString("hex"),
        isVerified: true,
      });
    } else if (!user.isVerified) {
      user.isVerified = true;
      await user.save();
    }

    const token = jwt.sign({ userId: user._id.toString() }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Firebase login error:", err.message);
    res.status(500).json({ error: "Server error during authentication." });
  }
});

// Verify Session
app.get("/api/auth/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: formatUser(user) });
  } catch {
    res.status(500).json({ error: "Failed to verify session." });
  }
});

// --- PROTECTED PROFILE ROUTES ---
app.get("/api/users/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found." });
    res.json({ user: formatUser(user) });
  } catch {
    res.status(500).json({ error: "Failed to load profile." });
  }
});

app.put("/api/users/me", auth, async (req, res) => {
  try {
    const { name, avatarId, themePreference } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found." });

    if (typeof name === "string" && name.trim()) {
      user.name = name.trim().slice(0, 60);
    }
    if (typeof avatarId === "string" && avatarId.trim()) {
      user.avatarId = avatarId.trim();
    }
    if (["light", "dark", "system"].includes(themePreference)) {
      user.themePreference = themePreference;
    }

    await user.save();
    res.json({ user: formatUser(user) });
  } catch {
    res.status(500).json({ error: "Failed to update profile." });
  }
});

// --- PROTECTED CATEGORY ROUTES ---
app.get("/api/categories", auth, async (req, res) => {
  try {
    const categories = await Category.find({ user: req.userId }).sort({ name: 1 });
    res.json(categories);
  } catch {
    res.status(500).json({ error: "Failed to fetch categories." });
  }
});

app.post("/api/categories", auth, async (req, res) => {
  try {
    const { name, icon, color } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Category name is required." });
    }

    const trimmedName = name.trim();
    const existing = await Category.findOne({
      user: req.userId,
      name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
    });
    if (existing) {
      return res.status(409).json({ error: "A category with this name already exists." });
    }

    const category = await Category.create({
      user: req.userId,
      name: trimmedName,
      icon: (icon || "📁").trim(),
      color: color || "#6366f1",
    });

    io.to(req.userId).emit("category:created", category);
    res.status(201).json(category);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: "Category already exists." });
    }
    res.status(500).json({ error: "Failed to create category." });
  }
});

app.put("/api/categories/:id", auth, async (req, res) => {
  try {
    const { name, icon, color } = req.body;
    const category = await Category.findOne({ _id: req.params.id, user: req.userId });
    if (!category) return res.status(404).json({ error: "Category not found." });

    const oldName = category.name;

    if (typeof name === "string" && name.trim()) {
      const trimmedName = name.trim();
      if (trimmedName.toLowerCase() !== oldName.toLowerCase()) {
        const dup = await Category.findOne({
          user: req.userId,
          _id: { $ne: category._id },
          name: { $regex: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
        });
        if (dup) return res.status(409).json({ error: "Another category already uses this name." });
      }
      category.name = trimmedName;
    }

    if (typeof icon === "string" && icon.trim()) category.icon = icon.trim();
    if (typeof color === "string" && color.trim()) category.color = color.trim();

    await category.save();

    // Update existing tasks if the category was renamed
    if (oldName !== category.name) {
      await Task.updateMany(
        { user: req.userId, category: oldName },
        { $set: { category: category.name } }
      );
    }

    io.to(req.userId).emit("category:updated", { oldName, category });
    res.json(category);
  } catch {
    res.status(500).json({ error: "Failed to update category." });
  }
});

app.delete("/api/categories/:id", auth, async (req, res) => {
  try {
    const category = await Category.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!category) return res.status(404).json({ error: "Category not found." });

    // Safely move associated tasks to Uncategorized
    await Task.updateMany(
      { user: req.userId, category: category.name },
      { $set: { category: "Uncategorized" } }
    );

    io.to(req.userId).emit("category:deleted", { id: req.params.id, name: category.name });
    res.json({ message: "Category deleted.", id: req.params.id, name: category.name });
  } catch {
    res.status(500).json({ error: "Failed to delete category." });
  }
});

// --- PROTECTED TASK ROUTES ---
app.get("/api/tasks", auth, async (req, res) => {
  try {
    const tasks = await Task.find({ user: req.userId }).sort({ createdAt: -1 });
    res.json(tasks);
  } catch {
    res.status(500).json({ error: "Failed to fetch tasks." });
  }
});

app.post("/api/tasks", auth, async (req, res) => {
  try {
    const { tasktext, description, priority, category, dueDate, clientTempId } = req.body;
    if (!tasktext || !tasktext.trim()) {
      return res.status(400).json({ error: "Task title is required." });
    }

    const task = await Task.create({
      user: req.userId,
      tasktext: tasktext.trim().slice(0, 200),
      description: (description || "").trim(),
      priority: ["low", "medium", "high"].includes(priority) ? priority : "medium",
      category: typeof category === "string" && category.trim() ? category.trim() : "Uncategorized",
      dueDate: dueDate || "",
      iscompleted: false,
      completedAt: null,
    });

    io.to(req.userId).emit("task:created", { task, clientTempId });
    res.status(201).json(task);
  } catch {
    res.status(500).json({ error: "Failed to create task." });
  }
});

app.put("/api/tasks/:id", auth, async (req, res) => {
  try {
    const { tasktext, description, priority, category, dueDate, iscompleted, version } = req.body;
    const task = await Task.findOne({ _id: req.params.id, user: req.userId });
    if (!task) return res.status(404).json({ error: "Task not found." });

    if (typeof version === "number" && task.__v !== version) {
      return res.status(409).json({
        error: "Conflict: updated in another tab. Synced to latest.",
        latestTask: task,
      });
    }

    if (typeof tasktext === "string" && tasktext.trim()) task.tasktext = tasktext.trim().slice(0, 200);
    if (typeof description === "string") task.description = description.trim();
    if (["low", "medium", "high"].includes(priority)) task.priority = priority;
    if (typeof category === "string") task.category = category.trim() || "Uncategorized";
    if (typeof dueDate === "string") task.dueDate = dueDate;
    if (typeof iscompleted === "boolean") {
      task.iscompleted = iscompleted;
      task.completedAt = iscompleted ? new Date() : null;
    }

    task.increment();
    await task.save();

    io.to(req.userId).emit("task:updated", task);
    res.json(task);
  } catch {
    res.status(500).json({ error: "Failed to update task." });
  }
});

app.delete("/api/tasks/:id", auth, async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!task) return res.status(404).json({ error: "Task not found." });

    io.to(req.userId).emit("task:deleted", { id: req.params.id });
    res.json({ message: "Task deleted.", id: req.params.id });
  } catch {
    res.status(500).json({ error: "Failed to delete task." });
  }
});

// --- PROTECTED ANALYTICS ROUTES ---
app.get("/api/analytics/overview", auth, async (req, res) => {
  try {
    const days = Math.max(1, Math.min(365, parseInt(req.query.days, 10) || 7));
    const since = new Date();
    since.setDate(since.getDate() - days);

    const allTasks = await Task.find({ user: req.userId });
    const createdInPeriod = allTasks.filter((t) => new Date(t.createdAt) >= since).length;
    const completedInPeriod = allTasks.filter(
      (t) => t.iscompleted && t.completedAt && new Date(t.completedAt) >= since
    );
    const pendingTotal = allTasks.filter((t) => !t.iscompleted).length;
    const completionRate =
      allTasks.length === 0
        ? 0
        : Math.round((allTasks.filter((t) => t.iscompleted).length / allTasks.length) * 100);

    const avgPerDay = Number((completedInPeriod.length / days).toFixed(1));

    // Weekly breakdown (last 7 days)
    const weekly = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      const count = allTasks.filter(
        (t) => t.iscompleted && t.completedAt && new Date(t.completedAt).toISOString().split("T")[0] === key
      ).length;
      weekly.push({ date: key, label, completed: count });
    }

    const mostProductive = weekly.reduce(
      (best, cur) => (cur.completed > best.completed ? cur : best),
      { label: "—", completed: 0 }
    );

    // Category breakdown
    const catMap = {};
    allTasks.forEach((t) => {
      const name = (typeof t.category === "string" && t.category.trim()) || "Uncategorized";
      if (!catMap[name]) catMap[name] = { name, total: 0, completed: 0, pending: 0 };
      catMap[name].total += 1;
      if (t.iscompleted) catMap[name].completed += 1;
      else catMap[name].pending += 1;
    });

    res.json({
      days,
      createdInPeriod,
      completedInPeriod: completedInPeriod.length,
      pendingTotal,
      completionRate,
      avgPerDay,
      mostProductiveDay: mostProductive.completed > 0 ? mostProductive.label : "No completions yet",
      weekly,
      categories: Object.values(catMap).sort((a, b) => b.total - a.total),
    });
  } catch {
    res.status(500).json({ error: "Failed to compute analytics." });
  }
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});