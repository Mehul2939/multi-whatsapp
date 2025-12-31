// ================= DELETE SESSION + LOGOUT + REDIRECT =================
app.post("/api/delete-session", async (req, res) => {
  const userId = safeId(req.body.userId);
  if (!userId) return res.json({ error: "userId required" });

  // 1️⃣ Logout first
  await logoutClient(userId);

  // 2️⃣ Path of session folder
  const sessionDir = path.join(__dirname, "sessions", `session-${userId}`);

  // 3️⃣ Recursive delete function (skip locked files)
  const deleteFolderSafe = (dir) => {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).forEach(file => {
      const fullPath = path.join(dir, file);
      try {
        if (fs.lstatSync(fullPath).isDirectory()) deleteFolderSafe(fullPath);
        else fs.unlinkSync(fullPath);
      } catch (e) {
        console.warn("Skipping locked file:", fullPath);
      }
    });
    try {
      fs.rmdirSync(dir);
    } catch (e) {
      console.warn("Could not remove folder:", dir);
    }
  };

  deleteFolderSafe(sessionDir);

  console.log(`🗑 Session folder processed: ${sessionDir}`);

  // 4️⃣ Send response + redirect to login page
  res.json({ status: "Session deleted (or partially if some files locked) and logged out", redirect: "/login.html" });
});
