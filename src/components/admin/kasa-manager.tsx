"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  Plus,
  Trash2,
  Users,
  BookOpen,
  Calendar,
  Check,
  Clock,
  RefreshCw,
  X,
} from "lucide-react";
import type {
  Appointment,
  Barber,
  KasaEntry,
  KasaEntryType,
  PanelRole,
  PaymentMethod,
} from "@/types/database";
import {
  createKasaEntryAction,
  deleteKasaEntryAction,
  updateAppointmentStatusAction,
} from "@/app/actions/admin";
import {
  addDaysToDateString,
  formatDateTr,
  formatPrice,
  formatTimeShort,
} from "@/lib/utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";

type PeriodFilter = "today" | "week" | "month" | "year" | "all" | "custom";

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Nakit",
  card: "Kart / POS",
  transfer: "Havale / IBAN",
  debt: "Borç / Veresiye",
};

export function KasaManager({
  appointments,
  kasaEntries,
  barbers,
  todayStr,
  panelRole,
  currentBarberId,
  currentBarberName,
}: {
  appointments: Appointment[];
  kasaEntries: KasaEntry[];
  barbers: Barber[];
  todayStr: string;
  panelRole: PanelRole;
  currentBarberId: string | null;
  currentBarberName: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const isManager = panelRole === "manager";
  const isKasa = panelRole === "kasa";
  const canSeeAllBarbers = isManager || isKasa;
  const canEditKasa = isManager || isKasa;

  const [period, setPeriod] = useState<PeriodFilter>("today");
  const [customStart, setCustomStart] = useState<string>(todayStr);
  const [customEnd, setCustomEnd] = useState<string>(todayStr);
  const [showCustomDate, setShowCustomDate] = useState(false);
  const effectivePeriod: PeriodFilter = isKasa ? "today" : period;
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<KasaEntry | null>(null);

  const [entryType, setEntryType] = useState<KasaEntryType>("income");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [description, setDescription] = useState("");
  const [entryDate, setEntryDate] = useState(todayStr);
  const [selectedBarberId, setSelectedBarberId] = useState("");

  // Kasa Terminal: Collect payment modal & auto-refresh
  const [collectTarget, setCollectTarget] = useState<Appointment | null>(null);
  const [collectPrice, setCollectPrice] = useState("");
  const [collecting, setCollecting] = useState(false);

  useEffect(() => {
    if (!isKasa) return;
    const timer = setInterval(() => {
      if (document.hidden || collectTarget || showAddForm) return;
      router.refresh();
    }, 25000);
    return () => clearInterval(timer);
  }, [isKasa, router, collectTarget, showAddForm]);

  const openCollectModal = (appt: Appointment) => {
    setCollectTarget(appt);
    const defaultAmt = appt.final_price ?? appt.service?.price ?? 0;
    setCollectPrice(defaultAmt > 0 ? String(defaultAmt) : "");
  };

  const handleCollectPayment = async (method: PaymentMethod) => {
    if (!collectTarget || collecting) return;
    setCollecting(true);
    const parsedAmt =
      collectPrice.trim() !== "" && !Number.isNaN(Number(collectPrice))
        ? Number(collectPrice)
        : Number(collectTarget.final_price ?? collectTarget.service?.price ?? 0);

    const res = await updateAppointmentStatusAction({
      id: collectTarget.id,
      status: "completed",
      payment_method: method,
      final_price: parsedAmt,
    });
    setCollecting(false);

    if (!res.success) {
      toast({ title: "Tahsilat Hatası", description: res.message, type: "error" });
      return;
    }

    toast({
      title: method === "debt" ? "Borç Yazıldı" : "Tahsilat Alındı",
      description: `${collectTarget.customer_name} • ${formatPrice(parsedAmt)} (${PAYMENT_LABELS[method]})`,
      type: "success",
    });
    setCollectTarget(null);
    router.refresh();
  };

  const weekStartStr = useMemo(() => addDaysToDateString(todayStr, -6), [todayStr]);
  const monthPrefix = todayStr.slice(0, 7); // YYYY-MM
  const yearPrefix = todayStr.slice(0, 4); // YYYY

  const matchesPeriod = (dateStr: string) => {
    if (effectivePeriod === "today") return dateStr === todayStr;
    if (effectivePeriod === "week") return dateStr >= weekStartStr && dateStr <= todayStr;
    if (effectivePeriod === "month") return dateStr.startsWith(monthPrefix);
    if (effectivePeriod === "year") return dateStr.startsWith(yearPrefix);
    if (effectivePeriod === "custom") {
      const from = customStart || "0000-01-01";
      const to = customEnd || "9999-12-31";
      const minD = from <= to ? from : to;
      const maxD = from <= to ? to : from;
      return dateStr >= minD && dateStr <= maxD;
    }
    return true;
  };

  // Completed appointments filtered by role and period
  const completedAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (a.status !== "completed") return false;
      if (!matchesPeriod(a.appointment_date)) return false;
      if (!canSeeAllBarbers && currentBarberId) {
        if (currentBarberId === "barber-mustafa-kemal") {
          return !a.barber_id || a.barber_id === currentBarberId;
        }
        return a.barber_id === currentBarberId;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointments, effectivePeriod, customStart, customEnd, canSeeAllBarbers, currentBarberId, todayStr]);

  // Manual kasa entries filtered by role and period
  const filteredEntries = useMemo(() => {
    return kasaEntries.filter((e) => {
      if (!matchesPeriod(e.entry_date)) return false;
      if (isKasa && e.type === "expense") return false;
      if (!canSeeAllBarbers && currentBarberId) {
        if (currentBarberId === "barber-mustafa-kemal") {
          return (
            (!e.barber_id || e.barber_id === currentBarberId) &&
            e.type === "income"
          );
        }
        return e.barber_id === currentBarberId && e.type === "income";
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kasaEntries, effectivePeriod, customStart, customEnd, isKasa, canSeeAllBarbers, currentBarberId, todayStr]);

  // Totals
  const summary = useMemo(() => {
    let appointmentIncome = 0;
    let manualIncome = 0;
    let totalExpense = 0;
    let cashTotal = 0;
    let cardTotal = 0;
    let transferTotal = 0;
    let debtTotal = 0;

    for (const appt of completedAppointments) {
      const price = Number(appt.final_price ?? appt.service?.price ?? 0);
      appointmentIncome += price;
      const pm = appt.payment_method ?? "cash";
      if (pm === "cash") cashTotal += price;
      else if (pm === "card") cardTotal += price;
      else if (pm === "transfer") transferTotal += price;
      else debtTotal += price;
    }

    for (const entry of filteredEntries) {
      const val = Number(entry.amount);
      if (entry.type === "income") {
        manualIncome += val;
        if (entry.payment_method === "cash") cashTotal += val;
        else if (entry.payment_method === "card") cardTotal += val;
        else if (entry.payment_method === "transfer") transferTotal += val;
        else debtTotal += val;
      } else if (isManager) {
        totalExpense += val;
        if (entry.payment_method === "cash") cashTotal -= val;
        else if (entry.payment_method === "card") cardTotal -= val;
        else if (entry.payment_method === "transfer") transferTotal -= val;
      }
    }

    const totalIncome = appointmentIncome + manualIncome;
    const netKasa = totalIncome - totalExpense;

    return {
      appointmentIncome,
      manualIncome,
      totalIncome,
      totalExpense,
      netKasa,
      cashTotal,
      cardTotal,
      transferTotal,
      debtTotal,
    };
  }, [completedAppointments, filteredEntries, isManager]);

  // Per-barber breakdown
  const barberBreakdown = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        isDeleted: boolean;
        count: number;
        revenue: number;
      }
    >();

    // Seed active/all barbers
    for (const b of barbers) {
      if (!canSeeAllBarbers && b.id !== currentBarberId) continue;
      map.set(b.id, {
        id: b.id,
        name: b.name,
        isDeleted: Boolean(b.is_deleted || b.title === "__DELETED__"),
        count: 0,
        revenue: 0,
      });
    }

    if (canSeeAllBarbers) {
      map.set("__manager__", {
        id: "__manager__",
        name: "Genel Kasa",
        isDeleted: false,
        count: 0,
        revenue: 0,
      });
    }

    for (const appt of completedAppointments) {
      const key = appt.barber_id && map.has(appt.barber_id) ? appt.barber_id : "__manager__";
      const row = map.get(key);
      if (!row) continue;
      const price = Number(appt.final_price ?? appt.service?.price ?? 0);
      row.count += 1;
      row.revenue += price;
    }

    for (const entry of filteredEntries) {
      if (entry.type !== "income") continue;
      const key = entry.barber_id && map.has(entry.barber_id) ? entry.barber_id : "__manager__";
      const row = map.get(key);
      if (!row) continue;
      const val = Number(entry.amount);
      row.count += 1;
      row.revenue += val;
    }

    return Array.from(map.values()).filter(
      (r) =>
        r.count > 0 || (r.id !== "__manager__" && !r.isDeleted)
    );
  }, [barbers, completedAppointments, filteredEntries, canSeeAllBarbers, currentBarberId]);

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const barberObj = barbers.find((b) => b.id === selectedBarberId);
    const res = await createKasaEntryAction({
      type: entryType,
      amount: Number(amount),
      payment_method: paymentMethod,
      description,
      entry_date: entryDate,
      barber_id: selectedBarberId || null,
      barber_name: barberObj?.name ?? null,
    });
    setSaving(false);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }

    toast({ title: "Kaydedildi", description: res.message, type: "success" });
    setAmount("");
    setDescription("");
    setSelectedBarberId("");
    setShowAddForm(false);
    router.refresh();
  };

  const handleDeleteEntry = async () => {
    if (!deleteTarget) return;
    const res = await deleteKasaEntryAction(deleteTarget.id);
    setDeleteTarget(null);
    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({ title: "Silindi", description: res.message, type: "success" });
    router.refresh();
  };

  // Unified timeline list for display
  const timeline = useMemo(() => {
    const apptItems = completedAppointments.map((a) => ({
      id: `appt-${a.id}`,
      kind: "appointment" as const,
      date: a.appointment_date,
      title: `${a.service?.name ?? "Hizmet"} — ${a.customer_name}`,
      barberName: a.barber_name || "Yönetici Berber",
      barberDeleted: Boolean(a.barber_deleted),
      paymentMethod: (a.payment_method ?? "cash") as PaymentMethod,
      amount: Number(a.final_price ?? a.service?.price ?? 0),
      type: "income" as KasaEntryType,
      rawEntry: null as KasaEntry | null,
    }));

    const manualItems = filteredEntries.map((e) => ({
      id: `entry-${e.id}`,
      kind: "manual" as const,
      date: e.entry_date,
      title: e.description,
      barberName: e.barber_name || "Genel Kasa",
      barberDeleted: Boolean(e.barber_deleted),
      paymentMethod: e.payment_method,
      amount: Number(e.amount),
      type: e.type,
      rawEntry: e,
    }));

    return [...manualItems, ...apptItems].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [completedAppointments, filteredEntries]);

  // Dedicated mobile-first Gün Sonu view for Barbers
  if (panelRole === "barber") {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold text-ink">
              Gün Sonu
            </h1>
            <p className="text-xs text-ink-secondary">
              {currentBarberName} •{" "}
              {period === "today" ? formatDateTr(todayStr) : "Dönem Özeti"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCustomDate((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
              showCustomDate || period === "custom"
                ? "border-accent bg-accent-soft text-accent"
                : "border-border-subtle bg-surface text-ink-secondary"
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Tarih</span>
          </button>
        </div>

        {/* Thumb-friendly Period Strip */}
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-muted/70 p-1">
          {(
            [
              { key: "today", label: "Bugün" },
              { key: "week", label: "7 Gün" },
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
                setShowCustomDate(false);
              }}
              className={cn(
                "rounded-lg py-2 text-[11px] font-semibold transition-colors cursor-pointer",
                period === tab.key
                  ? "bg-brand text-white shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {showCustomDate && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface/85 p-3">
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
              className="h-9 text-xs"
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
              className="h-9 text-xs"
            />
          </div>
        )}

        {/* Hero Revenue Card */}
        <div className="rounded-2xl border border-accent/35 bg-gradient-to-br from-surface via-surface to-accent-soft p-5 shadow-lg space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Toplam Ciro
              </p>
              <p className="font-display text-4xl font-bold text-accent mt-1 tabular-nums">
                {formatPrice(summary.totalIncome)}
              </p>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Wallet className="h-5 w-5" />
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-border-subtle/70 pt-3 text-sm">
            <span className="text-ink-muted">Tamamlanan İşlem</span>
            <span className="font-display font-bold text-ink">
              {completedAppointments.length} müşteri
            </span>
          </div>
        </div>

        {/* 2x2 Payment Breakdown Chips */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <div className="flex items-center justify-between text-xs text-emerald-300">
              <span className="font-medium">Nakit</span>
              <Banknote className="h-4 w-4" />
            </div>
            <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">
              {formatPrice(summary.cashTotal)}
            </p>
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
            <div className="flex items-center justify-between text-xs text-sky-300">
              <span className="font-medium">Kredi Kartı</span>
              <CreditCard className="h-4 w-4" />
            </div>
            <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">
              {formatPrice(summary.cardTotal)}
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="flex items-center justify-between text-xs text-amber-300">
              <span className="font-medium">IBAN</span>
              <ArrowRightLeft className="h-4 w-4" />
            </div>
            <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">
              {formatPrice(summary.transferTotal)}
            </p>
          </div>
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3">
            <div className="flex items-center justify-between text-xs text-red-300">
              <span className="font-medium">Borç</span>
              <BookOpen className="h-4 w-4" />
            </div>
            <p className="font-display text-lg font-bold text-ink mt-1 tabular-nums">
              {formatPrice(summary.debtTotal)}
            </p>
          </div>
        </div>

        {/* Completed Transactions */}
        <div className="space-y-2.5">
          <h2 className="font-display text-base font-bold text-ink px-1">
            İşlem Detayları ({timeline.length})
          </h2>

          {timeline.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-ink-secondary">
                Seçili dönemde tamamlanan işlem bulunmuyor.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {timeline.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface/85 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      {formatDateTr(item.date)} •{" "}
                      {PAYMENT_LABELS[item.paymentMethod]}
                    </p>
                  </div>
                  <span className="font-display text-base font-bold text-accent tabular-nums shrink-0">
                    {formatPrice(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Dedicated Single-Page Desktop Kasa Terminal (Today Only, Side-by-Side Barber Columns)
  if (isKasa) {
    const todayAppts = appointments.filter(
      (a) =>
        a.appointment_date === todayStr &&
        a.status !== "cancelled" &&
        a.status !== "no_show"
    );
    const todayEntries = kasaEntries.filter(
      (e) => e.entry_date === todayStr && e.type === "income"
    );

    const activeBarbers = barbers.filter(
      (b) => b.is_active && !b.is_deleted && b.title !== "__DELETED__"
    );

    const kasaColumns = [
      {
        id: "__manager__",
        name: "Mustafa Kemal",
        pending: todayAppts
          .filter((a) => (!a.barber_id || a.barber_id === "barber-mustafa-kemal") && a.status !== "completed")
          .sort((a, b) => a.start_time.localeCompare(b.start_time)),
        completed: todayAppts
          .filter((a) => (!a.barber_id || a.barber_id === "barber-mustafa-kemal") && a.status === "completed")
          .sort((a, b) => b.start_time.localeCompare(a.start_time)),
        manualEntries: todayEntries.filter(
          (e) => !e.barber_id || e.barber_id === "barber-mustafa-kemal"
        ),
      },
      ...activeBarbers
        .filter((b) => b.name.trim().toLocaleLowerCase("tr-TR") !== "mustafa kemal")
        .map((b) => ({
          id: b.id,
          name: b.name,
          pending: todayAppts
            .filter((a) => a.barber_id === b.id && a.status !== "completed")
            .sort((a, b2) => a.start_time.localeCompare(b2.start_time)),
          completed: todayAppts
            .filter((a) => a.barber_id === b.id && a.status === "completed")
            .sort((a, b2) => b2.start_time.localeCompare(a.start_time)),
          manualEntries: todayEntries.filter((e) => e.barber_id === b.id),
        })),
    ];

    return (
      <div className="space-y-5">
        {/* Top Always-Visible Total Money Bar */}
        <div className="rounded-2xl border border-accent/35 bg-surface p-5 shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Bugünkü Toplam Kasa • {formatDateTr(todayStr)}
              </p>
              <p className="font-display text-4xl sm:text-5xl font-bold text-ink mt-1 tabular-nums">
                {formatPrice(
                  summary.cashTotal + summary.cardTotal + summary.transferTotal
                )}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs text-ink-secondary">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 text-amber-300 font-medium">
                  <Banknote className="h-3.5 w-3.5" /> Nakit: {formatPrice(summary.cashTotal)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/10 border border-sky-500/25 px-2.5 py-0.5 text-sky-300 font-medium">
                  <CreditCard className="h-3.5 w-3.5" /> Kart: {formatPrice(summary.cardTotal)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 text-emerald-300 font-medium">
                  <ArrowRightLeft className="h-3.5 w-3.5" /> IBAN: {formatPrice(summary.transferTotal)}
                </span>
                {summary.debtTotal > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 border border-red-500/25 px-2.5 py-0.5 text-red-300 font-medium">
                    <BookOpen className="h-3.5 w-3.5" /> Borç: {formatPrice(summary.debtTotal)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => router.refresh()}
              >
                <RefreshCw className="h-4 w-4" />
                Yenile
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEntryType("income");
                  setEntryDate(todayStr);
                  setShowAddForm((prev) => !prev);
                }}
              >
                <Plus className="h-4 w-4" />
                Ek Gelir Ekle
              </Button>
            </div>
          </div>
        </div>

        {/* Optional Quick Manual Income Form (for wax/product sales) */}
        {showAddForm && (
          <Card className="border-accent/30">
            <CardContent className="p-5">
              <form onSubmit={handleAddEntry} className="grid gap-3 sm:grid-cols-5 items-end">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">Tutar (₺)</label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Örn. 250"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">Ödeme</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="flex h-11 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="cash">Nakit</option>
                    <option value="card">Kart / POS</option>
                    <option value="transfer">Havale / IBAN</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">Berber</label>
                  <select
                    value={selectedBarberId}
                    onChange={(e) => setSelectedBarberId(e.target.value)}
                    className="flex h-11 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Genel Kasa</option>
                    {activeBarbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-ink">Açıklama</label>
                  <Input
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Örn. Wax satışı"
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={saving} className="flex-1">
                    {saving ? "Kaydediliyor..." : "Kaydet"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowAddForm(false)}
                  >
                    İptal
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Side-by-Side Barber Columns */}
        <div
          className={cn(
            "grid gap-4 items-start",
            kasaColumns.length <= 2
              ? "grid-cols-1 md:grid-cols-2"
              : kasaColumns.length === 3
                ? "grid-cols-1 md:grid-cols-3"
                : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          )}
        >
          {kasaColumns.map((col) => {
            const colTotal =
              col.completed.reduce(
                (sum, a) =>
                  a.payment_method === "debt"
                    ? sum
                    : sum + Number(a.final_price ?? a.service?.price ?? 0),
                0
              ) +
              col.manualEntries.reduce(
                (sum, e) => (e.payment_method === "debt" ? sum : sum + Number(e.amount)),
                0
              );

            return (
              <div
                key={col.id}
                className="flex flex-col rounded-2xl border border-border-subtle bg-surface/80 overflow-hidden shadow-sm"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between gap-2 border-b border-border-subtle bg-muted/50 px-4 py-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-ink truncate">
                      {col.name}
                    </h2>
                    <p className="text-[11px] text-ink-muted">
                      {col.pending.length > 0
                        ? `${col.pending.length} ödeme bekliyor`
                        : "Bekleyen yok"}
                    </p>
                  </div>
                  <span className="font-display text-base font-bold text-accent tabular-nums shrink-0">
                    {formatPrice(colTotal)}
                  </span>
                </div>

                {/* Column Body */}
                <div className="p-3 space-y-2.5 min-h-[240px]">
                  {col.pending.length === 0 &&
                  col.completed.length === 0 &&
                  col.manualEntries.length === 0 ? (
                    <div className="flex h-44 items-center justify-center text-center text-xs text-ink-muted px-4">
                      Bugün henüz randevu yok.
                    </div>
                  ) : (
                    <>
                      {/* Pending / To-Collect Appointments */}
                      {col.pending.map((appt) => {
                        const displayPrice = Number(
                          appt.final_price ?? appt.service?.price ?? 0
                        );
                        return (
                          <button
                            key={appt.id}
                            type="button"
                            onClick={() => openCollectModal(appt)}
                            className="w-full text-left rounded-xl border border-accent/40 bg-accent/10 p-3 hover:border-accent hover:bg-accent/20 transition-all active:scale-[0.98] cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-accent tabular-nums">
                                <Clock className="h-3 w-3" />
                                {formatTimeShort(appt.start_time)}
                              </span>
                              <span className="font-display text-sm font-bold text-ink tabular-nums">
                                {formatPrice(displayPrice)}
                              </span>
                            </div>
                            <p className="font-display text-sm font-bold text-ink mt-1 truncate">
                              {appt.customer_name}
                            </p>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              <span className="text-[11px] text-ink-secondary truncate">
                                {appt.service?.name ?? "Hizmet"}
                              </span>
                              <span className="text-[10px] font-bold uppercase tracking-wider text-accent shrink-0">
                                Tahsil Et →
                              </span>
                            </div>
                          </button>
                        );
                      })}

                      {/* Completed Appointments Today */}
                      {(col.completed.length > 0 || col.manualEntries.length > 0) && (
                        <div className="pt-2 space-y-1.5 border-t border-border-subtle/60">
                          {col.completed.map((appt) => {
                            const amt = Number(
                              appt.final_price ?? appt.service?.price ?? 0
                            );
                            return (
                              <div
                                key={appt.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-ink truncate flex items-center gap-1">
                                    <Check className="h-3 w-3 text-emerald-400 shrink-0" />
                                    <span className="truncate">{appt.customer_name}</span>
                                  </p>
                                  <p className="text-[10px] text-ink-muted truncate">
                                    {formatTimeShort(appt.start_time)} •{" "}
                                    {PAYMENT_LABELS[appt.payment_method ?? "cash"]}
                                  </p>
                                </div>
                                <span className="font-display text-xs font-bold text-emerald-400 tabular-nums shrink-0">
                                  {formatPrice(amt)}
                                </span>
                              </div>
                            );
                          })}

                          {col.manualEntries.map((entry) => (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-muted/30 px-3 py-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-ink truncate">
                                  {entry.description}
                                </p>
                                <p className="text-[10px] text-ink-muted">
                                  {PAYMENT_LABELS[entry.payment_method]}
                                </p>
                              </div>
                              <span className="font-display text-xs font-bold text-accent tabular-nums shrink-0">
                                {formatPrice(entry.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Collect Payment Modal */}
        {collectTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-md rounded-2xl border border-accent/35 bg-surface p-6 shadow-2xl space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                    {collectTarget.barber_name || "Mustafa Kemal"} •{" "}
                    {formatTimeShort(collectTarget.start_time)}
                  </p>
                  <h3 className="font-display text-xl font-bold text-ink mt-0.5">
                    {collectTarget.customer_name}
                  </h3>
                  <p className="text-xs text-ink-secondary mt-0.5">
                    {collectTarget.service?.name ?? "Hizmet"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => setCollectTarget(null)}
                  className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Tahsil Edilecek Tutar (₺)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="1"
                  value={collectPrice}
                  onChange={(e) => setCollectPrice(e.target.value)}
                  className="h-12 text-lg font-bold bg-muted/70 border-accent/35"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => handleCollectPayment("cash")}
                  style={{
                    backgroundColor: "#d8a74a",
                    backgroundImage:
                      "linear-gradient(135deg, #f3d47c 0%, #d8a74a 55%, #b8862b 100%)",
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#f3d47c]/80 bg-[#d8a74a] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md hover:brightness-105 active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <Banknote className="h-4 w-4" />
                  <span>Nakit</span>
                </button>
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => handleCollectPayment("card")}
                  style={{
                    backgroundColor: "#d8a74a",
                    backgroundImage:
                      "linear-gradient(135deg, #f3d47c 0%, #d8a74a 55%, #b8862b 100%)",
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#f3d47c]/80 bg-[#d8a74a] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md hover:brightness-105 active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <CreditCard className="h-4 w-4" />
                  <span>Kredi Kartı</span>
                </button>
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => handleCollectPayment("transfer")}
                  style={{
                    backgroundColor: "#d8a74a",
                    backgroundImage:
                      "linear-gradient(135deg, #f3d47c 0%, #d8a74a 55%, #b8862b 100%)",
                  }}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#f3d47c]/80 bg-[#d8a74a] py-3.5 px-3 text-sm font-bold text-[#140e08] shadow-md hover:brightness-105 active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  <span>IBAN / Havale</span>
                </button>
                <button
                  type="button"
                  disabled={collecting}
                  onClick={() => handleCollectPayment("debt")}
                  className="flex items-center justify-center gap-2 rounded-xl border border-accent/40 bg-muted/70 py-3.5 px-3 text-sm font-bold text-ink hover:border-accent active:scale-[0.98] cursor-pointer disabled:opacity-50"
                >
                  <BookOpen className="h-4 w-4 text-accent" />
                  <span>Borç Yaz</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            {isKasa
              ? "Günlük Kasa"
              : isManager
                ? "Geçmiş Cirolar & Kasa"
                : `Gün Sonu — ${currentBarberName}`}
          </h1>
          <p className="text-sm text-ink-secondary">
            {isKasa
              ? `Bugün (${formatDateTr(todayStr)}) tüm berberlerin müşterileri ve günlük cirosu.`
              : isManager
                ? "Tüm geçmiş dönemler, berber ciroları ve gelir-gider hareketleri."
                : "Tamamladığınız işlemler ve günlük cironuz."}
          </p>
        </div>

        {canEditKasa && (
          <Button
            type="button"
            onClick={() => {
              if (!isManager) setEntryType("income");
              setShowAddForm((v) => !v);
            }}
          >
            <Plus className="h-4 w-4" />
            {isManager ? "Gelir / Gider Ekle" : "Ekstra Gelir Ekle"}
          </Button>
        )}
      </div>

      {/* Period Filter + Custom Date / Range Picker (Manager & Barber; Kasa is strictly Today) */}
      {!isKasa && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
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
                onClick={() => setPeriod(tab.key)}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                  period === tab.key
                    ? "bg-brand text-white"
                    : "border border-border-subtle bg-surface text-ink-secondary hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-surface/80 px-3 py-1.5">
            <span className="text-xs font-medium text-ink-muted">Tarih:</span>
            <Input
              type="date"
              aria-label="Başlangıç tarihi"
              value={customStart}
              onChange={(e) => {
                const val = e.target.value;
                setCustomStart(val);
                if (!customEnd || customEnd < val) {
                  setCustomEnd(val);
                }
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

      {/* Manual Kasa Entry Form */}
      {canEditKasa && showAddForm && (
        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleAddEntry} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Yeni Kasa Hareketi
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddForm(false)}
                >
                  Kapat
                </Button>
              </div>

              {isManager && (
                <div className="grid grid-cols-2 gap-2 max-w-xs">
                  <button
                    type="button"
                    onClick={() => setEntryType("income")}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium cursor-pointer",
                      entryType === "income"
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : "border-border-subtle bg-surface text-ink-secondary"
                    )}
                  >
                    <TrendingUp className="h-4 w-4" />
                    Gelir
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryType("expense")}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium cursor-pointer",
                      entryType === "expense"
                        ? "border-red-500/40 bg-red-500/15 text-red-300"
                        : "border-border-subtle bg-surface text-ink-secondary"
                    )}
                  >
                    <TrendingDown className="h-4 w-4" />
                    Gider
                  </button>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Tutar (₺)
                  </label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Örn. 500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Ödeme Yöntemi
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="flex h-11 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="cash">Nakit</option>
                    <option value="card">Kart / POS</option>
                    <option value="transfer">Havale / EFT</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Tarih
                  </label>
                  <Input
                    type="date"
                    required
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Berber (Opsiyonel)
                  </label>
                  <select
                    value={selectedBarberId}
                    onChange={(e) => setSelectedBarberId(e.target.value)}
                    className="flex h-11 w-full rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm text-ink"
                  >
                    <option value="">Genel Kasa</option>
                    {barbers
                      .filter(
                        (b) => !b.is_deleted && b.title !== "__DELETED__"
                      )
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-ink">
                  Açıklama
                </label>
                <Input
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Örn. Wax ürün satışı, Dükkan malzeme alımı, vb."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  İptal
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Kaydediliyor..." : "Kaydet"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
              <span>{canSeeAllBarbers ? "Toplam Gelir" : "Toplam Ciro"}</span>
              <TrendingUp className="h-4 w-4 text-[#2f7d4d]" />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              {formatPrice(summary.totalIncome)}
            </p>
            <p className="text-[11px] text-ink-muted">
              {completedAppointments.length} tamamlanan randevu
            </p>
          </CardContent>
        </Card>

        {isManager && (
          <Card>
            <CardContent className="p-5 space-y-1">
              <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
                <span>Toplam Gider</span>
                <TrendingDown className="h-4 w-4 text-red-400" />
              </div>
              <p className="font-display text-2xl font-bold text-red-400">
                {formatPrice(summary.totalExpense)}
              </p>
              <p className="text-[11px] text-ink-muted">
                {filteredEntries.filter((e) => e.type === "expense").length} gider
                kaydı
              </p>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-5 space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
              <span>
                {isManager ? "Net Kasa" : "Bugünkü Kasa"}
              </span>
              <Wallet className="h-4 w-4 text-accent" />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              {isManager
                ? formatPrice(summary.netKasa)
                : formatPrice(summary.totalIncome)}
            </p>
            <p className="text-[11px] text-ink-muted">
              {isManager
                ? "Gelir - Gider net bakiyesi"
                : "Bugünkü tüm berber toplamı"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-2">
            <p className="text-xs font-medium text-ink-secondary">
              Ödeme Yöntemi Dağılımı
            </p>
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <Banknote className="h-3.5 w-3.5" /> Nakit
                </span>
                <span className="font-semibold text-ink">
                  {formatPrice(summary.cashTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <CreditCard className="h-3.5 w-3.5" /> Kart / POS
                </span>
                <span className="font-semibold text-ink">
                  {formatPrice(summary.cardTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <ArrowRightLeft className="h-3.5 w-3.5 text-amber-400" /> IBAN
                </span>
                <span className="font-semibold text-ink">
                  {formatPrice(summary.transferTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  <BookOpen className="h-3.5 w-3.5 text-red-400" /> Borç
                </span>
                <span className="font-semibold text-ink">
                  {formatPrice(summary.debtTotal)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Barber Breakdown */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-accent" />
            <h2 className="font-display text-lg font-semibold text-ink">
              Berber Bazlı Ciro Dağılımı
            </h2>
          </div>

          {barberBreakdown.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              Seçili dönemde işlem bulunamadı.
            </p>
          ) : (
            <>
              {/* Mobile Card Layout (No Horizontal Scrollbar) */}
              <div className="grid gap-2.5 md:hidden">
                {barberBreakdown.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-muted/40 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm font-bold text-ink truncate">
                        <span
                          className={cn(
                            row.isDeleted && "line-through opacity-65"
                          )}
                        >
                          {row.name}
                        </span>
                        {row.isDeleted && (
                          <span className="ml-1.5 text-[10px] font-semibold uppercase text-red-400">
                            (Silindi)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {row.count} işlem
                      </p>
                    </div>
                    <span className="font-display text-lg font-bold text-accent tabular-nums shrink-0">
                      {formatPrice(row.revenue)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Desktop Table Layout */}
              <div className="hidden md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs text-ink-muted">
                      <th className="py-2.5 pr-4 font-medium">Berber</th>
                      <th className="py-2.5 px-4 font-medium">İşlem Sayısı</th>
                      <th className="py-2.5 pl-4 text-right font-medium">
                        Toplam Ciro
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {barberBreakdown.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-4 font-medium text-ink">
                          <span
                            className={cn(
                              row.isDeleted && "line-through opacity-65"
                            )}
                          >
                            {row.name}
                          </span>
                          {row.isDeleted && (
                            <span className="ml-1.5 text-[10px] font-semibold uppercase text-red-400">
                              (Silindi)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">
                          {row.count}
                        </td>
                        <td className="py-3 pl-4 text-right font-semibold text-accent">
                          {formatPrice(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Kasa Hareketleri */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">
            Kasa Hareketleri
          </h2>

          {timeline.length === 0 ? (
            <p className="text-sm text-ink-secondary">
              Seçili dönemde kayıtlı kasa hareketi bulunmuyor.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {timeline.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={item.type === "income" ? "success" : "danger"}
                      >
                        {item.type === "income" ? "Gelir" : "Gider"}
                      </Badge>
                      <span className="text-sm font-medium text-ink truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-ink-muted">
                      {formatDateTr(item.date)} •{" "}
                      <span
                        className={cn(
                          item.barberDeleted && "line-through opacity-75"
                        )}
                      >
                        {item.barberName}
                      </span>
                      {item.barberDeleted ? " (Silindi)" : ""} •{" "}
                      {PAYMENT_LABELS[item.paymentMethod]}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        "font-display text-base font-bold",
                        item.type === "income"
                          ? "text-[#2f7d4d]"
                          : "text-[#a62b2b]"
                      )}
                    >
                      {item.type === "income" ? "+" : "-"}
                      {formatPrice(item.amount)}
                    </span>

                    {canEditKasa && item.rawEntry && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-[#a62b2b] hover:bg-[#fbeaea]"
                        onClick={() => setDeleteTarget(item.rawEntry)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Kasa Kaydını Sil"
        description={
          deleteTarget
            ? `"${deleteTarget.description}" (${formatPrice(deleteTarget.amount)}) kaydını silmek istediğinize emin misiniz?`
            : ""
        }
        confirmLabel="Sil"
        onConfirm={handleDeleteEntry}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
