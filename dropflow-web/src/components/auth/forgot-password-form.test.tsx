import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/auth";

import { ForgotPasswordForm } from "./forgot-password-form";

const mocks = vi.hoisted(() => ({ forgotPassword: vi.fn() }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));

vi.mock("@/services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/auth")>();
  return {
    ...actual,
    authService: { ...actual.authService, forgotPassword: mocks.forgotPassword },
  };
});

vi.mock("sonner", () => ({ toast }));

describe("ForgotPasswordForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits the email and shows the neutral success message", async () => {
    const user = userEvent.setup();
    mocks.forgotPassword.mockResolvedValue({ success: true });
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), "user@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(mocks.forgotPassword).toHaveBeenCalledWith("user@example.com");
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(screen.getByText(/If an account exists/i)).toBeInTheDocument();
  });

  it("keeps the form and toasts the API error on failure", async () => {
    const user = userEvent.setup();
    mocks.forgotPassword.mockRejectedValue(
      new ApiError("Too many requests", 429, "rate_limited"),
    );
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), "user@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(toast.error).toHaveBeenCalledWith("Too many requests");
    expect(screen.queryByText("Check your email")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeEnabled();
  });

  it("disables the submit button while the request is pending", async () => {
    const user = userEvent.setup();
    let resolveRequest!: () => void;
    mocks.forgotPassword.mockImplementation(
      () =>
        new Promise<{ success: boolean }>((resolve) => {
          resolveRequest = () => resolve({ success: true });
        }),
    );
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("Email"), "user@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();

    resolveRequest();
    await waitFor(() => expect(screen.getByText("Check your email")).toBeInTheDocument());
  });
});
