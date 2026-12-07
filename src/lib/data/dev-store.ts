import fs from "fs";
import os from "os";
import path from "path";
import { FALLBACK_GALLERY, FALLBACK_SERVICES } from "@/lib/data/defaults";
import { minutesToTime, timeToMinutes } from "@/lib/utils/format";
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  BookedSlot,
  GalleryCategory,
  GalleryImage,
  KasaEntry,
  KasaEntryType,
  PaymentMethod,
} from "@/types/database";

const STORE_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), "berber-dev-data")
  : path.join(process.cwd(), ".dev-data");
const STORE_FILE = path.join(STORE_DIR, "appointments.json");
const REELS_FILE = path.join(STORE_DIR, "reels.json");
const GALLERY_FILE = path.join(STORE_DIR, "gallery.json");
const BARBERS_FILE = path.join(STORE_DIR, "barbers.json");
const KASA_FILE = path.join(STORE_DIR, "kasa.json");

function ensureStore(): Appointment[] {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      fs.writeFileSync(STORE_FILE, "[]", "utf8");
      return [];
    }
    const raw = fs.readFileSync(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as Appointment[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStore(items: Appointment[]): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(items, null, 2), "utf8");
}

function attachService(item: Appointment): Appointment {
  const svc = FALLBACK_SERVICES.find((s) => s.id === item.service_id);
  return {
    ...item,
    service: svc
      ? {
        id: svc.id,
        name: svc.name,
        price: svc.price,
        duration_minutes: svc.duration_minutes,
      }
      : item.service ?? null,
  };
}

export function getDevAppointments(): Appointment[] {
  const items = ensureStore().map(attachService);
  return items.sort((a, b) => {
    const dateCmp = b.appointment_date.localeCompare(a.appointment_date);
    if (dateCmp !== 0) return dateCmp;
    return b.start_time.localeCompare(a.start_time);
  });
}

export function getDevBookedSlots(dateStr: string): BookedSlot[] {
  return ensureStore()
    .filter(
      (a) =>
        a.appointment_date === dateStr &&
        (a.status === "pending" || a.status === "confirmed")
    )
    .map((a) => ({ start_time: a.start_time, end_time: a.end_time }));
}

export function createDevAppointment(params: {
  service_id: string;
  barber_id?: string | null;
  barber_name?: string | null;
  final_price?: number | null;
  duration_minutes?: number | null;
  customer_name: string;
  customer_phone: string;
  appointment_date: string;
  start_time: string;
  customer_note: string;
  buffer_minutes?: number;
  status?: "pending" | "confirmed";
}): { data?: Appointment; error?: string } {
  const svc = FALLBACK_SERVICES.find((s) => s.id === params.service_id);
  if (!svc) {
    return { error: "Seçilen hizmet bulunamadı." };
  }

  const startMin = timeToMinutes(params.start_time);
  const effectiveDuration =
    params.duration_minutes && params.duration_minutes > 0
      ? params.duration_minutes
      : svc.duration_minutes;
  const endMin = startMin + effectiveDuration;
  const endTime = minutesToTime(endMin);
  const buffer = params.buffer_minutes ?? 0;

  const existing = ensureStore();
  const targetBarberId = params.barber_id ?? null;
  const hasConflict = existing.some((a) => {
    if (
      a.appointment_date !== params.appointment_date ||
      (a.status !== "pending" && a.status !== "confirmed") ||
      (a.barber_id ?? null) !== targetBarberId
    ) {
      return false;
    }
    const aStart = timeToMinutes(a.start_time) - buffer;
    const aEnd = timeToMinutes(a.end_time) + buffer;
    return aStart < endMin && aEnd > startMin;
  });

  if (hasConflict) {
    return {
      error: "Bu berber için seçilen saat dilimi dolu. Lütfen başka bir saat seçin.",
    };
  }

  const now = new Date().toISOString();
  const created: Appointment = {
    id: crypto.randomUUID(),
    service_id: params.service_id,
    barber_id: params.barber_id ?? null,
    barber_name: params.barber_name ?? null,
    payment_method: null,
    final_price:
      params.final_price !== undefined && params.final_price !== null
        ? Number(params.final_price)
        : null,
    customer_name: params.customer_name.trim(),
    customer_phone: params.customer_phone.trim(),
    appointment_date: params.appointment_date,
    start_time: `${params.start_time}:00`,
    end_time: `${endTime}:00`,
    status: params.status ?? "pending",
    customer_note: params.customer_note.trim(),
    admin_note: "",
    created_at: now,
    updated_at: now,
    service: {
      id: svc.id,
      name: svc.name,
      price: svc.price,
      duration_minutes: svc.duration_minutes,
    },
  };

  writeStore([created, ...existing]);
  return { data: created };
}

