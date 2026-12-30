import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@/domain/types";
import type { Lang } from "@/i18n";
import { getDb } from "./db";

const SESSION_COOKIE = "session";
const LANG_COOKIE = "lang";
const SESSION_HOURS = 12;

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is missing");
  return "only-for-local-development";
}

const sign = (text: string) => createHmac("sha256", secret()).update(text).digest("base64url");

function readToken(token: string): string | null {
  const [userId, expires, signature] = token.split(".");
  if (!userId || !expires || !signature) return null;
  const expected = Buffer.from(sign(`${userId}.${expires}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return Number(expires) > Date.now() ? userId : null;
}

export async function startSession(userId: string): Promise<void> {
  const expires = Date.now() + SESSION_HOURS * 60 * 60 * 1000;
  const text = `${userId}.${expires}`;
  (await cookies()).set(SESSION_COOKIE, `${text}.${sign(text)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires),
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface SignedInOfficer {
  id: string;
  role: Role;
  nameMr: string;
  nameEn: string;
}

export const currentOfficer = cache(async (): Promise<SignedInOfficer | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = token && readToken(token);
  if (!userId) return null;
  const [user] = await (await getDb()).query<{ id: string; role: Role; name_mr: string; name_en: string }>(
    "select id, role, name_mr, name_en from users where id = $1",
    [userId],
  );
  return user ? { id: user.id, role: user.role, nameMr: user.name_mr, nameEn: user.name_en } : null;
});

export async function requireOfficer(): Promise<SignedInOfficer> {
  return (await currentOfficer()) ?? redirect("/login");
}

export async function currentLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "en" ? "en" : "mr";
}

export async function saveLang(lang: Lang): Promise<void> {
  (await cookies()).set(LANG_COOKIE, lang, { sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}
