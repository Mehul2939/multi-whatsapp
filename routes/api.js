const { deleteSession } = require("../whatsapp/clientManager");

router.post("/delete-session", async (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.json({ error: "userId required" });

  await deleteSession(userId);
  res.json({ status: "Session deleted successfully", redirect: "/login.html" });
});
