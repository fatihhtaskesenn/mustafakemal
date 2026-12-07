"use client";

import React, { useMemo, useState } from "react";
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
} from "lucide-react";
import type {
  Appointment,
  Barber,
  KasaEntry,
  KasaEntryType,
  PanelRole,
  PaymentMethod,
} from "@/types/database";
import { createKasaEntryAction, deleteKasaEntryAction } from "@/app/actions/admin";
import { addDaysToDateString, formatDateTr, formatPrice } from "@/lib/utils/format";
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
        commissionRate: number;
        count: number;
        revenue: number;
        barberShare: number;
        shopShare: number;
      }
    >();

    // Seed active/all barbers
    for (const b of barbers) {
      if (!canSeeAllBarbers && b.id !== currentBarberId) continue;
      map.set(b.id, {
        id: b.id,
        name: b.name,
        commissionRate: b.commission_rate,
        count: 0,
        revenue: 0,
        barberShare: 0,
        shopShare: 0,
      });
    }

    if (canSeeAllBarbers) {
      map.set("__manager__", {
        id: "__manager__",
        name: "Genel Kasa",
        commissionRate: 100,
        count: 0,
        revenue: 0,
        barberShare: 0,
        shopShare: 0,
      });
    }

    for (const appt of completedAppointments) {
      const key = appt.barber_id && map.has(appt.barber_id) ? appt.barber_id : "__manager__";
      const row = map.get(key);
      if (!row) continue;
      const price = Number(appt.final_price ?? appt.service?.price ?? 0);
      row.count += 1;
      row.revenue += price;
      const share = key === "__manager__" ? price : (price * row.commissionRate) / 100;
      row.barberShare += share;
      row.shopShare += price - share;
    }

    for (const entry of filteredEntries) {
      if (entry.type !== "income") continue;
      const key = entry.barber_id && map.has(entry.barber_id) ? entry.barber_id : "__manager__";
      const row = map.get(key);
      if (!row) continue;
      const val = Number(entry.amount);
      row.count += 1;
      row.revenue += val;
      const share = key === "__manager__" ? val : (val * row.commissionRate) / 100;
      row.barberShare += share;
      row.shopShare += val - share;
    }

    return Array.from(map.values()).filter(
      (r) => r.count > 0 || r.id !== "__manager__"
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
      paymentMethod: e.payment_method,
      amount: Number(e.amount),
      type: e.type,
      rawEntry: e,
    }));

    return [...manualItems, ...apptItems].sort((a, b) =>
      b.date.localeCompare(a.date)
    );
  }, [completedAppointments, filteredEntries]);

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
                ? "Tüm geçmiş dönemler, berber ciroları, primler ve gelir-gider hareketleri."
                : "Tamamladığınız işlemler ve günlük kazancınızın özeti."}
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
                    step="0.01"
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
                    {barbers.map((b) => (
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
                {isManager
                  ? "Net Kasa"
                  : isKasa
                    ? "Bugünkü Kasa"
                    : "Tahmini Prim Payınız"}
              </span>
              <Wallet className="h-4 w-4 text-accent" />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              {isManager
                ? formatPrice(summary.netKasa)
                : isKasa
                  ? formatPrice(summary.totalIncome)
                  : formatPrice(barberBreakdown[0]?.barberShare ?? 0)}
            </p>
            <p className="text-[11px] text-ink-muted">
              {isManager
                ? "Gelir - Gider net bakiyesi"
                : isKasa
                  ? "Bugünkü tüm berber toplamı"
                  : `Prim oranı: %${barberBreakdown[0]?.commissionRate ?? 50}`}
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
              {canSeeAllBarbers ? "Berber Bazlı Ciro & Prim Dağılımı" : "Kazanç Özeti"}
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
                    className="rounded-xl border border-border-subtle bg-muted/40 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-display text-sm font-bold text-ink truncate">
                          {row.name}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {row.count} işlem • Prim %{row.commissionRate}
                        </p>
                      </div>
                      <span className="font-display text-lg font-bold text-accent tabular-nums shrink-0">
                        {formatPrice(row.revenue)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-border-subtle/60 pt-2 text-xs">
                      <span className="text-ink-secondary">
                        Berber Payı:{" "}
                        <strong className="text-emerald-400">
                          {formatPrice(row.barberShare)}
                        </strong>
                      </span>
                      {canSeeAllBarbers && (
                        <span className="text-ink-secondary">
                          Dükkan:{" "}
                          <strong className="text-ink">
                            {formatPrice(row.shopShare)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table Layout */}
              <div className="hidden md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-subtle text-xs text-ink-muted">
                      <th className="py-2.5 pr-4 font-medium">Berber</th>
                      <th className="py-2.5 px-4 font-medium">İşlem</th>
                      <th className="py-2.5 px-4 font-medium">Toplam Ciro</th>
                      <th className="py-2.5 px-4 font-medium">Prim Oranı</th>
                      <th className="py-2.5 px-4 font-medium">Berber Payı</th>
                      {canSeeAllBarbers && (
                        <th className="py-2.5 pl-4 font-medium">Dükkan Payı</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {barberBreakdown.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-4 font-medium text-ink">
                          {row.name}
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">
                          {row.count}
                        </td>
                        <td className="py-3 px-4 font-semibold text-ink">
                          {formatPrice(row.revenue)}
                        </td>
                        <td className="py-3 px-4 text-ink-secondary">
                          %{row.commissionRate}
                        </td>
                        <td className="py-3 px-4 font-semibold text-emerald-400">
                          {formatPrice(row.barberShare)}
                        </td>
                        {canSeeAllBarbers && (
                          <td className="py-3 pl-4 font-semibold text-ink">
                            {formatPrice(row.shopShare)}
                          </td>
                        )}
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
                      {formatDateTr(item.date)} • {item.barberName} •{" "}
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
