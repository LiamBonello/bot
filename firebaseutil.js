const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 🔐 Load Firebase credentials from environment variables
const serviceAccount = {
  project_id: process.env.FIREBASE_PROJECT_ID,
  private_key: process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined,
  client_email: process.env.FIREBASE_CLIENT_EMAIL
};

// ✅ Initialize Firebase only once
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET // Must be set in Railway
  });
}

const db = admin.firestore();
const bucket = admin.storage().bucket();

// 🔐 Load symmetric key for encryption (local file, not uploaded)
const key = fs.readFileSync(path.join(__dirname, 'encryption.key'));
const algorithm = 'aes-256-cbc';
const ivLength = 16;

// 🔐 Encrypt a string
function encryptPassword(plainText) {
  const iv = crypto.randomBytes(ivLength);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return iv.toString('base64') + ':' + encrypted;
}

// 🔐 Decrypt a string
function decryptPassword(encryptedText) {
  const [ivBase64, data] = encryptedText.split(':');
  const iv = Buffer.from(ivBase64, 'base64');
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  let decrypted = decipher.update(data, 'base64', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

module.exports = {
  db,
  bucket,
  encryptPassword,
  decryptPassword
};
