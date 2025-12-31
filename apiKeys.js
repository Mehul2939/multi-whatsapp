const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "apiKeys.json");

function readKeys() {
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveKeys(keys) {
  fs.writeFileSync(filePath, JSON.stringify(keys, null, 2));
}

/**
 * Generate API key with userId + sessionId
 */
function generateApiKey(userId) {
  if (!userId) throw new Error("userId required");

  const keys = readKeys();
  const apiKey = "key_" + Math.random().toString(36).substr(2, 16);

  const record = {
    apiKey,
    userId,
    sessionId: `session-${userId}`,
    created: Date.now()
  };

  keys.push(record);
  saveKeys(keys);

  return record;
}

/**
 * Verify API key
 * Returns the record { apiKey, userId, sessionId, created } or undefined
 */
function verifyApiKey(apiKey) {
  if (!apiKey) return null;
  const keys = readKeys();
  return keys.find(k => k.apiKey === apiKey);
}

module.exports = { generateApiKey, verifyApiKey };
