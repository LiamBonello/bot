const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// 🔐 Load Firebase service account from local JSON file
const serviceAccountPath = path.join(__dirname, 'firebase_credentials.json');

// Load and parse manually (safer than require)
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

// ✅ initialize Firebase only once
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: serviceAccount.project_id + '.appspot.com'
  });
}

const db = admin.firestore();
const bucket = admin.storage().bucket();

// Encryption key for password storage
const key = fs.readFileSync(path.join(__dirname, 'encryption.key'));
const algorithm = 'aes-256-cbc';
const ivLength = 16;

// Encrypt a password
function encryptPassword(plainText) {
  const iv = crypto.randomBytes(ivLength);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(plainText, 'utf8', 'base64');
  encrypted += cipher.final('base64');
  return iv.toString('base64') + ':' + encrypted;
}

// Decrypt a password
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
