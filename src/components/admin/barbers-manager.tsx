"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, UserCheck, UserX, KeyRound, Percent } from "lucide-react";
import type { Barber } from "@/types/database";
import { deleteBarberAction, upsertBarberAction } from "@/app/actions/admin";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";

interface BarberFormState {
  id?: string;
  name: string;
  title: string;
  pin: string;
  commission_rate: string;
  is_active: boolean;
}

const EMPTY_FORM: BarberFormState = {
  name: "",
  title: "Berber",
  pin: "",
  commission_rate: "50",
  is_active: true,
};

export function BarbersManager({
  initialBarbers,
}: {
  initialBarbers: Barber[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState<BarberFormState>(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Barber | null>(null);

  const openNewForm = () => {
    setForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEditForm = (barber: Barber) => {
    setForm({
      id: barber.id,
      name: barber.name,
      title: barber.title,
      pin: barber.pin,
      commission_rate: String(barber.commission_rate),
      is_active: barber.is_active,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await upsertBarberAction({
      id: form.id,
      name: form.name,
      title: form.title,
      pin: form.pin,
      commission_rate: Number(form.commission_rate) || 0,
      is_active: form.is_active,
    });
    setSaving(false);

    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }

    toast({ title: "Kaydedildi", description: res.message, type: "success" });
    setForm(EMPTY_FORM);
    setShowForm(false);
    router.refresh();
  };

  const handleToggleActive = async (barber: Barber) => {
    const res = await upsertBarberAction({
      id: barber.id,
      name: barber.name,
      title: barber.title,
      pin: barber.pin,
      commission_rate: barber.commission_rate,
      is_active: !barber.is_active,
    });
    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({
      title: "Güncellendi",
      description: !barber.is_active
        ? `${barber.name} aktifleştirildi.`
        : `${barber.name} pasife alındı.`,
      type: "success",
    });
    router.refresh();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteBarberAction(deleteTarget.id);
    setDeleteTarget(null);
    if (!res.success) {
      toast({ title: "Hata", description: res.message, type: "error" });
      return;
    }
    toast({ title: "Silindi", description: res.message, type: "success" });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            Berberler
          </h1>
          <p className="text-sm text-ink-secondary">
            Yönetici berber olarak ekibinizdeki düz berberleri ekleyin, PIN
            şifrelerini ve prim oranlarını yönetin.
          </p>
        </div>
        <Button type="button" onClick={openNewForm}>
          <Plus className="h-4 w-4" />
          Yeni Berber Ekle
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">
                  {form.id ? "Berber Düzenle" : "Yeni Düz Berber Ekle"}
                </h2>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  İptal
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Ad Soyad
                  </label>
                  <Input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Örn. Ahmet Yılmaz"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Unvan / Görev
                  </label>
                  <Input
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="Örn. Berber, Saç & Sakal Uzmanı"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Giriş PIN / Şifre (En az 4 karakter)
                  </label>
                  <Input
                    required
                    minLength={4}
                    value={form.pin}
                    onChange={(e) => setForm({ ...form, pin: e.target.value })}
                    placeholder="Örn. 1234"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-ink">
                    Prim / Komisyon Oranı (%)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={form.commission_rate}
                    onChange={(e) =>
                      setForm({ ...form, commission_rate: e.target.value })
                    }
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) =>
                    setForm({ ...form, is_active: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-border-strong accent-accent"
                />
                Aktif (Panele giriş yapabilir ve randevu alabilir)
              </label>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Vazgeç
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Kaydediliyor..." : form.id ? "Güncelle" : "Berberi Ekle"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {initialBarbers.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center space-y-3">
            <p className="text-sm text-ink-secondary">
              Henüz hiç düz berber eklenmemiş.
            </p>
            <Button type="button" variant="outline" onClick={openNewForm}>
              <Plus className="h-4 w-4" />
              İlk Berberi Ekle
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {initialBarbers.map((barber) => (
            <Card key={barber.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">
                      {barber.name}
                    </h3>
                    <p className="text-xs text-ink-secondary">{barber.title}</p>
                  </div>
                  <Badge variant={barber.is_active ? "success" : "default"}>
                    {barber.is_active ? "Aktif" : "Pasif"}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/60 p-3 text-xs">
                  <div className="flex items-center gap-1.5 text-ink-secondary">
                    <KeyRound className="h-3.5 w-3.5 text-accent" />
                    <span>PIN: {barber.pin}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-ink-secondary">
                    <Percent className="h-3.5 w-3.5 text-accent" />
                    <span>Prim: %{barber.commission_rate}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEditForm(barber)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Düzenle
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleActive(barber)}
                  >
                    {barber.is_active ? (
                      <>
                        <UserX className="h-3.5 w-3.5" />
                        Pasife Al
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5" />
                        Aktifleştir
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-[#a62b2b] hover:bg-[#fbeaea]"
                    onClick={() => setDeleteTarget(barber)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Berberi Sil"
        description={
          deleteTarget
            ? `${deleteTarget.name} adlı berberi silmek istediğinize emin misiniz?`
            : ""
        }
        confirmLabel="Sil"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
