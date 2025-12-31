const { Client, LocalAuth, MessageMedia } = require("whatsapp-web.js");
const fs = require("fs");
const path = require("path");

const clients = {};
const safeId = id => id.replace(/[^a-zA-Z0-9_-]/g, "_");

function getSessionPath(userId) {
  return path.join(__dirname, "..", "sessions", `session-${userId}`);
}

function createClient(userId, io) {
  userId = safeId(userId);
  if (clients[userId]) return clients[userId];

  const client = new Client({
    authStrategy: new LocalAuth({
      clientId: userId,
      dataPath: path.join(__dirname, "..", "sessions")
    }),
    puppeteer: {
      headless: "new",   // 👈 important for Node 24
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--no-first-run",
        "--no-zygote",
        "--disable-gpu"
      ]
    }
  });

  clients[userId] = client;

  client.on("qr", qr => io.to(userId).emit("qr", qr));
  client.on("ready", () => io.to(userId).emit("ready", "Connected"));
  client.on("disconnected", () => delete clients[userId]);

  client.initialize();
  return client;
}

function getClient(id) {
  return clients[safeId(id)];
}

async function logoutClient(id) {
  id = safeId(id);
  const c = clients[id];
  if (!c) return false;
  await c.destroy();
  delete clients[id];
  return true;
}

function createMedia(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return MessageMedia.fromFilePath(filePath);
}

async function deleteSession(id) {
  id = safeId(id);

  if (clients[id]) {
    try { await clients[id].destroy(); } catch {}
    delete clients[id];
  }

  const sessionPath = getSessionPath(id);
  if (fs.existsSync(sessionPath)) {
    fs.rmSync(sessionPath, { recursive: true, force: true });
  }

  return true;
}

module.exports = { createClient, getClient, logoutClient, deleteSession, createMedia };
