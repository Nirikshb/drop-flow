import type { Metadata } from "next";

import { VerifyEmailStatus } from "@/components/auth/verify-email-status";

export const metadata: Metadata = {
  title: "Verify email",
  description: "Verify the email address for your Dropflow account.",
};

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This confirms the address on your Dropflow account.
      </p>
      <div className="mt-8">
        <VerifyEmailStatus token={token} />
      </div>
    </div>
  );
}
