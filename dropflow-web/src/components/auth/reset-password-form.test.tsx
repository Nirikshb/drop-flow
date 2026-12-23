import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/auth";

import { ResetPasswordForm } from "./reset-password-form";

const mocks = vi.hoisted(() => ({ resetPassword: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("@/services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/auth")>();
  return {
    ...actual,
    authService: { ...actual.authService, resetPassword: mocks.resetPassword },
  };
});

vi.mock("sonner", () => ({ toast }));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe("ResetPasswordForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows an incomplete-link state when the token is missing", () => {
    render(<ResetPasswordForm token="" />);

    expect(screen.getByText("This reset link is incomplete")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute(
      "href",
      "/forgot-password",
    );
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("blocks submission when the passwords do not match", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm token="valid-token" />);

    await user.type(screen.getByLabelText("New password"), "password123");
    await user.type(screen.getByLabelText("Confirm new password"), "password456");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByText("Passwords do not match.")).toBeInTheDocument();
    expect(mocks.resetPassword).not.toHaveBeenCalled();
  });

  it("submits the token and new password, then explains sessions were revoked", async () => {
    const user = userEvent.setup();
    mocks.resetPassword.mockResolvedValue({ success: true });
    render(<ResetPasswordForm token="valid-token" />);

    await user.type(screen.getByLabelText("New password"), "password123");
    await user.type(screen.getByLabelText("Confirm new password"), "password123");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(mocks.resetPassword).toHaveBeenCalledWith({
      token: "valid-token",
      password: "password123",
    });
    expect(await screen.findByText("Password updated")).toBeInTheDocument();
    expect(screen.getByText(/All sessions were signed out/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to login" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("shows the API message for an invalid, expired or used token", async () => {
    const user = userEvent.setup();
    mocks.resetPassword.mockRejectedValue(
      new ApiError("Reset token is no longer valid", 400, "validation_error"),
    );
    render(<ResetPasswordForm token="used-token" />);

    await user.type(screen.getByLabelText("New password"), "password123");
    await user.type(screen.getByLabelText("Confirm new password"), "password123");
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Reset token is no longer valid",
    );
    expect(toast.error).toHaveBeenCalledWith("Reset token is no longer valid");
    expect(screen.queryByText("Password updated")).not.toBeInTheDocument();
  });
});
