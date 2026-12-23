"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, authService } from "@/services/auth";

const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be at most 128 characters."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

function describeError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  return "Could not reach the server. Check your connection and try again.";
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [succeeded, setSucceeded] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);
    try {
      await authService.resetPassword({ token, password: values.password });
      setSucceeded(true);
    } catch (error) {
      const message = describeError(error);
      setFormError(message);
      toast.error(message);
    }
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-5">
        <p className="text-sm font-medium">This reset link is incomplete</p>
        <p className="text-sm text-muted-foreground">
          The link is missing its token. Request a new password reset link.
        </p>
        <Link href="/forgot-password" className={buttonVariants({ variant: "outline" })}>
          Request a new link
        </Link>
      </div>
    );
  }

  if (succeeded) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-muted/40 p-5">
        <p className="text-sm font-medium">Password updated</p>
        <p className="text-sm text-muted-foreground">
          All sessions were signed out. Log in again with your new password.
        </p>
        <Link href="/login" className={buttonVariants()}>
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {formError && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
          {formError}
        </p>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="reset-password">New password</Label>
        <Input
          id="reset-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "reset-password-error" : undefined}
          {...register("password")}
        />
        {errors.password?.message && (
          <p id="reset-password-error" role="alert" className="text-xs text-destructive">
            {errors.password.message}
          </p>
        )}
        <p className="text-[11px] text-muted-foreground">Use 8 to 128 characters.</p>
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="reset-confirm">Confirm new password</Label>
        <Input
          id="reset-confirm"
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.confirmPassword)}
          aria-describedby={errors.confirmPassword ? "reset-confirm-error" : undefined}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword?.message && (
          <p id="reset-confirm-error" role="alert" className="text-xs text-destructive">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}
