const express = require("express");
const router = express.Router();
const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "users.json");

// Helper: load users from file
function loadUsers() {
  if (!fs.existsSync(filePath)) return [];
  const data = fs.readFileSync(filePath, "utf8");
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// Helper: save users to file
function saveUsers(users) {
  fs.writeFileSync(filePath, JSON.stringify(users, null, 2), "utf8");
}

// Register
router.post("/register", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.json({ error: "All fields required" });

  const users = loadUsers();
  if (users.find(u => u.username === username))
    return res.json({ error: "User already exists" });

  // Default sessionId empty
  users.push({ username, password, sessionId: "" });
  saveUsers(users);

  res.json({ status: "Registered successfully" });
});

// Login
router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  const users = loadUsers();
  const user = users.find(u => u.username === username && u.password === password);

  if (!user) return res.json({ error: "Invalid credentials" });

  req.session.user = { username };
  res.json({ status: "logged_in" });
});

// Logout
router.post("/logout", (req, res) => {
  req.session.destroy(() => res.json({ status: "logged_out" }));
});

// Get all users
router.get("/users", (req, res) => {
  const users = loadUsers();
  res.json(users);
});

// Save/Update sessionId for a user
router.post("/save-user-id", (req, res) => {
  const { username, sessionId } = req.body || {};
  if (!username || !sessionId) return res.json({ error: "username & sessionId required" });

  const users = loadUsers();
  const user = users.find(u => u.username === username);
  if (!user) {
    users.push({ username, password: "", sessionId });
  } else {
    user.sessionId = sessionId;
  }

  saveUsers(users);
  res.json({ status: "Session ID saved" });
});

module.exports = router;
