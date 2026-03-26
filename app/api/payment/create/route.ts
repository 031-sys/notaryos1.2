import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getSession } from "../../../../lib/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const serverKey = process.env.MIDTRANS_SERVER_KEY;
    const clientKey = process.env.MIDTRANS_CLIENT_KEY;
    const env = process.env.MIDTRANS_ENV;

    console.log("MIDTRANS ENV:", env);
    console.log("SERVER KEY EXISTS:", !!serverKey);
    console.log("CLIENT KEY EXISTS:", !!clientKey);

    if (!serverKey || !clientKey || !env) {
      console.error("Midtrans ENV missing");
      return new Response(
        JSON.stringify({ success: false, message: "Midtrans configuration missing" }),
        { status: 500 }
      );
    }

    const snapUrl =
      env === "production"
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { error: "Request body tidak valid." },
        { status: 400 }
      );
    }

    const invoiceId = typeof body.invoiceId === "string" ? body.invoiceId : null;
    if (!invoiceId) {
      return NextResponse.json(
        { error: "invoiceId diperlukan" },
        { status: 400 }
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { tenant: true },
    });

    if (!invoice) {
      console.warn(`[payment/create] Invoice not found: ${invoiceId}`);
      return NextResponse.json(
        { error: "Invoice tidak ditemukan" },
        { status: 404 }
      );
    }

    if (invoice.tenantId !== session.tenantId) {
      console.warn(
        `[payment/create] Tenant mismatch: session=${session.tenantId}, invoice=${invoice.tenantId}`
      );
      return NextResponse.json(
        { error: "Invoice tidak ditemukan" },
        { status: 404 }
      );
    }

    if (!invoice.tenant) {
      console.error(`[payment/create] Tenant relation missing for invoice ${invoiceId}`);
      return NextResponse.json(
        { error: "Data tenant tidak ditemukan" },
        { status: 500 }
      );
    }

    if (invoice.status === "PAID") {
      return NextResponse.json(
        { error: "Invoice sudah dibayar" },
        { status: 400 }
      );
    }

    const payload = {
      transaction_details: {
        order_id: invoice.orderId,
        gross_amount: invoice.amount,
      },
      customer_details: {
        email: invoice.tenant.email,
        first_name: invoice.tenant.name,
      },
    };

    const authString = Buffer.from(serverKey + ":").toString("base64");

    let midtransRes: Response;
    try {
      midtransRes = await fetch(snapUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authString}`,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.error("[payment/create] Failed to reach Midtrans:", err);
      return NextResponse.json(
        { error: "Tidak dapat terhubung ke Midtrans. Coba lagi." },
        { status: 502 }
      );
    }

    let midtransData: Record<string, unknown> = {};
    try {
      midtransData = (await midtransRes.json()) as Record<string, unknown>;
    } catch {
      console.error("[payment/create] Failed to parse Midtrans response");
      return NextResponse.json(
        { error: "Respons Midtrans tidak valid." },
        { status: 502 }
      );
    }

    if (!midtransData.token) {
      console.error("Midtrans error:", midtransData);
      return new Response(
        JSON.stringify({ success: false, message: "Failed to get Snap token", error: midtransData }),
        { status: 500 }
      );
    }

    const snap_token = midtransData.token as string;
    const redirect_url = midtransData.redirect_url;

    if (typeof redirect_url === "string" && redirect_url) {
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { paymentUrl: redirect_url },
      });
    }

    console.log(
      `[payment/create] Snap token created for invoice=${invoiceId}, order=${invoice.orderId}`
    );

    return NextResponse.json({ snap_token, redirect_url });
  } catch (error) {
    console.error("[payment/create] Unexpected error:", error);
    return NextResponse.json(
      { error: "Server error. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
