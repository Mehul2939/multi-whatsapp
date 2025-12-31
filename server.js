const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const session = require("express-session");
const authRoutes = require("./auth/index");
const { generateApiKey, verifyApiKey } = require("./apiKeys");

const { createClient, getClient, logoutClient, createMedia } = require("./whatsapp/clientManager");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// ================= MIDDLEWARE =================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static("public"));

// ================= SESSION =================
app.use(session({
  secret: "whatsapp-secret",
  resave: false,
  saveUninitialized: false
}));

app.use("/auth", authRoutes);

// ================= SAFE USER ID =================
const safeId = (id = "") => String(id || "").replace(/[^a-zA-Z0-9_-]/g, "_");

// ================= UPLOAD =================
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname)
});
const upload = multer({ storage });

// ================= START WHATSAPP =================
app.post("/api/start", async (req, res) => {
  const userId = safeId(req.body.userId);
  console.log(`🟡 Start requested: ${userId}`);
  if (!userId) return res.json({ error: "userId required" });

  const existingClient = getClient(userId);
  if (existingClient) {
    console.log("⚠️ Previous client exists, logging out...");
    await logoutClient(userId);
  }

  createClient(userId, io);
  res.json({ status: "QR generating" });
});

// ================= GENERATE API KEY =================
app.get("/api/generate-key", (req, res) => {
  let userId = req.query.userId || (req.session.user && req.session.user.id);
  if (!userId) return res.status(400).json({ error: "userId required (pass ?userId=xxx in query)" });

  const data = generateApiKey(userId);
  res.json({
    apiKey: data.apiKey,
    userId: data.userId,
    sessionId: data.sessionId
  });
});

// ================= API KEY BASED SEND (POST) =================
app.post("/api/send-get", upload.single("file"), async (req, res) => {
  const { apiKey, numbers, message } = req.body;
  const file = req.file;

  if (!apiKey) return res.json({ error: "apiKey required" });

  const keyData = verifyApiKey(apiKey);
  if (!keyData || !keyData.userId) return res.json({ error: "Invalid API key" });

  const userId = safeId(keyData.userId);
  const client = getClient(userId);
  if (!client) return res.json({ error: "WhatsApp not connected" });

  let nums;
  try {
    nums = typeof numbers === "string" ? JSON.parse(numbers) : numbers;
  } catch {
    return res.json({ error: "numbers must be JSON array" });
  }

  const results = [];

  for (const num of nums) {
    const chatId = num + "@c.us";
    try {
      const exists = await client.isRegisteredUser(chatId);
      if (!exists) {
        results.push({ number: num, status: "Not on WhatsApp" });
        continue;
      }

      if (file) {
        const media = createMedia(file.path);
        await client.sendMessage(chatId, media, { caption: message });
      } else if (message) {
        await client.sendMessage(chatId, message);
      }

      results.push({ number: num, status: "Sent" });
    } catch (e) {
      results.push({ number: num, status: "Error", error: e.message });
    }

    await new Promise(r => setTimeout(r, 1200));
  }

  res.json({ apiKey, userId, sessionId: keyData.sessionId, results });
});

// ================= PROTECT OTHER API =================
app.use("/api", (req, res, next) => {
  if (!req.session.user) {
    console.log("⛔ Unauthorized API call blocked");
    return res.status(401).json({ error: "Login required" });
  }
  next();
});

// ================= LOGOUT =================
app.post("/api/logout", async (req, res) => {
  const userId = safeId(req.body.userId);
  const ok = await logoutClient(userId);
  res.json(ok ? { status: "Logged out" } : { error: "Not logged in" });
});

// ================= DELETE SESSION =================
app.post("/api/delete-session", async (req, res) => {
  const userId = safeId(req.body.userId);
  if (!userId) return res.json({ error: "userId required" });

  await logoutClient(userId);

  const sessionDir = path.join(__dirname, "sessions", `session-${userId}`);
  if (fs.existsSync(sessionDir)) fs.rmSync(sessionDir, { recursive: true, force: true });

  res.json({ status: "Session deleted", redirect: "/login.html" });
});

// ================= SOCKET =================
io.on("connection", socket => {
  console.log("🔌 Socket connected:", socket.id);
  socket.on("join", id => socket.join(safeId(id)));
  socket.on("disconnect", () => console.log("❎ Socket disconnected:", socket.id));
});

// ================= START SERVER =================
server.listen(5000, () => {
  console.log("🚀 Server running http://localhost:5000");
});
