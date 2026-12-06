import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const statusFilter = req.nextUrl.searchParams.get("status") || "ALL";
  const paymentFilter = req.nextUrl.searchParams.get("payment") || "ALL";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  const [allOrders, totalStudents] = await Promise.all([
    prisma.order.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.user.count({ where: { role: "STUDENT" } }),
  ]);

  const metrics = {
    pendingOrders: allOrders.filter((o) => o.status === "PENDING").length,
    readyToPrint: allOrders.filter((o) => o.status === "PAYMENT_VERIFIED" || o.status === "PRINTING").length,
    shipped: allOrders.filter((o) => o.status === "SHIPPED").length,
    delivered: allOrders.filter((o) => o.status === "DELIVERED").length,
    totalRevenueBdt: allOrders
      .filter((o) => o.status !== "CANCELLED")
      .reduce((sum, o) => sum + o.totalBdt, 0),
    totalStudents,
  };

  let filtered = allOrders;
  if (statusFilter !== "ALL") {
    filtered = filtered.filter((o) => o.status === statusFilter);
  }
  if (paymentFilter !== "ALL") {
    filtered = filtered.filter((o) => o.paymentMethod === paymentFilter);
  }
  if (q) {
    const lq = q.toLowerCase();
    filtered = filtered.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(lq) ||
        o.customerName.toLowerCase().includes(lq) ||
        o.customerPhone.toLowerCase().includes(lq) ||
        o.trxId.toLowerCase().includes(lq)
    );
  }

  return NextResponse.json({
    metrics,
    orders: filtered.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    })),
  });
}
