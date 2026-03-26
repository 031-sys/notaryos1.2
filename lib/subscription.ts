import { prisma } from "./prisma";

export type SubscriptionStatus = "NONE" | "ACTIVE" | "GRACE" | "LOCKED";

export interface SubscriptionEval {
  status: SubscriptionStatus;
  endDate?: Date;
  graceUntil?: Date;
  daysLeft?: number;
}

const GRACE_DAYS = 60;

export function evaluateSubscription(
  sub: { status: string; endDate: Date | null } | null
): SubscriptionEval {
  if (!sub) return { status: "NONE" };

  const endDate = sub.endDate;
  if (!endDate) return { status: "ACTIVE" };

  const now = new Date();
  const graceUntil = new Date(endDate.getTime() + GRACE_DAYS * 24 * 60 * 60 * 1000);

  if (now <= endDate) {
    const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return { status: "ACTIVE", endDate, graceUntil, daysLeft };
  }

  if (now <= graceUntil) {
    const daysLeft = Math.ceil((graceUntil.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return { status: "GRACE", endDate, graceUntil, daysLeft };
  }

  return { status: "LOCKED", endDate, graceUntil, daysLeft: 0 };
}

export async function getSubscriptionEval(tenantId: string): Promise<SubscriptionEval> {
  try {
    const sub = await prisma.subscription.findFirst({
      where: { tenantId, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
    });
    return evaluateSubscription(sub);
  } catch {
    return { status: "NONE" };
  }
}

export function isSubscriptionRestricted(subStatus: SubscriptionStatus): boolean {
  return subStatus === "LOCKED";
}
