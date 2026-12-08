-- ============================================================================
-- Berber Web Sitesi - Initial Database Schema & RLS Policies
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================================
-- 1. PROFILES (Admin / User Roles)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Profiles RLS: Users can read their own profile; only admins can view all.
-- Role cannot be modified by client users.
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

-- Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role)
  VALUES (NEW.id, 'user')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 2. UPDATED_AT TRIGGER HELPER
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. SERVICES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  image_path TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_services_active_sort ON public.services (is_active, sort_order);

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active services"
  ON public.services FOR SELECT
  USING (is_active = true OR public.is_admin());

CREATE POLICY "Admins can insert services"
  ON public.services FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update services"
  ON public.services FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete services"
  ON public.services FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 4. BUSINESS SETTINGS (Single-row config)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.business_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'arda ressmi',
  tagline TEXT NOT NULL DEFAULT 'Geleneksel Ustalık, Modern Stil',
  description TEXT NOT NULL DEFAULT 'Kişiye özel saç ve sakal tasarımı, sıcak havlu bakımı ve sakin atmosferiyle modern erkek berberi.',
  about_title TEXT NOT NULL DEFAULT 'Ustalıkla Şekillenen Tarz',
  about_content TEXT NOT NULL DEFAULT 'Yılların deneyimini modern kesim teknikleriyle birleştiriyoruz. Her misafirimize yüz şekline ve saç yapısına uygun, özenli ve hijyenik bir bakım deneyimi sunuyoruz.',
  hero_title TEXT NOT NULL DEFAULT 'Senin tarzın, bizim ustalığımız',
  hero_subtitle TEXT NOT NULL DEFAULT 'Saç kesimi, sakal tasarımı ve geleneksel sıcak havlu ritüeli için saniyeler içinde online randevunuzu oluşturun.',
  hero_image_path TEXT,
  logo_path TEXT,
  address TEXT NOT NULL DEFAULT 'İbrahimli Mahallesi 35003 Nolu Cadde, Bostan Sitesi No: 14/6, Gaziantep',
  phone TEXT NOT NULL DEFAULT '+90 539 723 34 07',
  whatsapp TEXT NOT NULL DEFAULT '905397233407',
  instagram TEXT NOT NULL DEFAULT 'https://instagram.com/ardaressmi',
  maps_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/place/Arda+Ressmi/@37.0788938,37.3244224,17z/data=!4m6!3m5!1s0x1531e11ce272cb35:0xfd1d2e9837f7af27!8m2!3d37.0788943!4d37.3246573!16s%2Fg%2F11_0t1y667?hl=tr&entry=ttu&g_ep=EgoyMDI2MTIwMS4wIKXMDSoASAFQAw%3D%3D',
  footer_text TEXT NOT NULL DEFAULT 'Özenli kesim, sakin atmosfer ve dakik randevu deneyimi.',
  working_hours JSONB NOT NULL DEFAULT '{
    "monday": {"is_open": true, "open": "09:00", "close": "20:00"},
    "tuesday": {"is_open": true, "open": "09:00", "close": "20:00"},
    "wednesday": {"is_open": true, "open": "09:00", "close": "20:00"},
    "thursday": {"is_open": true, "open": "09:00", "close": "20:00"},
    "friday": {"is_open": true, "open": "09:00", "close": "20:00"},
    "saturday": {"is_open": true, "open": "09:00", "close": "21:00"},
    "sunday": {"is_open": false, "open": "10:00", "close": "18:00"}
  }'::jsonb,
  slot_interval_minutes INTEGER NOT NULL DEFAULT 30 CHECK (slot_interval_minutes IN (15, 20, 30, 45, 60)),
  buffer_minutes INTEGER NOT NULL DEFAULT 0 CHECK (buffer_minutes >= 0 AND buffer_minutes <= 60),
  allow_same_day BOOLEAN NOT NULL DEFAULT true,
  max_advance_days INTEGER NOT NULL DEFAULT 30 CHECK (max_advance_days >= 1 AND max_advance_days <= 365),
  auto_confirm_appointments BOOLEAN NOT NULL DEFAULT false,
  timezone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_business_settings_updated_at ON public.business_settings;
