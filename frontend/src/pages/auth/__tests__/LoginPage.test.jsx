import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import LoginPage from "../LoginPage";
import { AuthProvider } from "../../../context/AuthContext";
import { resetDb } from "../../../mock/db";

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <AuthProvider>
        <LoginPage />
      </AuthProvider>
    </MemoryRouter>
  );
}

afterEach(cleanup);

describe("LoginPage", () => {
  it("shows inline validation errors when submitting empty fields", async () => {
    resetDb();
    renderLogin();
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("signs in through a demo account and shows the demo accounts labelling", async () => {
    resetDb();
    renderLogin();
    expect(
      screen.getByText(/Demo accounts/)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Arjun Mehta/ }));
    await waitFor(() => {
      expect(window.sessionStorage.getItem("haven.mockSession")).toBe("APP-001");
    });
  });

  it("surfaces an authentication error for bad credentials", async () => {
    resetDb();
    renderLogin();
    fireEvent.change(screen.getByLabelText(/Email address/), {
      target: { value: "arjun.mehta@haven.example.invalid" },
    });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: "wrong-pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText(/Invalid email or password/)).toBeInTheDocument();
  });

  it("toggles password visibility", () => {
    resetDb();
    renderLogin();
    const passwordInput = screen.getByLabelText(/^Password/);
    expect(passwordInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("does not render forgot password option and configures autofill suppression", () => {
    resetDb();
    renderLogin();
    expect(screen.queryByText(/Forgot password/i)).not.toBeInTheDocument();
    const emailInput = screen.getByLabelText(/Email address/);
    const passwordInput = screen.getByLabelText(/^Password/);
    expect(emailInput).toHaveAttribute("autoComplete", "off");
    expect(passwordInput).toHaveAttribute("autoComplete", "new-password");
  });
});
