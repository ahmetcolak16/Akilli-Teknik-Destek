BEGIN;

-- 1. Deneme kullanıcısını ve yöneticiyi ekle.
INSERT INTO public.kullanici (e_posta, ad_soyad, sifre_ozeti, rol)
VALUES
    ('ariza-test-kullanici@example.test', 'Deneme Kullanıcısı', 'test-degeri', 'kullanici'),
    ('ariza-test-yonetici@example.test', 'Deneme Yöneticisi', 'test-degeri', 'yonetici');

-- 2. LAB-001 cihazı için arıza aç.
INSERT INTO public.ariza (bildiren_id, cihaz_id, baslik, aciklama)
SELECT k.kullanici_id, c.cihaz_id,
       'Deneme: Bilgisayar açılmıyor', 'Güç düğmesine basınca tepki vermiyor.'
FROM public.kullanici AS k
CROSS JOIN public.cihaz AS c
WHERE k.e_posta = 'ariza-test-kullanici@example.test'
  AND c.envanter_no = 'LAB-001';

-- 3. Durumu değiştirecek yönetici kimliğini bu işlem için ayarla.
SELECT set_config('app.kullanici_id', kullanici_id::text, true)
FROM public.kullanici
WHERE e_posta = 'ariza-test-yonetici@example.test';

-- 4. Arızanın durumunu değiştir. Trigger geçmiş kaydını ekler.
UPDATE public.ariza AS a
SET durum = 'inceleniyor'
FROM public.kullanici AS k
WHERE a.bildiren_id = k.kullanici_id
  AND k.e_posta = 'ariza-test-kullanici@example.test';

-- 5. Geçmiş kaydını kontrol et.
SELECT a.baslik, g.eski_durum, g.yeni_durum,
       yonetici.ad_soyad AS degistiren, g.islem_zamani
FROM public.durum_gecmisi AS g
JOIN public.ariza AS a ON a.ariza_id = g.ariza_id
JOIN public.kullanici AS bildiren ON bildiren.kullanici_id = a.bildiren_id
JOIN public.kullanici AS yonetici ON yonetici.kullanici_id = g.degistiren_id
WHERE bildiren.e_posta = 'ariza-test-kullanici@example.test';

ROLLBACK;