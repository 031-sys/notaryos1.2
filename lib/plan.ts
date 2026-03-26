export type PlanKey = "FREE" | "BASIC" | "PRO" | "BUSINESS" | "ENTERPRISE";

export interface PlanConfig {
  maxStaff: number;
  maxTransaksi: number;
  price: number | null;
}

export const PLAN_CONFIG: Record<PlanKey, PlanConfig> = {
  FREE: {
    maxStaff: 1,
    maxTransaksi: 10,
    price: null,
  },
  BASIC: {
    maxStaff: 3,
    maxTransaksi: 50,
    price: 299000,
  },
  PRO: {
    maxStaff: 10,
    maxTransaksi: 200,
    price: 599000,
  },
  BUSINESS: {
    maxStaff: 25,
    maxTransaksi: 1000,
    price: 1199000,
  },
  ENTERPRISE: {
    maxStaff: 100,
    maxTransaksi: 99999,
    price: 2499000,
  },
};
