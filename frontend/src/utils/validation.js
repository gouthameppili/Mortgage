export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? "").trim());
}

export function runValidators(validators) {
  for (const [value, ...checks] of validators) {
    for (const check of checks) {
      const message = check(value);
      if (message) return message;
    }
  }
  return null;
}

export const required =
  (label) =>
  (value) => {
    const text = String(value ?? "").trim();
    return text.length === 0 ? `${label} is required.` : null;
  };

export const minLength =
  (label, min) =>
  (value) => {
    const text = String(value ?? "").trim();
    return text.length > 0 && text.length < min ? `${label} must be at least ${min} characters.` : null;
  };

export const maxLength =
  (label, max) =>
  (value) => {
    const text = String(value ?? "").trim();
    return text.length > max ? `${label} must be at most ${max} characters.` : null;
  };

export const validEmail = (value) => {
  const text = String(value ?? "").trim();
  return text.length > 0 && !isEmail(text) ? "Enter a valid email address." : null;
};

export const validPassword = (value) => {
  const text = String(value ?? "");
  return text.length > 0 && text.length < 8 ? "Password must be at least 8 characters." : null;
};

export const positiveAmount = (label) => (value) => {
  if (String(value ?? "").trim() === "") return null;
  return Number.isNaN(Number(String(value).replace(/,/g, ""))) || Number(value) <= 0
    ? `Enter a valid ${label.toLowerCase()} in rupees.`
    : null;
};
