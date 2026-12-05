"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Plus,
  CheckCheck,
  X,
  Phone,
  Clock,
  User,
  Scissors,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  BookOpen,
} from "lucide-react";
import type {
  Appointment,
  AppointmentStatus,
  Barber,
  PanelRole,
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
import { AppointmentStatusBadge } from "./status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

type ViewMode = "daily" | "archive";

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Nakit",
  card: "Kredi Kartı",
  transfer: "IBAN",
  debt: "Borç",
};

const PAYMENT_STYLES: Record<PaymentMethod, string> = {
  cash: "border-emerald-500/40 bg-emerald-500/20 text-emerald-300",
  card: "border-sky-500/40 bg-sky-500/20 text-sky-300",
  transfer: "border-amber-500/40 bg-amber-500/20 text-amber-300",
  debt: "border-red-500/40 bg-red-500/20 text-red-300",
};

export function AppointmentsManager({
  initialAppointments,
  services,
  barbers = [],
  panelRole = "manager",
  todayStr,
  workingHours,
  slotIntervalMinutes,
}: {
  initialAppointments: Appointment[];
  services: Service[];
  barbers?: Barber[];
  panelRole?: PanelRole;
  todayStr: string;
  workingHours: WorkingHours;
  slotIntervalMinutes: number;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<ViewMode>("daily");
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [selectedBarberId, setSelectedBarberId] = useState<string>("all");
  const [showEmptySlots, setShowEmptySlots] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);

  // Complete Payment Modal
  const [completeTarget, setCompleteTarget] = useState<Appointment | null>(
    null
  );
  const [completePrice, setCompletePrice] = useState<string>("");

  // Manual Appointment Modal
  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newServiceId, setNewServiceId] = useState(services[0]?.id ?? "");
  const [newBarberId, setNewBarberId] = useState(barbers[0]?.id ?? "");
  const [newPrice, setNewPrice] = useState("");
  const [newDate, setNewDate] = useState(todayStr);
  const [newTime, setNewTime] = useState("10:00");
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newNote, setNewNote] = useState("");

  const openManualAdd = (date: string, time?: string) => {
    setNewDate(date);
    if (time) setNewTime(time);
    setNewPrice("");
    setNewName("");
    setNewPhone("");
    setNewNote("");
    if (!newBarberId && barbers.length > 0) {
      setNewBarberId(
        selectedBarberId !== "all" ? selectedBarberId : barbers[0].id
      );
    }
    setAddOpen(true);
  };

  const openCompleteModal = (appt: Appointment) => {
    setCompleteTarget(appt);
    setCompletePrice(
      appt.final_price !== undefined && appt.final_price !== null
        ? String(appt.final_price)
        : ""
    );
  };

  // Last 4 days + today quick pills
  const recentDays = useMemo(() => {
    return [-4, -3, -2, -1, 0].map((offset) => {
      const dateStr = addDaysToDateString(todayStr, offset);
      const label =
        offset === 0
          ? "Bugün"
          : offset === -1
            ? "Dün"
            : formatDateTr(dateStr).split(" ").slice(0, 2).join(" ");
      return { dateStr, label };
    });
  }, [todayStr]);

  // Filtered by selected barber
  const barberFiltered = useMemo(() => {
    if (selectedBarberId === "all") return initialAppointments;
    return initialAppointments.filter((a) => a.barber_id === selectedBarberId);
  }, [initialAppointments, selectedBarberId]);

  // Daily appointments for selectedDate
  const dayAppointments = useMemo(() => {
    return barberFiltered
      .filter((a) => a.appointment_date === selectedDate)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [barberFiltered, selectedDate]);

  // Archive appointments (all dates, searchable)
  const archiveAppointments = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return barberFiltered
      .filter((a) => {
        if (!q) return true;
        return (
          a.customer_name.toLocaleLowerCase("tr-TR").includes(q) ||
          a.customer_phone.includes(q) ||
          (a.barber_name ?? "").toLocaleLowerCase("tr-TR").includes(q) ||
          (a.service?.name ?? "").toLocaleLowerCase("tr-TR").includes(q)
        );
      })
      .sort((a, b) => {
        const dCmp = b.appointment_date.localeCompare(a.appointment_date);
        if (dCmp !== 0) return dCmp;
        return b.start_time.localeCompare(a.start_time);
      });
  }, [barberFiltered, search]);

  // Time slots for empty-slot view
  const timeSlots = useMemo(() => {
    const dayKey = getDayKeyFromDateString(selectedDate);
    const schedule = workingHours[dayKey];
    const openMin = schedule?.is_open ? timeToMinutes(schedule.open) : 9 * 60;
    const closeMin = schedule?.is_open
      ? timeToMinutes(schedule.close)
      : 20 * 60;
    const step = Math.max(15, slotIntervalMinutes || 30);
    const list: string[] = [];
    for (let m = openMin; m < closeMin; m += step) {
      list.push(minutesToTime(m));
    }
    return list;
  }, [selectedDate, workingHours, slotIntervalMinutes]);

  const handleStatusChange = async (
    id: string,
    status: AppointmentStatus,
    extra?: {
      payment_method?: PaymentMethod | null;
      final_price?: number | null;
    }
  ) => {
    setBusyId(id);
    const res = await updateAppointmentStatusAction({
      id,
      status,
      ...extra,
    });
    setBusyId(null);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }

    toast({ title: "Güncellendi", description: res.message, type: "success" });
    router.refresh();
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const selectedBarber = barbers.find((b) => b.id === newBarberId);
    const res = await createAdminAppointmentAction({
      service_id: newServiceId,
      barber_id: newBarberId || null,
      barber_name: selectedBarber?.name ?? null,
      final_price:
        newPrice.trim() !== "" && !Number.isNaN(Number(newPrice))
          ? Number(newPrice)
          : null,
      appointment_date: newDate,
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
    setSelectedDate(newDate);
    router.refresh();
  };

  const renderCompactSlotCard = (appt: Appointment) => {
    const isBusy = busyId === appt.id;
    const priceVal = appt.final_price;

    return (
      <div
        key={appt.id}
        className="flex flex-col justify-between gap-2.5 rounded-xl border border-border-subtle bg-surface/90 p-3 transition-colors hover:border-accent/45"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            {appt.barber_name ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent truncate">
                <User className="h-3 w-3 shrink-0" />
                <span className="truncate">{appt.barber_name}</span>
              </span>
            ) : (
              <span className="text-[11px] font-medium text-ink-muted">
                Berber atanmadı
              </span>
            )}
            <AppointmentStatusBadge status={appt.status} />
          </div>

          <div>
            <p className="font-display text-sm font-bold text-ink truncate">
              {appt.customer_name}
            </p>
            <p className="text-[11px] text-ink-secondary truncate">
              {appt.service?.name ?? "Hizmet"}
              {appt.customer_phone ? ` • ${appt.customer_phone}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border-subtle/60 pt-2">
          <div className="flex items-center gap-1.5">
            {priceVal !== undefined && priceVal !== null && (
              <span className="font-display text-base font-bold text-accent tabular-nums">
                {formatPrice(priceVal)}
              </span>
            )}
            {appt.payment_method && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold",
                  PAYMENT_STYLES[appt.payment_method]
                )}
              >
                {PAYMENT_LABELS[appt.payment_method]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {appt.status !== "completed" && appt.status !== "cancelled" && (
              <Button
                size="sm"
                disabled={isBusy}
                onClick={() => openCompleteModal(appt)}
                className="h-7 px-2 text-[11px]"
              >
                <CheckCheck className="h-3 w-3" />
                Tamamla
              </Button>
            )}
            {appt.status !== "cancelled" && (
              <button
                type="button"
                disabled={isBusy}
                title="İptal Et"
                aria-label="İptal Et"
                onClick={() => setCancelTarget(appt)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle text-red-300 hover:border-red-500/40 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderAppointmentRow = (appt: Appointment, showDate = false) => {
    const isBusy = busyId === appt.id;
    const priceVal = appt.final_price;

    return (
      <div
        key={appt.id}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/85 p-4 transition-colors hover:border-accent/35"
      >
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1 text-xs font-bold text-ink tabular-nums">
              <Clock className="h-3 w-3 text-accent" />
              {showDate ? `${formatDateTr(appt.appointment_date)} • ` : ""}
              {formatTimeShort(appt.start_time)} –{" "}
              {formatTimeShort(appt.end_time)}
            </span>

            {appt.barber_name && (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                <User className="h-3 w-3" />
                {appt.barber_name}
              </span>
            )}

            <AppointmentStatusBadge status={appt.status} />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="font-display text-base font-bold text-ink">
              {appt.customer_name}
            </p>
            {appt.customer_phone && (
              <a
                href={`tel:${appt.customer_phone}`}
                className="inline-flex items-center gap-1 text-xs text-ink-secondary hover:text-accent"
              >
                <Phone className="h-3 w-3" />
                {appt.customer_phone}
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1">
              <Scissors className="h-3 w-3 text-accent" />
              {appt.service?.name ?? "Hizmet"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="flex flex-col sm:items-end gap-1">
            {priceVal !== undefined && priceVal !== null && (
              <span className="font-display text-xl sm:text-2xl font-bold text-accent tabular-nums leading-none">
                {formatPrice(priceVal)}
              </span>
            )}
            {appt.payment_method && (
              <span
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                  PAYMENT_STYLES[appt.payment_method]
                )}
              >
                {PAYMENT_LABELS[appt.payment_method]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {appt.status !== "completed" && appt.status !== "cancelled" && (
              <Button
                size="sm"
                disabled={isBusy}
                onClick={() => openCompleteModal(appt)}
                className="h-9 px-3 text-xs"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Tamamla
              </Button>
            )}
            {appt.status !== "cancelled" && (
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => setCancelTarget(appt)}
                className="h-9 px-2.5 text-xs text-red-300 hover:border-red-500/40"
              >
                <X className="h-3.5 w-3.5" />
                İptal
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            Randevu Kayıtları
          </h1>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Hangi berberin hangi saatte hangi müşteriyi aldığı ve tüm geçmiş
            kayıtlar.
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={() => openManualAdd(selectedDate)}
        >
          <Plus className="h-4 w-4" />
          Manuel Randevu Ekle
        </Button>
      </div>

      {/* View Mode & Barber Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-muted/70 p-1">
          <button
            type="button"
            onClick={() => setViewMode("daily")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              viewMode === "daily"
                ? "bg-brand text-white shadow-xs"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Günlük Görünüm
          </button>
          <button
            type="button"
            onClick={() => setViewMode("archive")}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              viewMode === "archive"
                ? "bg-brand text-white shadow-xs"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Tüm Arşiv ({barberFiltered.length})
          </button>
        </div>

        {barbers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedBarberId("all")}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                selectedBarberId === "all"
                  ? "bg-accent text-white"
                  : "border border-border-subtle bg-surface/70 text-ink-secondary hover:text-ink"
              )}
            >
              Tümü
            </button>
            {barbers.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBarberId(b.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                  selectedBarberId === b.id
                    ? "bg-accent text-white"
                    : "border border-border-subtle bg-surface/70 text-ink-secondary hover:text-ink"
                )}
              >
                {b.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Daily View */}
      {viewMode === "daily" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/75 px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate(addDaysToDateString(selectedDate, -1))
                  }
                  aria-label="Önceki gün"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="h-9 w-auto text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSelectedDate(addDaysToDateString(selectedDate, 1))
                  }
                  aria-label="Sonraki gün"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-subtle bg-muted/60 text-ink hover:border-accent/50 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* Quick last 4 days + Today */}
              <div className="flex flex-wrap items-center gap-1">
                {recentDays.map((d) => (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(d.dateStr)}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      selectedDate === d.dateStr
                        ? "bg-brand text-white shadow-xs"
                        : "bg-muted/60 text-ink-secondary hover:text-ink"
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={showEmptySlots}
                onChange={(e) => setShowEmptySlots(e.target.checked)}
                className="h-4 w-4 rounded accent-accent"
              />
              Boş saatleri göster
            </label>
          </div>

          {!showEmptySlots ? (
            dayAppointments.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center space-y-3">
                  <p className="text-sm text-ink-secondary">
                    {formatDateTr(selectedDate)} tarihinde kayıtlı randevu
                    bulunmuyor.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openManualAdd(selectedDate)}
                  >
                    <Plus className="h-4 w-4" />
                    Bu Güne Randevu Ekle
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2.5">
                {dayAppointments.map((appt) => renderAppointmentRow(appt, false))}
              </div>
            )
          ) : (
            <div className="divide-y divide-border-subtle/50 rounded-2xl border border-border-subtle bg-surface/65 overflow-hidden">
              {timeSlots.map((slot) => {
                const slotMin = timeToMinutes(slot);
                const slotAppts = dayAppointments.filter(
                  (a) =>
                    timeToMinutes(a.start_time) === slotMin &&
                    a.status !== "cancelled"
                );
                return (
                  <div
                    key={slot}
                    className="flex flex-col sm:flex-row sm:items-start gap-2.5 p-3"
                  >
                    <div className="flex items-center justify-between sm:w-20 sm:flex-col sm:items-start shrink-0 gap-1 pt-0.5">
                      <span className="text-xs font-bold text-ink tabular-nums">
                        {slot}
                      </span>
                      {slotAppts.length > 0 && (
                        <button
                          type="button"
                          onClick={() => openManualAdd(selectedDate, slot)}
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-accent hover:underline cursor-pointer"
                        >
                          <Plus className="h-3 w-3" /> Ekle
                        </button>
                      )}
                    </div>
                    <div className="flex-1">
                      {slotAppts.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => openManualAdd(selectedDate, slot)}
                          className="flex w-full items-center justify-between rounded-xl border border-dashed border-border-subtle px-3 py-2 text-xs text-ink-muted hover:border-accent/40 hover:text-ink transition-colors cursor-pointer"
                        >
                          <span>Boş saat</span>
                          <span className="inline-flex items-center gap-1 text-accent font-medium">
                            <Plus className="h-3.5 w-3.5" /> Ekle
                          </span>
                        </button>
                      ) : (
                        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {slotAppts.map((appt) => renderCompactSlotCard(appt))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Archive View (All Past & Future Appointments) */
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <Input
              placeholder="Müşteri adı, telefon, berber veya hizmet ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>

          {archiveAppointments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-ink-secondary">
                Aramanızla eşleşen randevu kaydı bulunamadı.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2.5">
              {archiveAppointments.map((appt) =>
                renderAppointmentRow(appt, true)
              )}
            </div>
          )}
        </div>
      )}

      {/* Manual Appointment Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-border-subtle bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink">
                Manuel Randevu Ekle
              </h2>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleManualCreate} className="space-y-3.5">
              {panelRole === "manager" && barbers.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-ink">
                    Berber Seçimi
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {barbers.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setNewBarberId(b.id)}
                        className={cn(
                          "rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                          newBarberId === b.id
                            ? "border-accent bg-accent text-white"
                            : "border-border-subtle bg-muted/60 text-ink-secondary hover:text-ink"
                        )}
                      >
                        {b.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Hizmet
                  </label>
                  <select
                    required
                    value={newServiceId}
                    onChange={(e) => setNewServiceId(e.target.value)}
                    className="h-11 w-full rounded-xl border border-border-strong bg-muted/70 px-3 text-sm text-ink"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.duration_minutes} dk)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Fiyat (₺)
                  </label>
                  <Input
                    type="number"
                    min="0"
                    placeholder="700"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">
                    Tarih
                  </label>
                  <Input
                    type="date"
                    required
                    value={newDate}
                    onChange={(e) => setNewDate(e.target.value)}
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
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                    Telefon
                  </label>
                  <Input
                    type="tel"
                    required
                    placeholder="0532..."
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                  />
                </div>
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

      {/* Cancel Confirm */}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Randevuyu İptal Et"
        description={
          cancelTarget
            ? `${cancelTarget.customer_name} (${formatDateTr(cancelTarget.appointment_date)} ${formatTimeShort(cancelTarget.start_time)}) randevusunu iptal etmek istediğinize emin misiniz?`
            : ""
        }
        confirmLabel="İptal Et"
        loading={Boolean(busyId)}
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (!cancelTarget) return;
          const targetId = cancelTarget.id;
          setCancelTarget(null);
          await handleStatusChange(targetId, "cancelled");
        }}
      />

      {/* Complete & Payment Method Modal */}
      {completeTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-accent/25 bg-surface p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {formatTimeShort(completeTarget.start_time)}–
                  {formatTimeShort(completeTarget.end_time)} •{" "}
                  {completeTarget.service?.name ?? "Hizmet"}
                </p>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {completeTarget.customer_name}
                  {completeTarget.barber_name
                    ? ` • ${completeTarget.barber_name}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompleteTarget(null)}
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Alınan Ücret ₺
              </label>
              <Input
                type="number"
                min="0"
                placeholder="Örn. 700"
                value={completePrice}
                onChange={(e) => setCompletePrice(e.target.value)}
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
                  onClick={async () => {
                    const t = completeTarget;
                    setCompleteTarget(null);
                    await handleStatusChange(t.id, "completed", {
                      payment_method: "cash",
                      final_price:
                        Number(completePrice) || t.service?.price || 0,
                    });
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-3 text-sm font-bold text-[#140e08] shadow-md cursor-pointer"
                >
                  <Banknote className="h-4 w-4" />
                  <span>Nakit</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const t = completeTarget;
                    setCompleteTarget(null);
                    await handleStatusChange(t.id, "completed", {
                      payment_method: "card",
                      final_price:
                        Number(completePrice) || t.service?.price || 0,
                    });
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-3 text-sm font-bold text-[#140e08] shadow-md cursor-pointer"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Kredi Kartı</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const t = completeTarget;
                    setCompleteTarget(null);
                    await handleStatusChange(t.id, "completed", {
                      payment_method: "transfer",
                      final_price:
                        Number(completePrice) || t.service?.price || 0,
                    });
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-3 text-sm font-bold text-[#140e08] shadow-md cursor-pointer"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  <span>IBAN</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const t = completeTarget;
                    setCompleteTarget(null);
                    await handleStatusChange(t.id, "completed", {
                      payment_method: "debt",
                      final_price:
                        Number(completePrice) || t.service?.price || 0,
                    });
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-accent/35 bg-muted/70 py-3 px-3 text-sm font-bold text-ink cursor-pointer"
                >
                  <BookOpen className="h-4 w-4 text-accent" />
                  <span>Borç Yaz</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
