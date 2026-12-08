import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  requireAuth,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth";
import { validateProfileUpdate } from "@/lib/profileValidation";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const [profile, decks, ordersCount, recentOrders] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.userId },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          college: true,
          hscBatch: true,
          group: true,
          district: true,
          address: true,
          bio: true,
          createdAt: true,
        },
      }),
      prisma.deck.findMany({
        where: { userId: auth.user.userId },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          title: true,
          updatedAt: true,
          _count: { select: { cards: true } },
        },
      }),
      prisma.order.count({ where: { userId: auth.user.userId } }),
      prisma.order.findMany({
        where: { userId: auth.user.userId },
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          orderCode: true,
          deckTitle: true,
          cardCount: true,
          totalBdt: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    if (!profile) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const totalCards = decks.reduce((sum, d) => sum + d._count.cards, 0);

    return NextResponse.json({
      profile,
      stats: {
        deckCount: decks.length,
        cardCount: totalCards,
        orderCount: ordersCount,
      },
      recentDecks: decks.slice(0, 3).map((d) => ({
        id: d.id,
        title: d.title,
        cardCount: d._count.cards,
        updatedAt: d.updatedAt,
      })),
      recentOrders,
    });
  } catch (err) {
    console.error("Profile fetch error:", err);
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAuth();
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => ({}));
    const validated = validateProfileUpdate(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const { data } = validated;

    // Ensure email & phone remain unique across other accounts
    const conflict = await prisma.user.findFirst({
      where: {
        id: { not: auth.user.userId },
        OR: [{ email: data.email }, { phone: data.phone }],
      },
      select: { email: true, phone: true },
    });

    if (conflict) {
      return NextResponse.json(
        {
          error:
            conflict.email === data.email
              ? "Another account already uses this email address."
              : "Another account already uses this Bangladesh mobile number.",
        },
        { status: 409 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: auth.user.userId },
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        college: data.college,
        hscBatch: data.hscBatch,
        group: data.group,
        district: data.district,
        address: data.address,
        bio: data.bio,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        college: true,
        hscBatch: true,
        group: true,
        district: true,
        address: true,
        bio: true,
        createdAt: true,
      },
    });

    const sessionPayload = {
      userId: updated.id,
      name: updated.name,
      email: updated.email,
      phone: updated.phone,
      role: (updated.role === "ADMIN" ? "ADMIN" : "STUDENT") as "STUDENT" | "ADMIN",
    };

    const token = await signSessionToken(sessionPayload);
    const res = NextResponse.json({ profile: updated, user: sessionPayload });
    setSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Could not save profile changes." }, { status: 500 });
  }
}
