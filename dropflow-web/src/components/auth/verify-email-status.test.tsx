import { StrictMode } from "react";
import type { ReactNode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/services/auth";

import { VerifyEmailStatus } from "./verify-email-status";

const mocks = vi.hoisted(() => ({ verifyEmail: vi.fn() }));

vi.mock("@/services/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/auth")>();
  return {
    ...actual,
    authService: { ...actual.authService, verifyEmail: mocks.verifyEmail },
  };
});

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe("VerifyEmailStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not call the API when the token is missing", () => {
    render(<VerifyEmailStatus token="" />);

    expect(screen.getByText("This verification link is incomplete")).toBeInTheDocument();
    expect(mocks.verifyEmail).not.toHaveBeenCalled();
  });

  it("verifies the token and shows success", async () => {
    mocks.verifyEmail.mockResolvedValue({ verified: true });
    render(<VerifyEmailStatus token="valid-token" />);

    expect(await screen.findByText("Email verified")).toBeInTheDocument();
    expect(mocks.verifyEmail).toHaveBeenCalledWith("valid-token");
  });

  it("shows the API failure message and a retry action", async () => {
    mocks.verifyEmail.mockRejectedValue(
      new ApiError("Invalid verification token", 400, "validation_error"),
    );
    render(<VerifyEmailStatus token="bad-token" />);

    expect(await screen.findByText("Invalid verification token")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("submits only once under React Strict Mode", async () => {
    mocks.verifyEmail.mockResolvedValue({ verified: true });
    render(
      <StrictMode>
        <VerifyEmailStatus token="valid-token" />
      </StrictMode>,
    );

    expect(await screen.findByText("Email verified")).toBeInTheDocument();
    await waitFor(() => expect(mocks.verifyEmail).toHaveBeenCalledTimes(1));
  });

  it("retries after a failure and succeeds", async () => {
    const user = userEvent.setup();
    mocks.verifyEmail
      .mockRejectedValueOnce(new ApiError("Invalid verification token", 400, "validation_error"))
      .mockResolvedValueOnce({ verified: true });
    render(<VerifyEmailStatus token="valid-token" />);

    await screen.findByText("Invalid verification token");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Email verified")).toBeInTheDocument();
    expect(mocks.verifyEmail).toHaveBeenCalledTimes(2);
  });
});
