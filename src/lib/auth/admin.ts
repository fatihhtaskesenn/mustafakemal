import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { User } from "@supabase/supabase-js";
import type { PanelRole } from "@/types/database";

export const DEV_ADMIN_COOKIE = "berber_dev_admin";

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "mk-hair-studio-dev-session-secret"
  );
}

export function encodeAdminCookie(payload: DevCookiePayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
}

export function decodeAdminCookie(rawCookie: string): DevCookiePayload | null {
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(data, "base64url").toString("utf8")
    ) as DevCookiePayload;
  } catch {
    return null;
  }
}

export type ManagerMode = "management" | "barber";

export interface DevCookiePayload {
  panelRole: PanelRole;
  barberId: string | null;
  displayName: string;
  canSwitchMode?: boolean;
  managerMode?: ManagerMode;
}

export interface AdminSession {
  user: Pick<User, "id" | "email">;
  role: "admin";
  panelRole: PanelRole;
  barberId: string | null;
  displayName: string;
  canSwitchMode: boolean;
  managerMode: ManagerMode;
}

function buildManagerSession(mode: ManagerMode): AdminSession {
  if (mode === "barber") {
    return {
      user: {
        id: "barber-mustafa-kemal",
        email: process.env.ADMIN_EMAIL || "yonetici@berber.local",
      },
      role: "admin",
      panelRole: "barber",
      barberId: "barber-mustafa-kemal",
      displayName: "Mustafa Kemal",
      canSwitchMode: true,
      managerMode: "barber",
    };
  }
  return {
    user: {
      id: "dev-manager",
      email: process.env.ADMIN_EMAIL || "yonetici@berber.local",
    },
    role: "admin",
    panelRole: "manager",
    barberId: null,
    displayName: "Mustafa Kemal",
    canSwitchMode: true,
    managerMode: "management",
  };
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(DEV_ADMIN_COOKIE)?.value;

  if (!isSupabaseConfigured()) {
    if (!rawCookie) return null;

    if (rawCookie === "1") {
      return buildManagerSession("management");
    }

    const parsed = decodeAdminCookie(rawCookie);
    if (parsed) {
      if (parsed.canSwitchMode || parsed.panelRole === "manager") {
        return buildManagerSession(parsed.managerMode ?? "management");
      }
      if (parsed.panelRole === "barber" || parsed.panelRole === "kasa") {
        return {
          user: {
            id: parsed.barberId
              ? `barber-${parsed.barberId}`
              : "dev-kasa",
            email:
              parsed.panelRole === "kasa"
                ? "kasa@berber.local"
                : `${parsed.barberId ?? "berber"}@berber.local`,
          },
          role: "admin",
          panelRole: parsed.panelRole,
          barberId: parsed.barberId ?? null,
          displayName:
            parsed.displayName ||
            (parsed.panelRole === "kasa" ? "Kasa Paneli" : "Berber"),
          canSwitchMode: false,
          managerMode: "management",
        };
      }
    }

    return null;
  }

  if (rawCookie) {
    const parsed = decodeAdminCookie(rawCookie);
    if (parsed) {
      if (parsed.canSwitchMode || parsed.panelRole === "manager") {
        return buildManagerSession(parsed.managerMode ?? "management");
      }
      if (parsed.panelRole === "barber" || parsed.panelRole === "kasa") {
        return {
          user: {
            id: parsed.barberId
              ? `barber-${parsed.barberId}`
              : "dev-kasa",
            email:
              parsed.panelRole === "kasa"
                ? "kasa@berber.local"
                : `${parsed.barberId ?? "berber"}@berber.local`,
          },
          role: "admin",
          panelRole: parsed.panelRole,
          barberId: parsed.barberId ?? null,
          displayName:
            parsed.displayName ||
            (parsed.panelRole === "kasa" ? "Kasa Paneli" : "Berber"),
          canSwitchMode: false,
          managerMode: "management",
        };
      }
    }
  }

  const supabase = await createClient();
  if (!supabase) return null;

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) return null;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile || profile.role !== "admin") {
    return null;
  }

  return {
    ...buildManagerSession("management"),
    user,
  };
}

export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}

export async function requireManager(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (!session.canSwitchMode && session.panelRole !== "manager") {
    redirect("/admin/randevular");
  }
  return session;
}

export async function assertAdminOrThrow(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) {
    throw new Error("Bu işlem için panel oturumu gereklidir.");
  }
  return session;
}

export async function assertManagerOrThrow(): Promise<AdminSession> {
  const session = await assertAdminOrThrow();
  if (!session.canSwitchMode && session.panelRole !== "manager") {
    throw new Error("Bu işlem yalnızca Yönetici Berber yetkisiyle yapılabilir.");
  }
  return session;
}

export async function assertKasaOrManagerOrThrow(): Promise<AdminSession> {
  const session = await assertAdminOrThrow();
  if (
    !session.canSwitchMode &&
    session.panelRole !== "manager" &&
    session.panelRole !== "kasa"
  ) {
    throw new Error(
      "Bu işlem yalnızca Kasa veya Yönetici Berber yetkisiyle yapılabilir."
    );
  }
  return session;
}
