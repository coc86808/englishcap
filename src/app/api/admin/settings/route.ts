import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";
import { getStoreSettings } from "@/lib/settings";
import { parsePricingTiers } from "@/lib/pricing";
import { invalidateServerCache } from "@/lib/serverCache";

export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  const settings = await getStoreSettings();
  return NextResponse.json({ settings });
}

export async function PATCH(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  try {
    const body = await req.json();
    const current = await getStoreSettings();

    const tiers = Array.isArray(body?.tiers)
      ? parsePricingTiers(JSON.stringify(body.tiers))
      : current.tiers;

    await prisma.storeSettings.update({
      where: { id: 1 },
      data: {
        pricingTiersJson: JSON.stringify(tiers),
        extraPerCardBdt:
          typeof body?.extraPerCardBdt === "number"
            ? Math.max(0, Math.round(body.extraPerCardBdt))
            : current.extraPerCardBdt,
        minOrderCards:
          typeof body?.minOrderCards === "number"
            ? Math.max(1, Math.round(body.minOrderCards))
            : current.minOrderCards,
        deliveryInsideDhakaBdt:
          typeof body?.deliveryInsideDhakaBdt === "number"
            ? Math.max(0, Math.round(body.deliveryInsideDhakaBdt))
            : current.deliveryInsideDhakaBdt,
        deliveryOutsideDhakaBdt:
          typeof body?.deliveryOutsideDhakaBdt === "number"
            ? Math.max(0, Math.round(body.deliveryOutsideDhakaBdt))
            : current.deliveryOutsideDhakaBdt,
        bkashNumber:
          typeof body?.bkashNumber === "string" ? body.bkashNumber.trim() : current.bkashNumber,
        bkashType:
          typeof body?.bkashType === "string" ? body.bkashType.trim() : current.bkashType,
        bkashActive:
          typeof body?.bkashActive === "boolean" ? body.bkashActive : current.bkashActive,
        nagadNumber:
          typeof body?.nagadNumber === "string" ? body.nagadNumber.trim() : current.nagadNumber,
        nagadType:
          typeof body?.nagadType === "string" ? body.nagadType.trim() : current.nagadType,
        nagadActive:
          typeof body?.nagadActive === "boolean" ? body.nagadActive : current.nagadActive,
        rocketNumber:
          typeof body?.rocketNumber === "string" ? body.rocketNumber.trim() : current.rocketNumber,
        rocketType:
          typeof body?.rocketType === "string" ? body.rocketType.trim() : current.rocketType,
        rocketActive:
          typeof body?.rocketActive === "boolean" ? body.rocketActive : current.rocketActive,
        paymentInstructionsEn:
          typeof body?.paymentInstructionsEn === "string"
            ? body.paymentInstructionsEn.trim()
            : current.paymentInstructionsEn,
        paymentInstructionsBn:
          typeof body?.paymentInstructionsBn === "string"
            ? body.paymentInstructionsBn.trim()
            : current.paymentInstructionsBn,
        bookPublished:
          typeof body?.bookPublished === "boolean" ? body.bookPublished : current.bookPublished,
      },
    });

    invalidateServerCache("store_settings");
    invalidateServerCache("ready_packs");
    invalidateServerCache("book_");
    invalidateServerCache("study_curriculum");

    const updated = await getStoreSettings();
    return NextResponse.json({ settings: updated });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json({ error: "Failed to update store settings." }, { status: 500 });
  }
}
