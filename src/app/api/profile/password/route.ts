import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/auth";
import { validatePasswordChange } from "@/lib/profileValidation";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => ({}));
    const validated = validatePasswordChange(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: auth.user.userId },
      select: { id: true, passwordHash: true },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const validCurrent = await verifyPassword(
      validated.currentPassword,
      dbUser.passwordHash
    );
    if (!validCurrent) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 400 }
      );
    }

    const nextHash = await hashPassword(validated.newPassword);
    await prisma.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: nextHash },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Password update error:", err);
    return NextResponse.json(
      { error: "Could not update password." },
      { status: 500 }
    );
  }
}
