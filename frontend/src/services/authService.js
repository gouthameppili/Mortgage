import { getDb, findUserById, findUserByEmail, nextId, DEMO_PASSWORD } from "../mock/db";
import { clearSession, getSessionUserId, setSessionUserId } from "../mock/session";
import { ApiError as MockApiError, mockRequest } from "../mock/simulatedApi";
import {
  apiRequest,
  isLiveBackend,
  setAuthToken,
  removeAuthToken,
  getAuthToken,
  setStoredUser,
  getStoredUser,
  removeStoredUser,
} from "./apiClient";
import { setStoredApiToken, clearStoredApiToken } from "./copilotService";

function toPublicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function startSession(user) {
  setSessionUserId(user.id);
  return { token: `mock-token.${user.id}`, tokenType: "Bearer", user: toPublicUser(user) };
}

export const authService = {
  async login({ email, password }) {
    if (isLiveBackend()) {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      setAuthToken(data.token, true);
      setStoredUser(data.user, true);
      setStoredApiToken(data.token);
      return data;
    }

    return mockRequest(() => {
      const user = findUserByEmail(email);
      if (!user || password !== DEMO_PASSWORD) {
        throw new MockApiError(401, "UNAUTHENTICATED", "Invalid email or password.");
      }
      return startSession(user);
    });
  },

  async register({ name, email, password, phone, dateOfBirth, address }) {
    if (isLiveBackend()) {
      const payload = {
        name: String(name ?? "").trim(),
        email: String(email ?? "").trim().toLowerCase(),
        password,
        ...(phone ? { phone: String(phone).trim() } : {}),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        ...(address ? { address: String(address).trim() } : {}),
      };
      const data = await apiRequest("/auth/register", {
        method: "POST",
        body: payload,
      });
      setAuthToken(data.token, true);
      setStoredUser(data.user, true);
      setStoredApiToken(data.token);
      return data;
    }

    return mockRequest(() => {
      const trimmedName = String(name ?? "").trim();
      const trimmedEmail = String(email ?? "").trim().toLowerCase();
      if (!trimmedName || trimmedName.length > 200) {
        throw new MockApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "name", message: "Name must be between 1 and 200 characters." },
        ]);
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        throw new MockApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "email", message: "Enter a valid email address." },
        ]);
      }
      if (String(password ?? "").length < 8) {
        throw new MockApiError(400, "VALIDATION_ERROR", "Request validation failed.", [
          { field: "password", message: "Password must be at least 8 characters." },
        ]);
      }
      const optionalDetails = [];
      const trimmedPhone = String(phone ?? "").trim();
      if (trimmedPhone && trimmedPhone.length > 20) {
        optionalDetails.push({ field: "phone", message: "Phone must be at most 20 characters." });
      }
      if (dateOfBirth && Number.isNaN(new Date(dateOfBirth).getTime())) {
        optionalDetails.push({ field: "dateOfBirth", message: "Enter a valid date of birth." });
      }
      const trimmedAddress = String(address ?? "").trim();
      if (trimmedAddress && trimmedAddress.length > 500) {
        optionalDetails.push({ field: "address", message: "Address must be at most 500 characters." });
      }
      if (optionalDetails.length > 0) {
        throw new MockApiError(400, "VALIDATION_ERROR", "Request validation failed.", optionalDetails);
      }
      if (findUserByEmail(trimmedEmail)) {
        throw new MockApiError(409, "CONFLICT", "An account with this email already exists.");
      }
      const db = getDb();
      const user = {
        id: nextId("APP"),
        name: trimmedName,
        email: trimmedEmail,
        role: "APPLICANT",
        ...(trimmedPhone ? { phone: trimmedPhone } : {}),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        ...(trimmedAddress ? { address: trimmedAddress } : {}),
      };
      db.users.push(user);
      return startSession(user);
    });
  },

  async getCurrentUser() {
    if (isLiveBackend()) {
      const token = getAuthToken();
      if (!token) {
        removeAuthToken();
        removeStoredUser();
        throw new MockApiError(401, "UNAUTHENTICATED", "No active session.");
      }
      try {
        const user = await apiRequest("/auth/me");
        setStoredUser(user, true);
        return toPublicUser(user);
      } catch (err) {
        removeAuthToken();
        removeStoredUser();
        throw err;
      }
    }

    return mockRequest(
      () => {
        const userId = getSessionUserId();
        const user = userId ? findUserById(userId) : null;
        if (!user) {
          clearSession();
          throw new MockApiError(401, "UNAUTHENTICATED", "No active session.");
        }
        return toPublicUser(user);
      },
      { minLatencyMs: 80, maxLatencyMs: 200 }
    );
  },

  logout() {
    clearSession();
    removeAuthToken();
    removeStoredUser();
    clearStoredApiToken();
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem("haven.activeAppId");
        window.sessionStorage.removeItem("haven.activeAppLabel");
        window.sessionStorage.clear();
      } catch {}
    }
  },
};

export function getMockCurrentUserSync() {
  if (isLiveBackend()) {
    const user = getStoredUser();
    if (user) return toPublicUser(user);
  }
  const userId = getSessionUserId();
  const user = userId ? findUserById(userId) : null;
  return user ? toPublicUser(user) : null;
}

export { toPublicUser };
