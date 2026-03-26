"use server";

import { redirect } from "next/navigation";
import { prisma } from "../../lib/prisma";
import { hashPassword, comparePassword } from "../../lib/auth";
import { createSession, setSessionCookie, clearSession } from "../../lib/session";
import { PLAN_CONFIG, PlanKey } from "../../lib/plan";

export async function registerAction(formData: FormData) {
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;
  const plan = ((formData.get("plan") as string) ?? "FREE").toUpperCase() as PlanKey;

  if (!name || !email || !password) {
    return { error: "Semua field wajib diisi." };
  }

  if (password.length < 6) {
    return { error: "Password minimal 6 karakter." };
  }

  const planConfig = PLAN_CONFIG[plan] ?? PLAN_CONFIG.FREE;
  const hashed = await hashPassword(password);

  const isFree = plan === "FREE";

  let redirectPath = "/dashboard";

  try {
    const tenant = await prisma.tenant.create({
      data: {
        name,
        email,
        password: hashed,
        plan,
        staffLimit: planConfig.maxStaff,
        users: {
          create: {
            email,
            password: hashed,
            provider: "EMAIL",
            role: "NOTARIS",
          },
        },
      },
    });

    if (isFree) {
      // FREE plan: activate immediately (no payment required)
    } else {
      // PAID plan: create PENDING subscription + UNPAID invoice
      const orderId = `${plan}-${tenant.id}-${Date.now()}`;
      const price = planConfig.price ?? 0;

      const subscription = await prisma.subscription.create({
        data: {
          tenantId: tenant.id,
          status: "PENDING",
        },
      });

      const invoice = await prisma.invoice.create({
        data: {
          tenantId: tenant.id,
          subscriptionId: subscription.id,
          orderId,
          amount: price,
          status: "UNPAID",
          planName: plan,
        },
      });

      redirectPath = `/payment/${invoice.id}`;
    }

    const token = await createSession({
      tenantId: tenant.id,
      email: tenant.email,
      name: tenant.name,
      plan: tenant.plan,
      role: "NOTARIS",
    });

    await setSessionCookie(token);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unique constraint")) {
      return { error: "Email sudah terdaftar." };
    }
    return { error: "Gagal mendaftar. Pastikan database sudah terhubung." };
  }

  redirect(redirectPath);
}

export async function loginAction(formData: FormData) {
  const identifier = (formData.get("identifier") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;

  if (!identifier || !password) {
    return { error: "Email/username dan password wajib diisi." };
  }

  const isEmail = identifier.includes("@");
  let tokenToSet: string | null = null;

  try {
    // NOTARIS login — match against Tenant by email
    if (isEmail) {
      const tenant = await prisma.tenant.findUnique({ where: { email: identifier } });
      if (tenant) {
        const valid = await comparePassword(password, tenant.password);
        if (!valid) return { error: "Email atau password salah." };

        tokenToSet = await createSession({
          tenantId: tenant.id,
          email: tenant.email,
          name: tenant.name,
          plan: tenant.plan,
          role: "NOTARIS",
        });
      }
    }

    // STAFF login — match against User by email OR username
    if (!tokenToSet) {
      const user = await prisma.user.findFirst({
        where: isEmail ? { email: identifier } : { username: identifier },
        include: { tenant: true },
      });

      if (!user || !user.password) {
        return { error: "Email/username atau password salah." };
      }

      const valid = await comparePassword(password, user.password);
      if (!valid) return { error: "Email/username atau password salah." };

      tokenToSet = await createSession({
        tenantId: user.tenantId,
        email: user.email,
        name: user.username ?? user.email,
        plan: user.tenant.plan,
        role: user.role,
        position: user.position ?? undefined,
      });
    }

    if (tokenToSet) {
      await setSessionCookie(tokenToSet);
    }
  } catch {
    return { error: "Gagal login. Pastikan database sudah terhubung." };
  }

  redirect("/dashboard");
}

export async function createStaffAction(formData: FormData, tenantId: string) {
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email dan password wajib diisi." };
  }
  if (password.length < 6) {
    return { error: "Password minimal 6 karakter." };
  }

  // Auto-generate username: staff-xxxx
  const suffix = Math.random().toString(36).slice(2, 6);
  const username = `staff-${suffix}`;

  try {
    const hashed = await hashPassword(password);
    const staff = await prisma.user.create({
      data: {
        tenantId,
        email,
        username,
        password: hashed,
        provider: "EMAIL",
        role: "STAFF",
      },
    });
    return { success: true, username: staff.username };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("Unique constraint")) {
      return { error: "Email sudah digunakan." };
    }
    return { error: "Gagal membuat akun staff." };
  }
}

export async function logoutAction() {
  await clearSession();
  redirect("/login");
}
