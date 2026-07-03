// Secure storage for the Anthropic API key.
// safeStorage encrypts with the operating system's keychain (macOS Keychain
// here), so the key on disk is an encrypted blob only this Mac can decrypt.
// The key never leaves the main process — React only ever learns "set or not".
const { safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

let secretsPath;
let profilePath;

function initSettings(userDataPath) {
  secretsPath = path.join(userDataPath, 'secrets.json');
  profilePath = path.join(userDataPath, 'profile.json');
}

function setApiKey(key) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Encryption is not available on this system.');
  }
  const encrypted = safeStorage.encryptString(key.trim());
  fs.writeFileSync(
    secretsPath,
    JSON.stringify({ anthropicApiKey: encrypted.toString('base64') }),
    { mode: 0o600 } // file readable only by your user account
  );
}

function getApiKey() {
  try {
    const { anthropicApiKey } = JSON.parse(fs.readFileSync(secretsPath, 'utf8'));
    return safeStorage.decryptString(Buffer.from(anthropicApiKey, 'base64'));
  } catch {
    return null; // no key saved yet (or file unreadable)
  }
}

function clearApiKey() {
  fs.rmSync(secretsPath, { force: true });
}

function hasApiKey() {
  return getApiKey() !== null;
}

// ---------- Style profile ----------
// Not a secret, so it's stored as plain, human-readable JSON.

const EMPTY_PROFILE = {
  description: '', favoriteColors: '', avoidColors: '', notes: '',
  budget: '', currency: 'USD',
  watchFolder: '',
};

function getProfile() {
  try {
    return { ...EMPTY_PROFILE, ...JSON.parse(fs.readFileSync(profilePath, 'utf8')) };
  } catch {
    return { ...EMPTY_PROFILE }; // no profile saved yet
  }
}

function setProfile(profile) {
  fs.writeFileSync(profilePath, JSON.stringify(profile, null, 2));
}

module.exports = { initSettings, setApiKey, getApiKey, clearApiKey, hasApiKey, getProfile, setProfile };
