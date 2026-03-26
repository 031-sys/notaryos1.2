import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "../../../../lib/prisma";

export async function POST(req: Request) {
  try {
    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      console.error("[webhook] Failed to parse request body");
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const order_id = typeof body.order_id === "string" ? body.order_id : null;
    const status_code = body.status_code != null ? String(body.status_code) : null;
    const gross_amount = body.gross_amount != null ? String(body.gross_amount) : null;
    const signature_key = typeof body.signature_key === "string" ? body.signature_key : null;
    const transaction_status =
      typeof body.transaction_status === "string" ? body.transaction_status : null;

    // Validate required fields are present
    if (!order_id || !status_code || !gross_amount || !signature_key) {
      console.warn("[webhook] Missing required fields:", {
        order_id,
        status_code,
        gross_amount,
        has_signature: !!signature_key,
      });
      return NextResponse.json(
        { error: "Missing required webhook fields" },
        { status: 400 }
      );
    }

    // ========================
    // SIGNATURE VALIDATION
    // ========================

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    if (!serverKey) {
      console.error("[webhook] MIDTRANS_SERVER_KEY is not set");
      return NextResponse.json({ error: "Server misconfiguration" }, { status: 500 });
    }

    const expectedHash = crypto
      .createHash("sha512")
      .update(order_id + status_code + gross_amount + serverKey)
      .digest("hex");

    if (expectedHash !== signature_key) {
      console.warn(`[webhook] Invalid signature for order_id=${order_id}`);
      return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
    }

    // ========================
    // HANDLE SUCCESS PAYMENT
    // ========================

    if (
      transaction_status === "settlement" ||
      transaction_status === "capture"
    ) {
      const now = new Date();
      const endDate = new Date();
      endDate.setDate(endDate.getDate() + 30);

      const invoice = await prisma.invoice.findUnique({
        where: { orderId: order_id },
        include: { tenant: true },
      });

      if (!invoice) {
        console.error(`[webhook] Invoice not found for orderId=${order_id}`);
        return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
      }

      if (!invoice.tenant) {
        console.error(`[webhook] Tenant missing for invoice orderId=${order_id}`);
        return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
      }

      const tenantId = invoice.tenantId;
      const planName = invoice.planName.toUpperCase();

      const validPlans = [
        "FREE",
        "BASIC",
        "PRO",
        "BUSINESS",
        "ENTERPRISE",
      ] as const;
      type PlanEnum = (typeof validPlans)[number];
      const planEnum: PlanEnum | null = validPlans.includes(planName as PlanEnum)
        ? (planName as PlanEnum)
        : null;

      const subscriptionPlan = await prisma.subscriptionPlan.findFirst({
        where: { name: { equals: planName, mode: "insensitive" } },
      });

      // Update tenant plan
      if (planEnum) {
        await prisma.tenant.update({
          where: { id: tenantId },
          data: { plan: planEnum },
        });
      } else {
        console.warn(`[webhook] Unknown plan name: ${planName}, skipping tenant plan update`);
      }

      // Mark invoice as PAID
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: "PAID", paymentMethod: "MIDTRANS" },
      });

      if (invoice.subscriptionId) {
        // Update existing PENDING subscription to ACTIVE
        await prisma.subscription.update({
          where: { id: invoice.subscriptionId },
          data: {
            status: "ACTIVE",
            planId: subscriptionPlan?.id ?? undefined,
            startDate: now,
            endDate,
          },
        });
      } else {
        // Fallback: deactivate old subscriptions and create a new one
        await prisma.subscription.updateMany({
          where: { tenantId, status: "ACTIVE" },
          data: { status: "INACTIVE", endDate: now },
        });

        if (subscriptionPlan) {
          await prisma.subscription.create({
            data: {
              tenantId,
              planId: subscriptionPlan.id,
              status: "ACTIVE",
              startDate: now,
              endDate,
            },
          });
        } else {
          console.warn(
            `[webhook] No SubscriptionPlan record found for plan=${planName}, subscription not created`
          );
        }
      }

      console.log(
        `[webhook] Payment success — tenant=${tenantId}, plan=${planName}, order=${order_id}`
      );
    } else if (
      transaction_status === "deny" ||
      transaction_status === "cancel" ||
      transaction_status === "expire"
    ) {
      console.log(
        `[webhook] Payment not completed — status=${transaction_status}, order=${order_id}`
      );
    } else {
      console.log(
        `[webhook] Unhandled transaction_status=${transaction_status}, order=${order_id}`
      );
    }

    return NextResponse.json({ message: "Webhook OK" });
  } catch (error) {
    console.error("[webhook] Unexpected error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
