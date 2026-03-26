import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSession } from "../../../../lib/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "Request body tidak valid." }, { status: 400 });
    }

    const planId = typeof body.planId === "string" ? body.planId.trim() : null;
    if (!planId) {
      return NextResponse.json({ error: "planId diperlukan." }, { status: 400 });
    }

    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan) {
      return NextResponse.json({ error: "Paket tidak ditemukan." }, { status: 404 });
    }

    if (plan.price <= 0) {
      return NextResponse.json({ error: "Paket gratis tidak memerlukan pembayaran." }, { status: 400 });
    }

    // Reuse existing UNPAID invoice for the same tenant+plan to prevent duplicates
    const existingInvoice = await prisma.invoice.findFirst({
      where: {
        tenantId: session.tenantId,
        planName: plan.name,
        status: "UNPAID",
      },
      orderBy: { createdAt: "desc" },
    });

    if (existingInvoice) {
      console.log(`[initiate] Reusing existing invoice ${existingInvoice.id} for tenant=${session.tenantId}, plan=${plan.name}`);
      return NextResponse.json({ invoiceId: existingInvoice.id });
    }

    // Generate a unique orderId for Midtrans
    const orderId = `INV-${session.tenantId.slice(0, 8)}-${Date.now()}`;

    // Create a PENDING subscription first
    const subscription = await prisma.subscription.create({
      data: {
        tenantId: session.tenantId,
        planId: plan.id,
        status: "PENDING",
      },
    });

    // Create UNPAID invoice linked to subscription
    const invoice = await prisma.invoice.create({
      data: {
        tenantId: session.tenantId,
        subscriptionId: subscription.id,
        orderId,
        amount: plan.price,
        status: "UNPAID",
        planName: plan.name,
      },
    });

    console.log(`[initiate] Created invoice=${invoice.id}, subscription=${subscription.id}, tenant=${session.tenantId}, plan=${plan.name}`);

    return NextResponse.json({ invoiceId: invoice.id });
  } catch (error) {
    console.error("[initiate] Unexpected error:", error);
    return NextResponse.json({ error: "Server error. Silakan coba lagi." }, { status: 500 });
  }
}
