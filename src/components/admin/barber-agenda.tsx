"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Phone,
  Check,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  BookOpen,
  MessageCircle,
  Trash2,
} from "lucide-react";
import type {
  Appointment,
  PaymentMethod,
  Service,
  WorkingHours,
} from "@/types/database";
import {
  createAdminAppointmentAction,
  updateAppointmentStatusAction,
} from "@/app/actions/admin";
import {
  addDaysToDateString,
  formatDateTr,
  formatPrice,
  formatTimeShort,
  getDayKeyFromDateString,
  minutesToTime,
  timeToMinutes,
} from "@/lib/utils/format";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

export function BarberAgenda({
  initialAppointments,
  services,
  todayStr,
  workingHours,
  slotIntervalMinutes,
  barberName,
}: {
  initialAppointments: Appointment[];
  services: Service[];
  todayStr: string;
  workingHours: WorkingHours;
  slotIntervalMinutes: number;
  barberName: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Selected appointment quick sheet
  const [activeAppt, setActiveAppt] = useState<Appointment | null>(null);
  const [finalPrice, setFinalPrice] = useState("");

  // Manual Appointment Modal
  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newServiceId, setNewServiceId] = useState(services[0]?.id ?? "");
  const [newPrice, setNewPrice] = useState("");
  const [newDuration, setNewDuration] = useState(
    String(services[0]?.duration_minutes || 30)
  );
  const [newTime, setNewTime] = useState("10:00");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newNote, setNewNote] = useState("");

  const daySchedule = useMemo(() => {
    const dayKey = getDayKeyFromDateString(selectedDate);
    return workingHours[dayKey];
  }, [selectedDate, workingHours]);

  const dayAppointments = useMemo(() => {
    return initialAppointments
      .filter(
        (a) =>
          a.appointment_date === selectedDate &&
          a.status !== "cancelled" &&
          a.status !== "no_show"
      )
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [initialAppointments, selectedDate]);

  const timeSlots = useMemo(() => {
    const openMin = daySchedule?.is_open
      ? timeToMinutes(daySchedule.open)
      : 9 * 60;
    const closeMin = daySchedule?.is_open
      ? timeToMinutes(daySchedule.close)
      : 20 * 60;
    const step = Math.max(15, slotIntervalMinutes || 30);
    const slotSet = new Set<string>();
    for (let m = openMin; m < closeMin; m += step) {
      slotSet.add(minutesToTime(m));
    }
    for (const appt of dayAppointments) {
      slotSet.add(formatTimeShort(appt.start_time));
      const endMin = timeToMinutes(appt.end_time);
      if (endMin > openMin && endMin < closeMin) {
        slotSet.add(formatTimeShort(appt.end_time));
      }
    }
    return Array.from(slotSet).sort(
      (a, b) => timeToMinutes(a) - timeToMinutes(b)
    );
  }, [daySchedule, slotIntervalMinutes, dayAppointments]);

  const openSlotModal = (time: string) => {
    const activeSvc = services.find((s) => s.id === newServiceId) ?? services[0];
    setNewTime(time);
    setNewPrice("");
    setNewDuration(String(activeSvc?.duration_minutes || 30));
    setNewName("");
    setNewPhone("");
    setNewNote("");
    setAddOpen(true);
  };

  const openApptSheet = (appt: Appointment) => {
    setActiveAppt(appt);
    setFinalPrice(
      appt.final_price !== undefined && appt.final_price !== null
        ? String(appt.final_price)
        : ""
    );
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDuration = Number(newDuration);
    if (
      !Number.isInteger(parsedDuration) ||
      parsedDuration < 15 ||
      parsedDuration > 480 ||
      parsedDuration % 15 !== 0
    ) {
      toast({
        title: "Geçersiz Süre",
        description: "İşlem süresi 15 ve 15'in katları olmalıdır (15, 30, 45, 60...).",
        type: "error",
      });
      return;
    }
    setCreating(true);
    const parsedPrice =
      newPrice.trim() !== "" && !Number.isNaN(Number(newPrice))
        ? Number(newPrice)
        : null;
    const res = await createAdminAppointmentAction({
      service_id: newServiceId,
      final_price: parsedPrice,
      duration_minutes: parsedDuration,
      appointment_date: selectedDate,
      start_time: newTime,
      customer_name: newName,
      customer_phone: newPhone,
      customer_note: newNote,
    });
    setCreating(false);

    if (!res.success) {
      toast({ title: "Eklenemedi", description: res.message, type: "error" });
      return;
    }

    toast({ title: "Eklendi", description: res.message, type: "success" });
    setAddOpen(false);
    router.refresh();
  };

  const handleCompleteWithMethod = async (method: PaymentMethod) => {
    if (!activeAppt) return;
    setBusyId(activeAppt.id);
    const res = await updateAppointmentStatusAction({
      id: activeAppt.id,
      status: "completed",
      payment_method: method,
      final_price: Number(finalPrice) || activeAppt.service?.price || 0,
    });
    setBusyId(null);
    setActiveAppt(null);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({
      title: method === "debt" ? "Borç Olarak Kaydedildi" : "Tamamlandı",
      description:
        method === "debt"
          ? "İşlem borç/veresiye olarak işlendi."
          : "İşlem cironuza işlendi.",
      type: "success",
    });
    router.refresh();
  };

  const buildWhatsAppReminderUrl = (appt: Appointment) => {
    const digits = (appt.customer_phone || "").replace(/\D/g, "");
    const waPhone = digits.startsWith("90")
      ? digits
      : digits.startsWith("0")
        ? `90${digits.slice(1)}`
        : `90${digits}`;
    const text = `Merhaba ${appt.customer_name}, ${formatDateTr(
      appt.appointment_date
    )} saat ${formatTimeShort(appt.start_time)} için ${
      appt.service?.name ?? "berber"
    } randevunuzu hatırlatmak isteriz. Görüşmek üzere! -Mustafa Kemal Hair Studio`;
    return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
  };

  const handleCancel = async () => {
    if (!activeAppt) return;
    setBusyId(activeAppt.id);
    const res = await updateAppointmentStatusAction({
      id: activeAppt.id,
      status: "cancelled",
    });
    setBusyId(null);
    setActiveAppt(null);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({ title: "İptal Edildi", description: res.message, type: "success" });
    router.refresh();
  };

  const dateLabel =
    selectedDate === todayStr
      ? `${formatDateTr(selectedDate)} • Bugün`
      : formatDateTr(selectedDate);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Date Navigation Bar */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-accent/20 bg-surface/80 px-3 py-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSelectedDate(addDaysToDateString(selectedDate, -1))}
          aria-label="Önceki gün"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 transition-colors cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="text-center">
          <p className="font-display text-sm sm:text-base font-bold text-ink">
            {dateLabel}
          </p>
          <p className="text-[11px] text-ink-muted">
            {dayAppointments.length} randevu • boş saate dokunun, randevu açın
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSelectedDate(addDaysToDateString(selectedDate, 1))}
          aria-label="Sonraki gün"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 transition-colors cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Time-Slot Agenda Timeline */}
      <div className="divide-y divide-border-subtle/50 rounded-2xl border border-border-subtle bg-surface/50 backdrop-blur-sm overflow-hidden">
        {timeSlots.map((slot) => {
          const slotMin = timeToMinutes(slot);
          const startingAppt = dayAppointments.find(
            (a) => timeToMinutes(a.start_time) === slotMin
          );
          const coveredByEarlier = dayAppointments.find(
            (a) =>
              timeToMinutes(a.start_time) < slotMin &&
              timeToMinutes(a.end_time) > slotMin
          );

          const isHourMark = slot.endsWith(":00");

          return (
            <div key={slot} className="flex min-h-[54px] items-stretch">
              {/* Time label column */}
              <div className="w-16 shrink-0 border-r border-border-subtle/50 px-2.5 py-3 text-right">
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    isHourMark
                      ? "font-bold text-ink"
                      : "font-medium text-ink-muted"
                  )}
                >
                  {slot}
                </span>
              </div>

              {/* Slot content */}
              <div className="flex-1 p-1.5">
                {startingAppt ? (
                  <button
                    type="button"
                    onClick={() => openApptSheet(startingAppt)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left shadow-md transition-transform active:scale-[0.99] cursor-pointer",
                      startingAppt.status === "completed"
                        ? "bg-gradient-to-r from-emerald-600/90 to-emerald-700/90 text-white"
                        : "bg-gradient-to-r from-[#f3d47c] via-[#d8a74a] to-[#b8862b] text-[#140e08]"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold truncate">
                        {formatTimeShort(startingAppt.start_time)} -{" "}
                        {formatTimeShort(startingAppt.end_time)} •{" "}
                        {startingAppt.customer_name}
                      </p>
                      <p
                        className={cn(
                          "text-xs truncate",
                          startingAppt.status === "completed"
                            ? "text-white/85"
                            : "text-[#2b1f0b]/80"
                        )}
                      >
                        {startingAppt.service?.name ?? "Hizmet"}
                        {startingAppt.final_price !== undefined &&
                        startingAppt.final_price !== null
                          ? ` • ${formatPrice(startingAppt.final_price)}`
                          : ""}
                      </p>
                    </div>
                    {startingAppt.status === "completed" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                        <Check className="h-3 w-3" /> Tamam
                      </span>
                    )}
                  </button>
                ) : coveredByEarlier ? (
                  <button
                    type="button"
                    onClick={() => openApptSheet(coveredByEarlier)}
                    className="h-full w-full rounded-lg bg-accent/10 border border-dashed border-accent/25 px-3 py-2 text-left text-[11px] text-ink-muted flex items-center hover:border-accent/50 transition-colors cursor-pointer"
                  >
                    Devam ediyor ({coveredByEarlier.customer_name})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSlotModal(slot)}
                    className="group flex h-full w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs text-transparent hover:bg-muted/40 hover:text-ink-muted transition-colors cursor-pointer"
                  >
                    <span>+ {barberName} için randevu ekle</span>
                    <Plus className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Manual Appointment Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-border-subtle bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Yeni Randevu Ekle
                </h2>
                <p className="text-xs text-ink-secondary">
                  {formatDateTr(selectedDate)} • Saat {newTime}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleManualCreate} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">
                  Hizmet Seçin
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {services.map((s) => {
                    const selected = newServiceId === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setNewServiceId(s.id)}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-xs font-semibold transition-all cursor-pointer",
                          selected
                            ? "border-accent bg-accent text-white shadow-xs"
                            : "border-border-subtle bg-muted/60 text-ink-secondary hover:text-ink"
                        )}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Fiyat (₺)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Örn. 700"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Saat
                  </label>
                  <Input
                    type="time"
                    required
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Telefon (Opsiyonel)
                  </label>
                  <Input
                    type="tel"
                    placeholder="0532..."
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-ink">
                  İşlem Süresi (dk) — 15&apos;in katları
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[15, 30, 45, 60].map((mins) => {
                    const active = Number(newDuration) === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setNewDuration(String(mins))}
                        className={cn(
                          "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                          active
                            ? "border-accent bg-accent text-white"
                            : "border-border-subtle bg-surface-elevated text-ink-secondary hover:text-ink"
                        )}
                      >
                        {mins} dk
                      </button>
                    );
                  })}
                  <Input
                    type="number"
                    min="15"
                    max="480"
                    step="15"
                    required
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    className="h-8 w-24 text-xs"
                    placeholder="Örn. 75"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink">
                  Müşteri Ad Soyad
                </label>
                <Input
                  required
                  placeholder="Örn. Ali Yılmaz"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-ink">
                  Not (Opsiyonel)
                </label>
                <Textarea
                  rows={2}
                  placeholder="Kesim notu..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAddOpen(false)}
                >
                  Vazgeç
                </Button>
                <Button type="submit" disabled={creating}>
                  {creating ? "Ekleniyor..." : "Takvime Ekle"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Appointment Action Sheet */}
      {activeAppt && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-accent/25 bg-surface p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {formatTimeShort(activeAppt.start_time)}–
                  {formatTimeShort(activeAppt.end_time)} •{" "}
                  {activeAppt.service?.name ?? "Hizmet"}
                </p>
                <p className="text-xs text-ink-secondary mt-0.5 flex items-center gap-1.5">
                  <span>{activeAppt.customer_name}</span>
                  {activeAppt.customer_phone && (
                    <>
                      <span>•</span>
                      <a
                        href={`tel:${activeAppt.customer_phone}`}
                        className="text-accent hover:underline inline-flex items-center gap-1"
                      >
                        <Phone className="h-3 w-3" />
                        {activeAppt.customer_phone}
                      </a>
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAppt(null)}
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeAppt.status !== "completed" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Alınan Ücret ₺
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="Örn. 700"
                    value={finalPrice}
                    onChange={(e) => setFinalPrice(e.target.value)}
                    className="h-12 text-base font-semibold bg-muted/70 border-accent/30"
                  />
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs text-ink-secondary">
                    İşlem bitti → ödeme türünü seçin:
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => handleCompleteWithMethod("cash")}
                      className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
                    >
                      <Banknote className="h-4 w-4" />
                      <span>Nakit</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => handleCompleteWithMethod("card")}
                      className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
                    >
                      <CreditCard className="h-4 w-4" />
                      <span>Kredi Kartı</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => handleCompleteWithMethod("transfer")}
                      className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md transition-transform active:scale-[0.97] cursor-pointer disabled:opacity-50"
                    >
                      <ArrowRightLeft className="h-4 w-4" />
                      <span>IBAN</span>
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busyId)}
                      onClick={() => handleCompleteWithMethod("debt")}
                      className="flex items-center justify-center gap-2 rounded-xl border border-accent/35 bg-muted/70 py-3.5 px-3 text-sm font-bold text-ink hover:border-accent/70 transition-all active:scale-[0.97] cursor-pointer disabled:opacity-50"
                    >
                      <BookOpen className="h-4 w-4 text-accent" />
                      <span>Borç Yaz</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border-subtle">
              <a
                href={buildWhatsAppReminderUrl(activeAppt)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface/60 py-2.5 text-xs font-semibold text-ink hover:border-accent/40 transition-colors"
              >
                <MessageCircle className="h-4 w-4 text-accent" />
                <span>Hatırlat</span>
              </a>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={handleCancel}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface/60 py-2.5 text-xs font-semibold text-red-300 hover:border-red-500/40 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>Sil</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveAppt(null)}
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface/60 py-2.5 text-xs font-semibold text-ink-secondary hover:text-ink transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
                <span>Kapat</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
