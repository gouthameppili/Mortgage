"use strict";

/**
 * PDF file validation (approved D-08): actual signature verification (not
 * MIME type or extension) and the approved 10 MB size limit.
 * Invalid files are rejected with 4xx and never produce a Document row.
 */

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const PDF_SIGNATURE = "%PDF-"; // must appear at offset 0 of a real PDF

function isOversize(sizeBytes) {
  return sizeBytes > MAX_FILE_SIZE_BYTES;
}

function hasPdfSignature(buffer) {
  if (!buffer || buffer.length < PDF_SIGNATURE.length) return false;
  return buffer.subarray(0, PDF_SIGNATURE.length).toString("latin1") === PDF_SIGNATURE;
}

module.exports = { MAX_FILE_SIZE_BYTES, PDF_SIGNATURE, isOversize, hasPdfSignature };