export function updateDevAppointmentStatus(params: {
  id: string;
  status: AppointmentStatus;
  admin_note?: string;
  barber_id?: string | null;
  barber_name?: string | null;
  payment_method?: PaymentMethod | null;
  final_price?: number | null;
}): boolean {
  const items = ensureStore();
  const idx = items.findIndex((a) => a.id === params.id);
  if (idx === -1) return false;

  items[idx] = {
    ...items[idx],
    status: params.status,
    ...(typeof params.admin_note === "string"
      ? { admin_note: params.admin_note.trim() }
      : {}),
    ...(params.barber_id !== undefined ? { barber_id: params.barber_id } : {}),
    ...(params.barber_name !== undefined
      ? { barber_name: params.barber_name }
      : {}),
    ...(params.payment_method !== undefined
      ? { payment_method: params.payment_method }
      : {}),
    ...(params.final_price !== undefined
      ? { final_price: params.final_price }
      : {}),
    updated_at: new Date().toISOString(),
  };

  writeStore(items);
  return true;
}

export function getDevReelUrls(): string[] {
  try {
    if (!fs.existsSync(REELS_FILE)) return [];
    const raw = fs.readFileSync(REELS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((item) => (typeof item === "string" ? item.trim() : ""))
      : [];
  } catch {
    return [];
  }
}

export function saveDevReelUrls(urls: string[]): string[] {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  const normalized = urls.slice(0, 4).map((u) => u.trim());
  fs.writeFileSync(REELS_FILE, JSON.stringify(normalized, null, 2), "utf8");
  return normalized;
}

function ensureGalleryStore(): GalleryImage[] {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    if (!fs.existsSync(GALLERY_FILE)) {
      fs.writeFileSync(
        GALLERY_FILE,
        JSON.stringify(FALLBACK_GALLERY, null, 2),
        "utf8"
      );
      return [...FALLBACK_GALLERY];
    }
    const raw = fs.readFileSync(GALLERY_FILE, "utf8");
    const parsed = JSON.parse(raw) as GalleryImage[];
    return Array.isArray(parsed) ? parsed : [...FALLBACK_GALLERY];
  } catch {
    return [...FALLBACK_GALLERY];
  }
}

function writeGalleryStore(items: GalleryImage[]): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(GALLERY_FILE, JSON.stringify(items, null, 2), "utf8");
}

