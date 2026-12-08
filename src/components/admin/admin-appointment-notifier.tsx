"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { Bell, Clock, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/ui/social-icons";

interface UpcomingReminderItem {
  id: string;
  customer_name: string;
  customer_phone: string;
  appointment_date: string;
  start_time: string;
  service_name: string;
  minutes_until: number;
}

interface LatestAppointmentPayload {
  total: number;
  pendingCount: number;
  latest: {
    id: string;
    customer_name: string;
    appointment_date: string;
    start_time: string;
    service_name: string;
    created_at: string;
  } | null;
  upcomingReminders?: UpcomingReminderItem[];
}

const POLL_INTERVAL_MS = 10_000;
const DISMISS_KEY = "berber_notif_banner_dismissed";
const REMINDED_IDS_KEY = "berber_reminded_60m_ids";
const DISMISSED_REMINDERS_KEY = "berber_dismissed_60m_ids";

function readIdSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((x): x is string => typeof x === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function writeIdSet(key: string, set: Set<string>) {
  if (typeof window === "undefined") return;
  try {
    const arr = Array.from(set).slice(-100);
    window.localStorage.setItem(key, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

export function buildReminderWhatsAppUrl(item: UpcomingReminderItem): string {
  const digits = item.customer_phone.replace(/\D/g, "");
  const waPhone = digits.startsWith("90")
    ? digits
    : digits.startsWith("0")
      ? `90${digits.slice(1)}`
      : `90${digits}`;
  const text = `Merhaba ${item.customer_name}, bugün saat ${item.start_time}'da ${item.service_name} randevunuzu hatırlatmak isteriz. Görüşmek üzere!`;
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
}

function playNotificationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(659.25, now, 0.16);
    playTone(880, now + 0.14, 0.24);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}

async function sendSystemNotification(
  title: string,
  body: string,
  tag: string,
  clickUrl?: string
) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  if (!clickUrl) {
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification(title, {
            body,
            icon: "/media/mustafakemallogo.png",
            badge: "/media/mustafakemallogo.png",
            tag,
          });
          return;
        }
      }
    } catch {
      // Fall back to standard Notification API
    }
  }

  try {
    const notif = new Notification(title, {
      body,
      icon: "/media/mustafakemallogo.png",
      tag,
    });
    if (clickUrl) {
      notif.onclick = () => {
        window.open(clickUrl, "_blank", "noopener,noreferrer");
        notif.close();
      };
    }
  } catch {
    // Ignore on browsers that disallow constructor
  }
}

const emptySubscribe = () => () => {};

