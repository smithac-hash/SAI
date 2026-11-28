const crypto = require("crypto");

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || "http://127.0.0.1:5001";
const MATCH_THRESHOLD = Number(process.env.FACE_MATCH_THRESHOLD || 0.40);

function getEncryptionKey() {
  const encoded = process.env.FACE_ENCRYPTION_KEY;
  if (!encoded) throw new Error("FACE_ENCRYPTION_KEY is not configured in backend/.env");

  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32) {
    throw new Error("FACE_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  }
  return key;
}

function imageBytes(base64) {
  if (typeof base64 !== "string" || base64.length < 100) {
    throw new Error("A face photo is required.");
  }
  const clean = base64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
  const bytes = Buffer.from(clean, "base64");
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) {
    throw new Error("Face photo is invalid or too large (maximum 5 MB).");
  }
  return clean;
}

function encryptTemplate(embedding) {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(embedding), "utf8"),
    cipher.final()
  ]);
  return [
    "v1",
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    encrypted.toString("base64")
  ].join(".");
}

function decryptTemplate(value) {
  const parts = String(value || "").split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Stored face template has an unsupported format.");
  }

  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(parts[1], "base64")
  );
  decipher.setAuthTag(Buffer.from(parts[2], "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(parts[3], "base64")),
    decipher.final()
  ]).toString("utf8");

  const embedding = JSON.parse(plaintext);
  if (!Array.isArray(embedding) || embedding.length < 32) {
    throw new Error("Stored face template is invalid.");
  }
  return embedding;
}

async function getEmbedding(base64) {
  const response = await fetch(`${FACE_SERVICE_URL}/embedding`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ image: imageBytes(base64) }),
    signal: AbortSignal.timeout(20000)
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("Local face service returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(data.message || "Face processing failed.");
  }
  if (!Array.isArray(data.embedding) || data.embedding.length < 32) {
    throw new Error("Local face service did not return a valid face template.");
  }
  return data.embedding;
}

function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return -1;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return -1;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

async function enrollFace(base64) {
  const embedding = await getEmbedding(base64);
  return encryptTemplate(embedding);
}

async function verifyFace(base64, encryptedTemplate) {
  const expected = decryptTemplate(encryptedTemplate);
  const actual = await getEmbedding(base64);
  return cosineSimilarity(actual, expected) >= MATCH_THRESHOLD;
}

async function removeFace(_encryptedTemplate) {
  // No remote biometric service exists. Removing the MongoDB field removes the template.
}

module.exports = { enrollFace, verifyFace, removeFace };
