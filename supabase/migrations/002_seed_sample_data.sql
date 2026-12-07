-- ============================================================================
-- Initial Services Seed (Run once in Supabase SQL Editor)
-- ============================================================================
INSERT INTO public.services (name, description, price, duration_minutes, is_active, sort_order)
SELECT * FROM (
  VALUES
    ('Saç kesimi', 'Yüz şeklinize uygun danışmanlık, makas ve makine kesimi, yıkama ve fön ile şekillendirme.', 700.00, 45, true, 1),
    ('Saç sakal kesimi', 'Saç kesimi, sakal tasarımı, sıcak havlu kompresi, yıkama ve stil bitirişi.', 900.00, 60, true, 2),
    ('VIP Bakım & Traş', 'Özel saç ve sakal tasarımı, çift sıcak havlu ritüeli, cilt bakımı ve özel stil bitirişi.', 2500.00, 90, true, 3),
    ('Cilt bakım', 'Buhar terapisi, derinlemesine gözenek temizliği, bakım maskesi ve nemlendirici tonik.', 2000.00, 45, true, 4),
    ('Perma', 'Saç yoğunluğu ve uzunluğuna göre 3.000 TL – 4.000 TL arasında değişen kalıcı dalga ve hacim uygulaması.', 3000.00, 90, true, 5),
    ('Kaş alım', 'Yüz ifadenize uygun doğal hatlarda kaş düzenleme ve şekillendirme.', 300.00, 15, true, 6)
) AS v(name, description, price, duration_minutes, is_active, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.services LIMIT 1);
