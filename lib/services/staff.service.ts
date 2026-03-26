import { prisma } from "../prisma";
import { hashPassword } from "../auth";

export type StaffPositionKey =
  | "ADMIN"
  | "LEGAL_STAFF"
  | "NOTARIS_ASSISTANT"
  | "FINANCE"
  | "CUSTOMER_SERVICE";

export const POSITION_LABELS: Record<StaffPositionKey, string> = {
  ADMIN: "Admin",
  LEGAL_STAFF: "Legal Staff",
  NOTARIS_ASSISTANT: "Asisten Notaris",
  FINANCE: "Keuangan",
  CUSTOMER_SERVICE: "Customer Service",
};

export async function listStaff(tenantId: string) {
  return prisma.user.findMany({
    where: { tenantId, role: "STAFF" },
    orderBy: { createdAt: "desc" },
  });
}

export async function countStaff(tenantId: string): Promise<number> {
  return prisma.user.count({ where: { tenantId, role: "STAFF" } });
}

export async function getCurrentPlan(
  tenantId: string
): Promise<{ maxStaff: number; source: string } | null> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) return null;

  const subscription = await prisma.subscription.findFirst({
    where: { tenantId, status: "ACTIVE" },
    include: { plan: true },
  });

  if (subscription?.plan) {
    return {
      maxStaff: subscription.plan.maxStaff,
      source: subscription.plan.name,
    };
  }

  return {
    maxStaff: tenant.staffLimit,
    source: tenant.plan,
  };
}

export async function createStaff(params: {
  tenantId: string;
  name: string;
  email: string;
  password: string;
  position?: StaffPositionKey;
  phone?: string;
  address?: string;
}) {
  const { tenantId, name, email, password, position, phone, address } = params;

  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    include: { users: { where: { role: "STAFF" } } },
  });

  if (!tenant) throw new Error("Tenant tidak ditemukan.");

  if (tenant.users.length >= tenant.staffLimit) {
    throw new Error(
      `Limit staff tercapai (${tenant.staffLimit}). Upgrade plan untuk menambah lebih banyak staff.`
    );
  }

  const suffix = Math.random().toString(36).slice(2, 6);
  const username = `staff-${suffix}`;

  const hashed = await hashPassword(password);

  return prisma.user.create({
    data: {
      tenantId,
      name: name ?? null,
      email,
      username,
      password: hashed,
      provider: "EMAIL",
      role: "STAFF",
      position: position ?? null,
      phone: phone ?? null,
      address: address ?? null,
      isActive: true,
    },
  });
}

export async function getStaff(staffId: string, tenantId: string) {
  return prisma.user.findFirst({
    where: { id: staffId, tenantId, role: "STAFF" },
  });
}

export async function updateStaff(
  staffId: string,
  tenantId: string,
  params: {
    name?: string | null;
    position?: StaffPositionKey | null;
    phone?: string | null;
    address?: string | null;
  }
) {
  const staff = await prisma.user.findFirst({
    where: { id: staffId, tenantId, role: "STAFF" },
  });

  if (!staff) throw new Error("Staff tidak ditemukan.");

  return prisma.user.update({
    where: { id: staffId },
    data: {
      name: params.name ?? null,
      position: params.position ?? null,
      phone: params.phone ?? null,
      address: params.address ?? null,
    },
  });
}

export async function deleteStaff(
  staffId: string,
  tenantId: string
): Promise<void> {
  const staff = await prisma.user.findFirst({
    where: { id: staffId, tenantId, role: "STAFF" },
  });

  if (!staff) throw new Error("Staff tidak ditemukan.");

  await prisma.user.delete({ where: { id: staffId } });
}
