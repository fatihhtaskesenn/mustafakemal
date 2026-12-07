import { z } from "zod";
import { isValidTurkishPhone, normalizeTurkishPhone } from "@/lib/utils/format";

export const appointmentSchema = z.object({
  service_id: z.string().uuid("Lütfen geçerli bir hizmet seçin."),
  appointment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Lütfen geçerli bir tarih seçin."),
  start_time: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Lütfen geçerli bir saat seçin."),
  customer_name: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalıdır.")
    .max(80, "Ad soyad en fazla 80 karakter olabilir."),
  customer_phone: z
    .string()
    .trim()
    .refine(isValidTurkishPhone, {
      message: "Geçerli bir cep telefonu numarası girin (ör. 0532 555 01 42).",
    })
    .transform(normalizeTurkishPhone),
  customer_note: z
    .string()
    .trim()
    .max(300, "Not en fazla 300 karakter olabilir.")
    .optional()
    .default(""),
});

export type AppointmentFormValues = z.input<typeof appointmentSchema>;

export const adminAppointmentSchema = appointmentSchema.extend({
  customer_phone: z
    .string()
    .trim()
    .optional()
    .default("")
    .refine((val) => !val || isValidTurkishPhone(val), {
      message: "Geçerli bir cep telefonu numarası girin (ör. 0532 555 01 42).",
    })
    .transform((val) => (val ? normalizeTurkishPhone(val) : "")),
});

export const contactMessageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Adınız en az 2 karakter olmalıdır.")
    .max(80, "Adınız en fazla 80 karakter olabilir."),
  contact: z
    .string()
    .trim()
    .min(5, "Telefon veya e-posta bilgisi girin.")
    .max(120, "İletişim bilgisi en fazla 120 karakter olabilir."),
  message: z
    .string()
    .trim()
    .min(10, "Mesajınız en az 10 karakter olmalıdır.")
    .max(1000, "Mesajınız en fazla 1000 karakter olabilir."),
});

export type ContactMessageFormValues = z.infer<typeof contactMessageSchema>;

export const serviceSchema = z.object({
  name: z.string().trim().min(2, "Hizmet adı en az 2 karakter olmalıdır.").max(80),
  description: z.string().trim().max(400).default(""),
  price: z.coerce.number().min(0, "Fiyat 0 veya daha büyük olmalıdır."),
  duration_minutes: z.coerce
    .number()
    .int()
    .min(5, "Süre en az 5 dakika olmalıdır.")
    .max(480, "Süre en fazla 480 dakika olabilir."),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().min(0).default(0),
});

export const loginSchema = z.object({
  login_type: z.enum(["manager", "barber", "kasa"]).default("manager"),
  barber_id: z.string().optional().default(""),
  password: z.string().optional().default(""),
});

export const barberSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Berber adı en az 2 karakter olmalıdır.")
    .max(60, "Berber adı en fazla 60 karakter olabilir."),
  title: z.string().trim().max(60).optional().default("Berber"),
  pin: z
    .string()
    .trim()
    .max(32, "Giriş şifresi/PIN en fazla 32 karakter olabilir.")
    .optional()
    .default("1234")
    .transform((v) => (v && v.length >= 1 ? v : "1234")),
  is_active: z.boolean().default(true),
});

export const kasaEntrySchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: z.coerce
    .number()
    .positive("Tutar 0'dan büyük olmalıdır."),
  payment_method: z.enum(["cash", "card", "transfer", "debt"]).default("cash"),
  description: z
    .string()
    .trim()
    .min(2, "Açıklama en az 2 karakter olmalıdır.")
    .max(200, "Açıklama en fazla 200 karakter olabilir."),
  entry_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Geçerli bir tarih seçin."),
  barber_id: z.string().optional().default(""),
});

export const specialClosedDateSchema = z.object({
  closed_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Geçerli bir tarih seçin."),
  reason: z.string().trim().max(120).optional().default(""),
});

export const galleryImageSchema = z.object({
  alt_text: z.string().trim().min(2, "Alt metin en az 2 karakter olmalıdır.").max(140),
  caption: z.string().trim().max(180).optional().default(""),
  category: z.enum(["sac", "sakal", "oncesi_sonrasi", "mekan", "detay"]),
  sort_order: z.coerce.number().int().min(0).default(0),
  is_visible: z.boolean().default(true),
});