CREATE TRIGGER trg_business_settings_updated_at
  BEFORE UPDATE ON public.business_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view business settings"
  ON public.business_settings FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert business settings"
  ON public.business_settings FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update business settings"
  ON public.business_settings FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

INSERT INTO public.business_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 5. SPECIAL CLOSED DATES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.special_closed_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  closed_date DATE NOT NULL UNIQUE,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.special_closed_dates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view special closed dates"
  ON public.special_closed_dates FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert special closed dates"
  ON public.special_closed_dates FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete special closed dates"
  ON public.special_closed_dates FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 6. APPOINTMENTS & ATOMIC CONFLICT PROTECTION
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  appointment_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
  customer_note TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_appointment_time_order CHECK (end_time > start_time)
);

-- Database-level exclusion constraint preventing overlapping active appointments
ALTER TABLE public.appointments
  DROP CONSTRAINT IF EXISTS excl_appointment_no_overlap;

ALTER TABLE public.appointments
  ADD CONSTRAINT excl_appointment_no_overlap
  EXCLUDE USING gist (
    appointment_date WITH =,
    tsrange(('2000-01-01'::date + start_time), ('2000-01-01'::date + end_time), '[)') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));

CREATE INDEX IF NOT EXISTS idx_appointments_date_status ON public.appointments (appointment_date, status);

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON public.appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON public.appointments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

-- Only admins can read/update/delete appointments directly (protects customer PII)
CREATE POLICY "Admins can view all appointments"
  ON public.appointments FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update appointments"
  ON public.appointments FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete appointments"
  ON public.appointments FOR DELETE
  USING (public.is_admin());

-- Public RPC to fetch ONLY booked time ranges (no customer PII)
CREATE OR REPLACE FUNCTION public.get_booked_slots(p_date DATE)
RETURNS TABLE (start_time TIME, end_time TIME)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.start_time, a.end_time
  FROM public.appointments a
  WHERE a.appointment_date = p_date
    AND a.status IN ('pending', 'confirmed')
  ORDER BY a.start_time;
$$;

