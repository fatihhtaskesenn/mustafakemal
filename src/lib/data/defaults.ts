import type { BusinessSettings, GalleryImage, Service } from "@/types/database";

export const DEFAULT_BUSINESS_SETTINGS: BusinessSettings = {
  id: 1,
  business_name: "Mustafa Kemal Hair Studio",
  tagline: "Geleneksel Ustalık, Modern Stil",
  description:
    "Kişiye özel saç ve sakal tasarımı, sıcak havlu bakımı ve sakin atmosferiyle modern erkek berberi.",
  about_title: "Ustalıkla Şekillenen Zamansız Tarz",
  about_content:
    "Yılların deneyimini modern kesim teknikleriyle birleştiriyoruz. Her misafirimize yüz şekline ve saç yapısına uygun, özenli ve hijyenik bir bakım deneyimi sunuyoruz. Acele etmeden, her detaya hak ettiği özeni göstererek çalışıyoruz.",
  hero_title: "Modern Erkek Bakımında Zamansız Ustalık",
  hero_subtitle:
    "Saç kesimi, sakal tasarımı ve geleneksel sıcak havlu ritüeli için saniyeler içinde online randevunuzu oluşturun.",
  hero_image_path: null,
  logo_path: "/media/mustafakemallogo.png",
  address: "",
  phone: "+90 537 790 24 22",
  whatsapp: "905377902422",
  instagram: "https://www.instagram.com/mustafakemal_hairstudio/",
  tiktok: "https://www.tiktok.com/@mustafakemal_hairstudio",
  maps_url:
    "https://www.google.com/maps/place//data=!4m2!3m1!1s0x1531e1d7c4f74e0f:0x989f01b71a3b80c7?sa=X&ved=1t:8290&ictx=111",
  footer_text: "Özenli kesim, sakin atmosfer ve dakik randevu deneyimi.",
  working_hours: {
    monday: { is_open: true, open: "09:00", close: "20:00" },
    tuesday: { is_open: true, open: "09:00", close: "20:00" },
    wednesday: { is_open: true, open: "09:00", close: "20:00" },
    thursday: { is_open: true, open: "09:00", close: "20:00" },
    friday: { is_open: true, open: "09:00", close: "20:00" },
    saturday: { is_open: true, open: "09:00", close: "21:00" },
    sunday: { is_open: false, open: "10:00", close: "18:00" },
  },
  slot_interval_minutes: 30,
  buffer_minutes: 0,
  allow_same_day: true,
  max_advance_days: 30,
  auto_confirm_appointments: false,
  timezone: "Europe/Istanbul",
  updated_at: new Date().toISOString(),
};

export const FALLBACK_SERVICES: Service[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Saç kesimi",
    description:
      "Yüz şeklinize uygun danışmanlık, makas ve makine kesimi, yıkama ve fön ile şekillendirme.",
    price: 700,
    duration_minutes: 45,
    image_path: null,
    is_active: true,
    sort_order: 1,
    created_at: "",
    updated_at: "",
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    name: "Saç sakal kesimi",
    description:
      "Saç kesimi, sakal tasarımı, sıcak havlu kompresi, yıkama ve stil bitirişi.",
    price: 900,
    duration_minutes: 60,
    image_path: null,
    is_active: true,
    sort_order: 2,
    created_at: "",
    updated_at: "",
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    name: "VIP Bakım & Traş",
    description:
      "Özel saç ve sakal tasarımı, çift sıcak havlu ritüeli, cilt bakımı ve özel stil bitirişi.",
    price: 2500,
    duration_minutes: 90,
    image_path: null,
    is_active: true,
    sort_order: 3,
    created_at: "",
    updated_at: "",
  },
  {
    id: "00000000-0000-4000-8000-000000000004",
    name: "Cilt bakım",
    description:
      "Buhar terapisi, derinlemesine gözenek temizliği, bakım maskesi ve nemlendirici tonik.",
    price: 2000,
    duration_minutes: 45,
    image_path: null,
    is_active: true,
    sort_order: 4,
    created_at: "",
    updated_at: "",
  },
  {
    id: "00000000-0000-4000-8000-000000000005",
    name: "Perma",
    description:
      "Saç yoğunluğu ve uzunluğuna göre 3.000 TL – 4.000 TL arasında değişen kalıcı dalga ve hacim uygulaması.",
    price: 3000,
    duration_minutes: 90,
    image_path: null,
    is_active: true,
    sort_order: 5,
    created_at: "",
    updated_at: "",
  },
  {
    id: "00000000-0000-4000-8000-000000000006",
    name: "Kaş alım",
    description:
      "Yüz ifadenize uygun doğal hatlarda kaş düzenleme ve şekillendirme.",
    price: 300,
    duration_minutes: 15,
    image_path: null,
    is_active: true,
    sort_order: 6,
    created_at: "",
    updated_at: "",
  },
];

export const FALLBACK_GALLERY: GalleryImage[] = [];
