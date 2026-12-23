"use client";

import * as React from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, authService } from "@/services/auth";

type Status = "pending" | "success" | "error";

function describeError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return "Could not reach the server. Check your connection and try again.";
}

export function VerifyEmailStatus({ token }: { token: string }) {
  const [status, setStatus] = React.useState<Status>("pending");
  const [message, setMessage] = React.useState("");
  const attempted = React.useRef(false);

  const verify = React.useCallback(async () => {
    setStatus("pending");
    setMessage("");
    try {
      await authService.verifyEmail(token);
      setStatus("success");
    } catch (error) {
      setMessage(describeError(error));
      setStatus("error");
    }
  }, [token]);

  React.useEffect(() => {
    if (!token || attempted.current) return;
    attempted.current = true;
    void verify();
  }, [token, verify]);

  if (!token) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-5">
        <p className="text-sm font-medium">This verification link is incomplete</p>
        <p className="text-sm text-muted-foreground">
          The link is missing its token.
        </p>
        <Link href="/login" className={buttonVariants({ variant: "outline" })}>
          Back to login
        </Link>
      </div>
    );
  }

  if (status === "pending") {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-5 text-sm">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Verifying your email…
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-5">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
          Email verified
        </p>
        <p className="text-sm text-muted-foreground">
          Your email address is confirmed. You can log in as usual.
        </p>
        <Link href="/login" className={buttonVariants()}>
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-5">
      <p className="text-sm font-medium">We could not verify this email</p>
      <p role="alert" className="text-sm text-muted-foreground">
        {message}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => void verify()}>
          Try again
        </Button>
        <Link href="/login" className={buttonVariants({ variant: "ghost" })}>
          Back to login
        </Link>
      </div>
    </div>
  );
}
