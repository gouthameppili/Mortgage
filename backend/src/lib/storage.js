"use strict";

/**
 * Secure file storage for uploaded documents (approved D-08).
 * Files live under the configured UPLOAD_DIR (default ../storage/uploads,
 * resolved against the backend root), outside all source directories.
 *
 * The database stores only the relative storageKey; no API response or log
 * ever exposes filesystem paths.
 */

const path = require("node:path");
const fs = require("node:fs/promises");
const env = require("../config/env");

const BACKEND_ROOT = path.resolve(__dirname, "..", "..");
const storageRoot = path.isAbsolute(env.UPLOAD_DIR)
  ? path.normalize(env.UPLOAD_DIR)
  : path.resolve(BACKEND_ROOT, env.UPLOAD_DIR);

/** Internal storage layout: uploads/<applicationId>/<checklistItemId>/<documentId>.pdf */
function buildStorageKey(applicationId, checklistItemId, documentId) {
  return path.posix.join("uploads", applicationId, checklistItemId, `${documentId}.pdf`);
}

/** Defence in depth: keys are generated internally only; never accept user input here. */
function resolveStoredPath(storageKey) {
  const resolved = path.resolve(storageRoot, storageKey);
  const rootWithSep = storageRoot.endsWith(path.sep) ? storageRoot : storageRoot + path.sep;
  if (!resolved.startsWith(rootWithSep)) {
    throw new Error("Invalid storage key");
  }
  return resolved;
}

async function writeStoredFile(storageKey, buffer) {
  const target = resolveStoredPath(storageKey);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  return target;
}

async function readStoredFile(storageKey) {
  return fs.readFile(resolveStoredPath(storageKey));
}

async function storedFileExists(storageKey) {
  try {
    await fs.access(resolveStoredPath(storageKey));
    return true;
  } catch {
    // Missing files and invalid keys both report as absent; callers surface a
    // clean 404 without ever exposing filesystem details.
    return false;
  }
}

module.exports = {
  storageRoot,
  buildStorageKey,
  resolveStoredPath,
  writeStoredFile,
  readStoredFile,
  storedFileExists,
};