export function getDevGalleryImages(): GalleryImage[] {
  return ensureGalleryStore().sort((a, b) => {
    const orderCmp = a.sort_order - b.sort_order;
    if (orderCmp !== 0) return orderCmp;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function addDevGalleryImage(params: {
  storage_path: string;
  alt_text: string;
  caption: string;
  category: GalleryCategory;
  sort_order: number;
  is_visible: boolean;
}): GalleryImage {
  const items = ensureGalleryStore();
  const created: GalleryImage = {
    id: crypto.randomUUID(),
    storage_path: params.storage_path,
    alt_text: params.alt_text.trim(),
    caption: params.caption.trim(),
    category: params.category,
    sort_order: params.sort_order,
    is_visible: params.is_visible,
    created_at: new Date().toISOString(),
  };
  writeGalleryStore([created, ...items]);
  return created;
}

export function updateDevGalleryImage(params: {
  id: string;
  is_visible: boolean;
  sort_order: number;
  alt_text: string;
  caption: string;
}): boolean {
  const items = ensureGalleryStore();
  const idx = items.findIndex((img) => img.id === params.id);
  if (idx === -1) return false;
  items[idx] = {
    ...items[idx],
    is_visible: params.is_visible,
    sort_order: params.sort_order,
    alt_text: params.alt_text.trim(),
    caption: params.caption.trim(),
  };
  writeGalleryStore(items);
  return true;
}

export function deleteDevGalleryImage(id: string): boolean {
  const items = ensureGalleryStore();
  const target = items.find((img) => img.id === id);
  if (!target) return false;

  if (target.storage_path.startsWith("/media/gallery/custom-")) {
    const absPath = path.join(
      process.cwd(),
      "public",
      target.storage_path.replace(/^\/+/, "")
    );
    if (fs.existsSync(absPath)) {
      try {
        fs.unlinkSync(absPath);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  writeGalleryStore(items.filter((img) => img.id !== id));
  return true;
}

// --- Barbers (Düz Berberler) ---

function ensureBarbersStore(): Barber[] {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    if (!fs.existsSync(BARBERS_FILE)) {
      const now = new Date().toISOString();
      const seeded: Barber[] = [
        {
          id: "barber-mustafa-kemal",
          name: "Mustafa Kemal",
          title: "BERBER",
          pin: "1234",
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: "barber-umut-kala",
          name: "Umut Kala",
          title: "BERBER",
          pin: "1234",
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: "barber-omer-tekin",
          name: "Ömer Tekin",
          title: "BERBER",
          pin: "1234",
          is_active: true,
          created_at: now,
          updated_at: now,
        },
        {
          id: "barber-emre-kaya",
          name: "Emre Kaya",
          title: "BERBER",
          pin: "1234",
          is_active: true,
          created_at: now,
          updated_at: now,
        },
      ];
      fs.writeFileSync(BARBERS_FILE, JSON.stringify(seeded, null, 2), "utf8");
      return seeded;
    }
    const raw = fs.readFileSync(BARBERS_FILE, "utf8");
    const parsed = JSON.parse(raw) as Barber[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeBarbersStore(items: Barber[]): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(BARBERS_FILE, JSON.stringify(items, null, 2), "utf8");
}

export function getDevBarbers(): Barber[] {
  return ensureBarbersStore().sort((a, b) =>
    a.name.localeCompare(b.name, "tr")
  );
}

export function getDevActiveBarbers(): Barber[] {
  return getDevBarbers().filter((b) => b.is_active);
}

export function getDevBarberById(id: string): Barber | null {
  return ensureBarbersStore().find((b) => b.id === id) ?? null;
}

export function upsertDevBarber(params: {
  id?: string;
  name: string;
  title: string;
  pin: string;
  is_active: boolean;
}): Barber {
  const items = ensureBarbersStore();
  const now = new Date().toISOString();

  if (params.id) {
    const idx = items.findIndex((b) => b.id === params.id);
    if (idx !== -1) {
      items[idx] = {
        ...items[idx],
        name: params.name.trim(),
        title: params.title.trim() || "Berber",
        pin: params.pin.trim(),
        is_active: params.is_active,
        updated_at: now,
      };
      writeBarbersStore(items);
      return items[idx];
    }
  }

  const created: Barber = {
    id: crypto.randomUUID(),
    name: params.name.trim(),
    title: params.title.trim() || "Berber",
    pin: params.pin.trim(),
    is_active: params.is_active,
    created_at: now,
    updated_at: now,
  };

  writeBarbersStore([...items, created]);
  return created;
}

export function deleteDevBarber(id: string): boolean {
  const items = ensureBarbersStore();
  const target = items.find((b) => b.id === id);
  if (!target) return false;
  const hasHistory =
    ensureStore().some((a) => a.barber_id === id) ||
    ensureKasaStore().some((k) => k.barber_id === id);
  if (hasHistory) {
    const updated = items.map((b) =>
      b.id === id
        ? {
            ...b,
            is_active: false,
            title: "__DELETED__",
            pin: `deleted-${Date.now()}`,
          }
        : b
    );
    writeBarbersStore(updated);
    return true;
  }
  const next = items.filter((b) => b.id !== id);
  writeBarbersStore(next);
  return true;
}

// --- Kasa (Cash Register Entries) ---

function ensureKasaStore(): KasaEntry[] {
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    if (!fs.existsSync(KASA_FILE)) {
      fs.writeFileSync(KASA_FILE, "[]", "utf8");
      return [];
    }
    const raw = fs.readFileSync(KASA_FILE, "utf8");
    const parsed = JSON.parse(raw) as KasaEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeKasaStore(items: KasaEntry[]): void {
  if (!fs.existsSync(STORE_DIR)) {
    fs.mkdirSync(STORE_DIR, { recursive: true });
  }
  fs.writeFileSync(KASA_FILE, JSON.stringify(items, null, 2), "utf8");
}

export function getDevKasaEntries(): KasaEntry[] {
  return ensureKasaStore().sort((a, b) => {
    const dateCmp = b.entry_date.localeCompare(a.entry_date);
    if (dateCmp !== 0) return dateCmp;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function createDevKasaEntry(params: {
  type: KasaEntryType;
  amount: number;
  payment_method: PaymentMethod;
  description: string;
  entry_date: string;
  barber_id?: string | null;
  barber_name?: string | null;
  appointment_id?: string | null;
  created_by: string;
}): KasaEntry {
  const items = ensureKasaStore();
  const created: KasaEntry = {
    id: crypto.randomUUID(),
    type: params.type,
    amount: Number(params.amount),
    payment_method: params.payment_method,
    description: params.description.trim(),
    entry_date: params.entry_date,
    barber_id: params.barber_id ?? null,
    barber_name: params.barber_name ?? null,
    appointment_id: params.appointment_id ?? null,
    created_by: params.created_by,
    created_at: new Date().toISOString(),
  };
  writeKasaStore([created, ...items]);
  return created;
}

export function deleteDevKasaEntry(id: string): boolean {
  const items = ensureKasaStore();
  const next = items.filter((e) => e.id !== id);
  if (next.length === items.length) return false;
  writeKasaStore(next);
  return true;
}
