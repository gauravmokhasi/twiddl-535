/**
 * POST /api/auth/logout
 *
 * Sign out the current authenticated session.
 */

import { NextResponse } from "next/server";
import { signOut } from "@/services/auth/auth";

export async function POST() {
  try {
    await signOut();
    return NextResponse.json({ message: "Signed out." });
  } catch {
    return NextResponse.json({ error: "Sign out failed." }, { status: 500 });
  }
}