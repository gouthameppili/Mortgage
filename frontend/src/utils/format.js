const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatPaise(paise) {
  if (paise === null || paise === undefined) return "—";
  return inrFormatter.format(paise / 100);
}

export function parseRupeesToPaise(value) {
  const trimmed = String(value ?? "").trim().replace(/,/g, "");
  if (!/^\d+$/.test(trimmed)) return NaN;
  const rupees = Number(trimmed);
  if (!Number.isSafeInteger(rupees) || rupees <= 0) return NaN;
  return rupees * 100;
}

export function formatFileSize(sizeBytes) {
  if (!Number.isFinite(sizeBytes)) return "—";
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(0)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDateTime(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));
}
