import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { PublicUser, UserRecord } from "@/types";
import { findUserById } from "@/lib/data-store";

const SESSION_COOKIE = "cps_ai_session";

function getSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  return "cellphones-ai-capstone-dev-secret-change-in-prod";
}

function shouldUseSecureCookie(): boolean {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "";
  if (siteUrl.startsWith("https://")) return true;
  if (process.env.FORCE_SECURE_COOKIES === "true") return true;
  return false;
}

export function toPublicUser(user: UserRecord): PublicUser {
  const { passwordHash: _ignored, ...rest } = user;
  void _ignored;
  return rest;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  if (!password || !hash) return false;
  try {
    return await bcrypt.compare(password, hash);
  } catch {
    return false;
  }
}

function signToken(payload: { userId: string; role: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function verifyToken(token: string): { userId: string; role: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac("sha256", getSecret()).update(body).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (
      parsed &&
      typeof parsed === "object" &&
      typeof parsed.exp === "number" &&
      Date.now() < parsed.exp &&
      typeof parsed.userId === "string" &&
      parsed.userId.length > 0
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: UserRecord): Promise<void> {
  const token = signToken({
    userId: user.id,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const parsed = verifyToken(token);
  if (!parsed) return null;
  const user = await findUserById(parsed.userId);
  if (!user) return null;
  return toPublicUser(user);
}
