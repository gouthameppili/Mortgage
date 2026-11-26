/*
 * Haven Phase 7 — UploadPanel
 * Refined upload form with file selection, size indicator, animated progress,
 * and clear error / simulated validation outcomes.
 */
import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import Button from "../ui/Button";
import Alert from "../ui/Alert";
import { MAX_UPLOAD_BYTES } from "../../constants/statuses";
import { formatFileSize } from "../../utils/format";
import { toErrorInfo } from "../../mock/simulatedApi";

export default function UploadPanel({ checklistItem, onUploaded }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const timerRef = useRef(null);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    },
    []
  );

  const selected = checklistItem.status !== "SATISFIED";

  function handleSelect(event) {
    setError(null);
    const selectedFile = event.target.files && event.target.files[0];
    setFile(selectedFile || null);
  }

  function startFakeProgress() {
    setProgress(8);
    timerRef.current = window.setInterval(() => {
      setProgress((current) => (current >= 90 ? 90 : current + 12));
    }, 140);
  }

  function stopFakeProgress(finalProgress) {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setProgress(finalProgress);
  }

  async function handleUpload() {
    if (!file) return;
    setError(null);
    if (file.size > MAX_UPLOAD_BYTES) {
      setError({
        code: "FILE_TOO_LARGE",
        message: "The file exceeds the 10 MB limit. Choose a smaller PDF.",
      });
      return;
    }
    setUploading(true);
    startFakeProgress();
    try {
      await onUploaded({
        fileName: file.name,
        sizeBytes: file.size,
        mimeType: file.type || "application/pdf",
        rawFile: file,
      });
      stopFakeProgress(100);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      stopFakeProgress(0);
      setError(toErrorInfo(err));
    } finally {
      setUploading(false);
    }
  }

  if (!selected) {
    return (
      <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-emerald-500" />
        This item is satisfied and locked. Re-upload is not available.
      </p>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:p-5">
      <label htmlFor={`upload-${checklistItem.id}`} className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
        Upload PDF document
      </label>
      <input
        ref={inputRef}
        id={`upload-${checklistItem.id}`}
        type="file"
        accept="application/pdf,.pdf"
        onChange={handleSelect}
        disabled={uploading}
        className="mt-2 block w-full cursor-pointer rounded-lg border border-slate-200 bg-white text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
      />
      {file ? (
        <p className="mt-2 text-xs text-slate-600">
          Selected: <span className="font-semibold text-slate-900">{file.name}</span> ·{" "}
          <span className="font-mono">{formatFileSize(file.size)}</span>
        </p>
      ) : (
        <p className="mt-2 text-xs text-slate-400">PDF only, up to 10 MB.</p>
      )}
      {uploading ? (
        <div className="mt-3" aria-live="polite">
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
          >
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {progress < 90 ? "Uploading and validating document…" : "Finishing validation…"}
          </p>
        </div>
      ) : null}
      {error ? (
        <Alert tone="error" title="Upload failed" className="mt-3">
          {error.message}
          {error.code ? <span className="ml-1 font-mono text-xs opacity-75">({error.code})</span> : null}
        </Alert>
      ) : null}
      <div className="mt-4">
        <Button
          size="sm"
          variant="accent"
          icon={Upload}
          onClick={handleUpload}
          loading={uploading}
          disabled={!file}
        >
          {checklistItem.latestDocumentId ? "Re-upload document" : "Upload document"}
        </Button>
      </div>
    </div>
  );
}
