const SESSION_KEY = "haven.mockSession";

export function getSessionUserId() {
  try {
    return window.sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function setSessionUserId(userId) {
  try {
    window.sessionStorage.setItem(SESSION_KEY, userId);
  } catch {
    // ignore storage failures in restrictive environments
  }
}

export function clearSession() {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage failures in restrictive environments
  }
}