export function AdminAppointmentNotifier() {
  const router = useRouter();
  const { toast } = useToast();

  const initializedRef = useRef(false);
  const lastLatestIdRef = useRef<string | null>(null);
  const lastTotalRef = useRef<number>(0);

  const [dismissed, setDismissed] = useState(false);
  const [activeReminders, setActiveReminders] = useState<UpcomingReminderItem[]>([]);

  const canPromptPermission = useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default" &&
      window.localStorage.getItem(DISMISS_KEY) !== "1",
    () => false
  );

  const showPermissionPrompt = !dismissed && canPromptPermission;

  const checkForNewAppointments = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/appointments/latest", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as LatestAppointmentPayload;

      // 1. Check 60-minute confirmed appointment reminders
      const upcoming = data.upcomingReminders ?? [];
      const dismissedReminders = readIdSet(DISMISSED_REMINDERS_KEY);
      const visibleReminders = upcoming.filter(
        (item) => !dismissedReminders.has(item.id)
      );
      setActiveReminders(visibleReminders);

      const alertedSet = readIdSet(REMINDED_IDS_KEY);
      let alertedChanged = false;
      for (const item of visibleReminders) {
        if (!alertedSet.has(item.id)) {
          alertedSet.add(item.id);
          alertedChanged = true;
          const waUrl = buildReminderWhatsAppUrl(item);
          const reminderText = `${item.customer_name} • ${item.service_name} (${item.start_time}) — ${item.minutes_until} dk kaldı`;

          toast({
            title: "Randevuya 1 Saat Kaldı!",
            description: `${reminderText}. Yukarıdaki karta tıklayarak WhatsApp mesajı gönderebilirsiniz.`,
            type: "info",
          });
          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            navigator.vibrate([200, 100, 200]);
          }
          playNotificationChime();
          void sendSystemNotification(
            "Randevuya 1 Saat Kaldı!",
            `${reminderText} • WhatsApp göndermek için tıklayın`,
            `reminder-60m-${item.id}`,
            waUrl
          );
        }
      }
      if (alertedChanged) {
        writeIdSet(REMINDED_IDS_KEY, alertedSet);
      }

      // 2. Check brand-new appointment arrivals
      if (!initializedRef.current) {
        initializedRef.current = true;
        lastLatestIdRef.current = data.latest?.id ?? null;
        lastTotalRef.current = data.total;
        return;
      }

      const latest = data.latest;
      const hasNew =
        latest &&
        latest.id !== lastLatestIdRef.current &&
        data.total >= lastTotalRef.current;

      lastLatestIdRef.current = latest?.id ?? lastLatestIdRef.current;
      lastTotalRef.current = data.total;

      if (hasNew && latest) {
        const summary = `${latest.customer_name} • ${latest.service_name} (${latest.appointment_date} ${latest.start_time})`;

        toast({
          title: "Yeni Randevu Geldi!",
          description: summary,
          type: "success",
        });

        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate([200, 100, 200]);
        }
        playNotificationChime();
        void sendSystemNotification(
          "Yeni Randevu Geldi!",
          summary,
          "new-appointment"
        );
        router.refresh();
      }
    } catch {
      // Ignore transient network errors while polling
    }
  }, [router, toast]);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void checkForNewAppointments();
    }, 0);

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkForNewAppointments();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkForNewAppointments();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [checkForNewAppointments]);

  const handleRequestPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const result = await Notification.requestPermission();
      setDismissed(true);
      if (result === "granted") {
        toast({
          title: "Bildirimler Açıldı",
          description: "Yeni randevu ve 1 saat kala hatırlatmalarında bildirim alacaksınız.",
          type: "success",
        });
      }
    } catch {
      setDismissed(true);
    }
  };

  const handleDismissPermission = () => {
    setDismissed(true);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISS_KEY, "1");
    }
  };

  const dismissReminder = (id: string) => {
    const set = readIdSet(DISMISSED_REMINDERS_KEY);
    set.add(id);
    writeIdSet(DISMISSED_REMINDERS_KEY, set);
    setActiveReminders((prev) => prev.filter((item) => item.id !== id));
  };

  if (!showPermissionPrompt && activeReminders.length === 0) return null;

  return (
    <div className="mb-4 space-y-2.5">
      {showPermissionPrompt && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft/50 px-3.5 py-2.5 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-ink">
            <Bell className="h-4 w-4 shrink-0 text-accent" />
            <span>
              Yeni randevu ve 1 saat kala hatırlatmalarda bildirim almak için
              izin verin.
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={handleRequestPermission}
              className="h-8 px-3 text-xs"
            >
              Bildirimleri Aç
            </Button>
            <button
              type="button"
              onClick={handleDismissPermission}
              aria-label="Kapat"
              className="p-1 text-ink-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {activeReminders.map((item) => {
        const waUrl = buildReminderWhatsAppUrl(item);
        return (
          <div
            key={item.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-3 text-sm shadow-xs"
          >
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => dismissReminder(item.id)}
              className="flex flex-1 items-start sm:items-center gap-3 text-ink hover:opacity-90"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface border border-[#25D366]/40">
                <Clock className="h-4 w-4 text-accent" />
              </span>
              <div>
                <p className="font-semibold text-ink">
                  Randevuya {item.minutes_until} dk kaldı • {item.customer_name}
                </p>
                <p className="text-xs text-ink-secondary">
                  {item.service_name} • Saat {item.start_time} — Tıklayarak
                  WhatsApp hatırlatma mesajı gönderin
                </p>
              </div>
            </a>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => dismissReminder(item.id)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-surface border border-[#25D366]/50 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-[#25D366]/15 transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4" />
                WhatsApp Gönder
              </a>
              <button
                type="button"
                onClick={() => dismissReminder(item.id)}
                aria-label="Hatırlatmayı kapat"
                className="p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
