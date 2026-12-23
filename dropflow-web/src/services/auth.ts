import type { User } from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:3001";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = "unknown_error",
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(
      parseErrorMessage(body.message),
      response.status,
      typeof body.code === "string" ? body.code : "unknown_error",
    );
  }
  return body as T;
}

/** Backend `message` is `string` or `string[]`; always produce a clean string. */
function parseErrorMessage(message: unknown): string {
  if (typeof message === "string") return message;
  if (Array.isArray(message)) {
    const parts = message
      .filter((part): part is string => typeof part === "string")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) return parts.join(", ");
  }
  return "Request failed";
}

export interface RegisterInput {
  email: string;
  password: string;
  name: string;
  organizationName: string;
}

export const authService = {
  register(input: RegisterInput) {
    return request<{ user: User }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  login(input: { email: string; password: string }) {
    return request<{ user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  forgotPassword(email: string) {
    return request<{ success: boolean }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },
  resetPassword(input: { token: string; password: string }) {
    return request<{ success: boolean }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },
  verifyEmail(token: string) {
    return request<{ verified: boolean }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  },
  logout() {
    return request<{ success: boolean }>("/auth/logout", { method: "POST" });
  },
  me() {
    return request<User>("/auth/me");
  },
};
