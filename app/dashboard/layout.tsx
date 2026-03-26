import { redirect } from "next/navigation";
import { getSession } from "../../lib/session";
import { prisma } from "../../lib/prisma";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  // Only check paid plans — FREE users are always active
  if (session.plan !== "FREE") {
    try {
      const pendingSubscription = await prisma.subscription.findFirst({
        where: {
          tenantId: session.tenantId,
          status: "PENDING",
        },
        include: {
          invoices: { where: { status: "UNPAID" }, take: 1 },
        },
      });

      if (pendingSubscription) {
        const unpaidInvoice = pendingSubscription.invoices[0];
        if (unpaidInvoice) {
          redirect(`/payment/${unpaidInvoice.id}`);
        }
      }
    } catch (err) {
      // Log but don't crash the dashboard — let the user in if the check fails
      console.error("[DashboardLayout] Failed to check subscription status:", err);
    }
  }

  return <>{children}</>;
}
