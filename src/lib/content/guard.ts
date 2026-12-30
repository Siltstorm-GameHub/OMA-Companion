import { NextResponse } from "next/server";
import { getSessionUser, hasMinRole } from "@/lib/roles";

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Nur Admins dürfen in die Social-Media-Redaktion */
export async function contentAdmin() {
  const user = await getSessionUser();
  return user && hasMinRole(user.role, "admin") ? user : null;
}
