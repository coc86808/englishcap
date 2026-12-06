import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  normalizeBdPhone,
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const identifier = String(body?.identifier || "").trim();
    const password = String(body?.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email or mobile number and password are required." },
        { status: 400 }
      );
    }

    const lowerEmail = identifier.toLowerCase();
    const normPhone = normalizeBdPhone(identifier);

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: lowerEmail }, ...(normPhone ? [{ phone: normPhone }] : [])],
      },
    });

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json(
        { error: "Invalid email/mobile or password." },
        { status: 401 }
      );
    }

    const payload = {
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: (user.role === "ADMIN" ? "ADMIN" : "STUDENT") as "ADMIN" | "STUDENT",
    };

    const token = await signSessionToken(payload);
    const res = NextResponse.json({ user: payload });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Could not sign in." }, { status: 500 });
  }
}
