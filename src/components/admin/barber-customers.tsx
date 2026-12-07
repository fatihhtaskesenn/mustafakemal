"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Phone,
  Clock,
  Scissors,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  BookOpen,
  Users,
  X,
  Filter,
} from "lucide-react";
import type { Appointment, PaymentMethod } from "@/types/database";
import { updateAppointmentStatusAction } from "@/app/actions/admin";
import {
  addDaysToDateString,
  formatDateTr,
  formatPrice,
  formatTimeShort,
} from "@/lib/utils/format";
import { AppointmentStatusBadge } from "./status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

type CustomerFilter = "all" | "debt";
type PeriodFilter = "today" | "week" | "month" | "year" | "all" | "custom";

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

export function BarberCustomers({
  appointments,
  barberName,
  todayStr,
}: {
  appointments: Appointment[];
  barberName: string;
  todayStr: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [filter, setFilter] = useState<CustomerFilter>("all");
  const [period, setPeriod] = useState<PeriodFilter>("month");
  const [customStart, setCustomStart] = useState(todayStr);
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | "all">(
    "all"
  );
  const [serviceFilter, setServiceFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [visibleLimit, setVisibleLimit] = useState(30);

  const [collectTarget, setCollectTarget] = useState<Appointment | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const weekStartStr = useMemo(
    () => addDaysToDateString(todayStr, -6),
    [todayStr]
  );
  const monthPrefix = todayStr.slice(0, 7);
  const yearPrefix = todayStr.slice(0, 4);

  const serviceOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of appointments) {
      if (a.service?.id && a.service?.name) {
        map.set(a.service.id, a.service.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [appointments]);

  const debtAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === "completed" && a.payment_method === "debt"
      ),
    [appointments]
  );

  const totalDebtAmount = useMemo(
    () =>
      debtAppointments.reduce(
        (sum, a) => sum + Number(a.final_price ?? a.service?.price ?? 0),
        0
      ),
    [debtAppointments]
  );

  const matchesPeriod = (dateStr: string) => {
    if (period === "today") return dateStr === todayStr;
    if (period === "week") return dateStr >= weekStartStr && dateStr <= todayStr;
    if (period === "month") return dateStr.startsWith(monthPrefix);
    if (period === "year") return dateStr.startsWith(yearPrefix);
    if (period === "custom") {
      const from = customStart || "0000-01-01";
      const to = customEnd || "9999-12-31";
      const minD = from <= to ? from : to;
      const maxD = from <= to ? to : from;
      return dateStr >= minD && dateStr <= maxD;
    }
    return true;
  };

  const filteredList = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return appointments
      .filter((a) => {
        if (filter === "debt") {
          if (a.status !== "completed" || a.payment_method !== "debt") {
            return false;
          }
        } else {
          if (!matchesPeriod(a.appointment_date)) return false;
          if (paymentFilter !== "all" && a.payment_method !== paymentFilter) {
            return false;
          }
        }
        if (serviceFilter !== "all" && a.service_id !== serviceFilter) {
          return false;
        }
        if (!q) return true;
        return (
          a.customer_name.toLocaleLowerCase("tr-TR").includes(q) ||
          a.customer_phone.includes(q) ||
          (a.service?.name ?? "").toLocaleLowerCase("tr-TR").includes(q)
        );
      })
      .sort((a, b) => {
        const dCmp = b.appointment_date.localeCompare(a.appointment_date);
        if (dCmp !== 0) return dCmp;
        return b.start_time.localeCompare(a.start_time);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appointments,
    filter,
    period,
    customStart,
    customEnd,
    paymentFilter,
    serviceFilter,
    search,
    todayStr,
  ]);

  const visibleItems = useMemo(
    () => filteredList.slice(0, visibleLimit),
    [filteredList, visibleLimit]
  );

  const handleCollectDebt = async (method: "cash" | "card" | "transfer") => {
    if (!collectTarget) return;
    setBusyId(collectTarget.id);
    const res = await updateAppointmentStatusAction({
      id: collectTarget.id,
      status: "completed",
      payment_method: method,
      final_price:
        collectTarget.final_price ?? collectTarget.service?.price ?? 0,
    });
    setBusyId(null);
    setCollectTarget(null);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }

    toast({
      title: "Tahsil Edildi",
      description: `Borç ${PAYMENT_LABELS[method]} olarak tahsil edildi.`,
      type: "success",
    });
    router.refresh();
  };

  const resetFilters = () => {
    setFilter("all");
    setPeriod("month");
    setPaymentFilter("all");
    setServiceFilter("all");
    setSearch("");
    setVisibleLimit(30);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
          Müşterilerim — {barberName}
        </h1>
        <p className="text-xs sm:text-sm text-ink-secondary">
          Dönem, ödeme türü, hizmet ve borç durumuna göre tüm müşteri
          kayıtlarınızı filtreleyin.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>Filtrelenen İşlem</span>
              <Users className="h-4 w-4 text-accent" />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              {filteredList.length}
            </p>
            <p className="text-[11px] text-ink-muted">
              Toplam kayıt: {appointments.length}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>Açık Borçlar ({debtAppointments.length})</span>
              <BookOpen className="h-4 w-4 text-red-400" />
            </div>
            <p className="font-display text-2xl font-bold text-red-400">
              {formatPrice(totalDebtAmount)}
            </p>
            <p className="text-[11px] text-ink-muted">Tüm dönemler toplamı</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Mode Switch + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-muted/70 p-1 self-start">
          <button
            type="button"
            onClick={() => {
              setFilter("all");
              setVisibleLimit(30);
            }}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              filter === "all"
                ? "bg-brand text-white shadow-xs"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Tüm Müşteriler
          </button>
          <button
            type="button"
            onClick={() => {
              setFilter("debt");
              setVisibleLimit(30);
            }}
            className={cn(
              "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
              filter === "debt"
                ? "bg-red-600 text-white shadow-xs"
                : "text-ink-secondary hover:text-ink"
            )}
          >
            Borçlular ({debtAppointments.length})
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <Input
            placeholder="Ad, telefon veya hizmet ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 text-xs"
          />
        </div>
      </div>

      {/* Advanced Filters Card */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
              <Filter className="h-3.5 w-3.5 text-accent" />
              Filtreler
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-semibold text-accent hover:underline cursor-pointer"
            >
              Sıfırla
            </button>
          </div>

          {filter === "all" && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "today", label: "Bugün" },
                    { key: "week", label: "Son 7 Gün" },
                    { key: "month", label: "Bu Ay" },
                    { key: "year", label: "Bu Yıl" },
                    { key: "all", label: "Tümü" },
                  ] as Array<{ key: PeriodFilter; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setPeriod(tab.key);
                      setVisibleLimit(30);
                    }}
                    className={cn(
                      "rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      period === tab.key
                        ? "bg-brand text-white"
                        : "bg-muted/60 text-ink-secondary hover:text-ink"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  aria-label="Başlangıç tarihi"
                  value={customStart}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomStart(val);
                    if (!customEnd || customEnd < val) setCustomEnd(val);
                    setPeriod("custom");
                  }}
                  className="h-8 w-auto text-xs"
                />
                <span className="text-xs text-ink-muted">–</span>
                <Input
                  type="date"
                  aria-label="Bitiş tarihi"
                  value={customEnd}
                  onChange={(e) => {
                    setCustomEnd(e.target.value);
                    setPeriod("custom");
                  }}
                  className="h-8 w-auto text-xs"
                />
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-2.5 pt-1">
            {filter === "all" && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { key: "all", label: "Tüm Ödemeler" },
                    { key: "cash", label: "Nakit" },
                    { key: "card", label: "Kart" },
                    { key: "transfer", label: "IBAN" },
                    { key: "debt", label: "Borç" },
                  ] as Array<{ key: PaymentMethod | "all"; label: string }>
                ).map((pm) => (
                  <button
                    key={pm.key}
                    type="button"
                    onClick={() => setPaymentFilter(pm.key)}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer",
                      paymentFilter === pm.key
                        ? "bg-accent text-white"
                        : "border border-border-subtle bg-surface/70 text-ink-secondary hover:text-ink"
                    )}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>
            )}

            {serviceOptions.length > 0 && (
              <select
                aria-label="Hizmet filtresi"
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                className="h-9 w-full rounded-xl border border-border-strong bg-muted/70 px-3 text-xs font-medium text-ink"
              >
                <option value="all">Tüm Hizmetler</option>
                {serviceOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {filteredList.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-ink-secondary">
            {filter === "debt"
              ? "Açık borçlu müşteri kaydı bulunmuyor."
              : "Seçili filtrelere uygun müşteri kaydı bulunamadı."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((appt) => {
            const priceVal = appt.final_price ?? appt.service?.price;
            const isDebt =
              appt.status === "completed" && appt.payment_method === "debt";
            return (
              <div
                key={appt.id}
                className={cn(
                  "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border bg-surface/85 p-4 transition-colors",
                  isDebt
                    ? "border-red-500/35"
                    : "border-border-subtle hover:border-accent/35"
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-0.5 text-[11px] font-semibold text-ink tabular-nums">
                      <Clock className="h-3 w-3 text-accent" />
                      {formatDateTr(appt.appointment_date)} •{" "}
                      {formatTimeShort(appt.start_time)}
                    </span>
                    <AppointmentStatusBadge status={appt.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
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

                  <p className="inline-flex items-center gap-1 text-xs text-ink-secondary">
                    <Scissors className="h-3 w-3 text-accent" />
                    {appt.service?.name ?? "Hizmet"}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <div className="flex flex-col sm:items-end gap-1">
                    {priceVal !== undefined && priceVal !== null && (
                      <span className="font-display text-lg font-bold text-accent tabular-nums">
                        {formatPrice(priceVal)}
                      </span>
                    )}
                    {appt.payment_method && (
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold",
                          PAYMENT_STYLES[appt.payment_method]
                        )}
                      >
                        {PAYMENT_LABELS[appt.payment_method]}
                      </span>
                    )}
                  </div>

                  {isDebt && (
                    <Button
                      size="sm"
                      disabled={busyId === appt.id}
                      onClick={() => setCollectTarget(appt)}
                      className="h-8 px-3 text-xs"
                    >
                      Tahsil Et
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredList.length > visibleLimit && (
            <div className="pt-2 text-center">
              <Button
                type="button"
                variant="outline"
                onClick={() => setVisibleLimit((prev) => prev + 30)}
              >
                Daha Fazla Göster ({filteredList.length - visibleLimit} kayıt
                daha)
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Collect Debt Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-accent/25 bg-surface p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-ink">
                  Borcu Tahsil Et
                </h3>
                <p className="text-xs text-ink-secondary mt-0.5">
                  {collectTarget.customer_name} •{" "}
                  {formatPrice(
                    collectTarget.final_price ??
                      collectTarget.service?.price ??
                      0
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => handleCollectDebt("cash")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-2 text-xs font-bold text-[#140e08] cursor-pointer"
              >
                <Banknote className="h-4 w-4" />
                <span>Nakit</span>
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => handleCollectDebt("card")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-2 text-xs font-bold text-[#140e08] cursor-pointer"
              >
                <CreditCard className="h-4 w-4" />
                <span>Kredi Kartı</span>
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => handleCollectDebt("transfer")}
                className="flex flex-col items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#f3d47c] via-[#d8a74a] to-[#b8862b] py-3 px-2 text-xs font-bold text-[#140e08] cursor-pointer"
              >
                <ArrowRightLeft className="h-4 w-4" />
                <span>IBAN</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
