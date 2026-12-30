-- Çözümden sonra yeniden açılan bir arıza yeni görev ataması bekler.
-- Çözülmüş arızalarda son görevli de filtreye dahil edilir.
CREATE OR REPLACE VIEW public.ariza_listesi AS
SELECT a.*, k.ad_soyad AS bildiren, c.envanter_no, c.cihaz_adi, c.konum,
       son.teknisyen_id, t.ad_soyad AS teknisyen
FROM public.ariza a
JOIN public.kullanici k ON k.kullanici_id = a.bildiren_id
JOIN public.cihaz c ON c.cihaz_id = a.cihaz_id
LEFT JOIN LATERAL (
    SELECT teknisyen_id FROM public.gorev_atamasi g
    WHERE g.ariza_id = a.ariza_id AND (g.bitis_zamani IS NULL OR a.durum = 'cozuldu')
    ORDER BY atama_id DESC LIMIT 1
) son ON true
LEFT JOIN public.teknisyen t ON t.teknisyen_id = son.teknisyen_id;


