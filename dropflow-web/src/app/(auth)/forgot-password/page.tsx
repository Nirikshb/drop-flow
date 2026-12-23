import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Dropflow account.",
};

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Enter your email and we will send a reset link if an account exists.
      </p>
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
      {process.env.NODE_ENV === "development" && (
        <div className="mt-6 rounded-lg border border-dashed bg-muted/40 p-4 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">Local development</p>
          <p className="mt-1">
            No email provider is configured. The recovery link is printed in the
            dropflow-api logs.
          </p>
        </div>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Remembered your password?{" "}
        <Link
          href="/login"
          className="rounded font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
}
