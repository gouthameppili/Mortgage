"use strict";

const documentService = require("../services/documentService");
const storage = require("../lib/storage");

async function upload(req, res) {
  const result = await documentService.uploadChecklistDocument(
    req.user,
    req.params.applicationId,
    req.params.checklistItemId,
    req.file
  );
  res.status(201).json(result);
}

async function list(req, res) {
  const result = await documentService.listApplicationDocuments(req.user, req.params.applicationId);
  res.status(200).json(result);
}

/** Sanitises the stored filename for the Content-Disposition header. */
function safeAttachmentFilename(originalFilename) {
  const cleaned = String(originalFilename || "")
    .replace(/[\r\n"\\]/g, " ")
    .replace(/[^\x20-\x7E]/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : "document.pdf";
}

async function file(req, res) {
  const document = await documentService.getDocumentFile(req.user, req.params.documentId);
  const bytes = await storage.readStoredFile(document.storageKey);
  res.status(200);
  res.set("Content-Type", "application/pdf");
  res.set("Content-Length", String(bytes.length));
  res.set("Content-Disposition", `inline; filename="${safeAttachmentFilename(document.originalFilename)}"`);
  res.send(bytes);
}

module.exports = { upload, list, file };