-- Atomic server-side appointment booking RPC
CREATE OR REPLACE FUNCTION public.create_appointment_secure(
  p_service_id UUID,
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_appointment_date DATE,
  p_start_time TIME,
  p_customer_note TEXT DEFAULT ''
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_service public.services%ROWTYPE;
  v_settings public.business_settings%ROWTYPE;
  v_end_time TIME;
  v_day_key TEXT;
  v_day_cfg JSONB;
  v_open_time TIME;
  v_close_time TIME;
  v_now_local TIMESTAMP;
  v_today_local DATE;
  v_current_time_local TIME;
  v_buffer_interval INTERVAL;
  v_conflict_exists BOOLEAN;
  v_new_status TEXT;
  v_created public.appointments%ROWTYPE;
BEGIN
  -- Serialize bookings for the same date using advisory transaction lock
  PERFORM pg_advisory_xact_lock(hashtext(p_appointment_date::text));

  SELECT * INTO v_settings FROM public.business_settings WHERE id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'İşletme ayarları bulunamadı.';
  END IF;

  SELECT * INTO v_service FROM public.services WHERE id = p_service_id AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seçilen hizmet bulunamadı veya aktif değil.';
  END IF;

  v_now_local := now() AT TIME ZONE v_settings.timezone;
  v_today_local := v_now_local::date;
  v_current_time_local := v_now_local::time;

  IF p_appointment_date < v_today_local THEN
    RAISE EXCEPTION 'Geçmiş bir tarihe randevu oluşturulamaz.';
  END IF;

  IF NOT v_settings.allow_same_day AND p_appointment_date = v_today_local THEN
    RAISE EXCEPTION 'Aynı gün randevu alımı kapalıdır.';
  END IF;

  IF p_appointment_date > (v_today_local + v_settings.max_advance_days) THEN
    RAISE EXCEPTION 'En fazla % gün sonrası için randevu alınabilir.', v_settings.max_advance_days;
  END IF;

  IF p_appointment_date = v_today_local AND p_start_time <= v_current_time_local THEN
    RAISE EXCEPTION 'Geçmiş bir saat dilimi seçilemez.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.special_closed_dates WHERE closed_date = p_appointment_date) THEN
    RAISE EXCEPTION 'Seçilen tarih işletme tarafından kapatılmıştır.';
  END IF;

  v_day_key := CASE EXTRACT(DOW FROM p_appointment_date)
    WHEN 0 THEN 'sunday'
    WHEN 1 THEN 'monday'
    WHEN 2 THEN 'tuesday'
    WHEN 3 THEN 'wednesday'
    WHEN 4 THEN 'thursday'
    WHEN 5 THEN 'friday'
    WHEN 6 THEN 'saturday'
  END;

  v_day_cfg := v_settings.working_hours -> v_day_key;
  IF v_day_cfg IS NULL OR COALESCE((v_day_cfg ->> 'is_open')::boolean, false) = false THEN
    RAISE EXCEPTION 'İşletme seçilen günde kapalıdır.';
  END IF;

  v_open_time := (v_day_cfg ->> 'open')::time;
  v_close_time := (v_day_cfg ->> 'close')::time;
  v_end_time := p_start_time + make_interval(mins => v_service.duration_minutes);

  IF p_start_time < v_open_time OR v_end_time > v_close_time THEN
    RAISE EXCEPTION 'Seçilen saat çalışma saatleri dışındadır.';
  END IF;

  v_buffer_interval := make_interval(mins => v_settings.buffer_minutes);

  SELECT EXISTS (
    SELECT 1
    FROM public.appointments a
    WHERE a.appointment_date = p_appointment_date
      AND a.status IN ('pending', 'confirmed')
      AND (a.start_time - v_buffer_interval) < v_end_time
      AND (a.end_time + v_buffer_interval) > p_start_time
  ) INTO v_conflict_exists;

  IF v_conflict_exists THEN
    RAISE EXCEPTION 'Seçilen saat dilimi az önce doldu. Lütfen başka bir saat seçin.';
  END IF;

  v_new_status := CASE WHEN v_settings.auto_confirm_appointments THEN 'confirmed' ELSE 'pending' END;

  INSERT INTO public.appointments (
    service_id,
    customer_name,
    customer_phone,
    appointment_date,
    start_time,
    end_time,
    status,
    customer_note
  )
  VALUES (
    p_service_id,
    trim(p_customer_name),
    trim(p_customer_phone),
    p_appointment_date,
    p_start_time,
    v_end_time,
    v_new_status,
    COALESCE(trim(p_customer_note), '')
  )
  RETURNING * INTO v_created;

  RETURN v_created;
END;
$$;

-- ============================================================================
-- 7. GALLERY IMAGES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.gallery_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'sac' CHECK (category IN ('sac', 'sakal', 'oncesi_sonrasi', 'mekan', 'detay')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_gallery_visible_sort ON public.gallery_images (is_visible, sort_order);

ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view visible gallery images"
  ON public.gallery_images FOR SELECT
  USING (is_visible = true OR public.is_admin());

CREATE POLICY "Admins can insert gallery images"
  ON public.gallery_images FOR INSERT
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update gallery images"
  ON public.gallery_images FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete gallery images"
  ON public.gallery_images FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 8. CONTACT MESSAGES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can submit contact messages"
  ON public.contact_messages FOR INSERT
  WITH CHECK (is_read = false AND is_archived = false);

CREATE POLICY "Admins can view contact messages"
  ON public.contact_messages FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Admins can update contact messages"
  ON public.contact_messages FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete contact messages"
  ON public.contact_messages FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 9. STORAGE BUCKET & POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'berber-media',
  'berber-media',
  true,
  52428800, -- 50MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public can read berber-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'berber-media');

CREATE POLICY "Admins can upload berber-media"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'berber-media' AND public.is_admin());

CREATE POLICY "Admins can update berber-media"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'berber-media' AND public.is_admin())
  WITH CHECK (bucket_id = 'berber-media' AND public.is_admin());

CREATE POLICY "Admins can delete berber-media"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'berber-media' AND public.is_admin());
