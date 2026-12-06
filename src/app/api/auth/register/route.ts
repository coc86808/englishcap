import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  isValidBdPhone,
  normalizeBdPhone,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = normalizeBdPhone(String(body?.phone || ""));
    const password = String(body?.password || "");

    if (name.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!isValidBdPhone(phone)) {
      return NextResponse.json(
        { error: "Please enter a valid Bangladesh mobile number (01XXXXXXXXX)." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email }, { phone }] },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email or mobile number already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        passwordHash,
        role: "STUDENT",
      },
    });

    const payload = {
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: "STUDENT" as const,
    };

    const token = await signSessionToken(payload);
    const res = NextResponse.json({ user: payload }, { status: 201 });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Could not complete registration." }, { status: 500 });
  }
}
