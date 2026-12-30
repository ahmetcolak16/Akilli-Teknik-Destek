-- Çözülmüş arızalarda son görevli de filtreye dahil edilir.
CREATE VIEW public.ariza_listesi AS
SELECT a.*, k.ad_soyad AS bildiren, c.envanter_no, c.cihaz_adi, c.konum,
       son.teknisyen_id, t.ad_soyad AS teknisyen
FROM public.ariza a
JOIN public.kullanici k ON k.kullanici_id = a.bildiren_id
JOIN public.cihaz c ON c.cihaz_id = a.cihaz_id
LEFT JOIN LATERAL (
    SELECT teknisyen_id FROM public.gorev_atamasi g
    WHERE g.ariza_id = a.ariza_id ORDER BY atama_id DESC LIMIT 1
) son ON true
LEFT JOIN public.teknisyen t ON t.teknisyen_id = son.teknisyen_id;

CREATE FUNCTION public.ariza_filtrele(
    p_bildiren integer, p_durum text, p_oncelik text,
    p_teknisyen integer, p_ilk date, p_son date
) RETURNS SETOF public.ariza_listesi
LANGUAGE sql STABLE AS $$
    SELECT * FROM public.ariza_listesi
    WHERE (p_bildiren IS NULL OR bildiren_id = p_bildiren)
      AND (p_durum IS NULL OR durum = p_durum)
      AND (p_oncelik IS NULL OR oncelik = p_oncelik)
      AND (p_teknisyen IS NULL OR teknisyen_id = p_teknisyen)
      AND (p_ilk IS NULL OR acilis_zamani >= p_ilk::timestamp AT TIME ZONE 'Europe/Istanbul')
      AND (p_son IS NULL OR acilis_zamani < (p_son+1)::timestamp AT TIME ZONE 'Europe/Istanbul');
$$;

CREATE PROCEDURE public.ariza_raporu(
    p_durum text, p_oncelik text, p_teknisyen integer, p_ilk date, p_son date,
    OUT tamamlanan bigint, OUT bekleyen bigint, OUT ortalama_dakika numeric, OUT yukler jsonb
)
LANGUAGE plpgsql AS $$
BEGIN
    WITH kayitlar AS MATERIALIZED (
        SELECT * FROM public.ariza_filtrele(NULL,p_durum,p_oncelik,p_teknisyen,p_ilk,p_son)
    ), is_yuku AS (
        SELECT t.teknisyen_id, t.ad_soyad, count(a.ariza_id) AS adet
        FROM public.teknisyen t LEFT JOIN kayitlar a
          ON a.teknisyen_id = t.teknisyen_id AND a.durum <> 'cozuldu'
        WHERE p_teknisyen IS NULL OR t.teknisyen_id = p_teknisyen
        GROUP BY t.teknisyen_id
    )
    SELECT count(*) FILTER (WHERE durum = 'cozuldu'),
           count(*) FILTER (WHERE durum <> 'cozuldu'),
           round(avg(extract(epoch FROM cozum_zamani - acilis_zamani))/60, 2),
           coalesce((SELECT jsonb_agg(i ORDER BY adet DESC, teknisyen_id) FROM is_yuku i), '[]'::jsonb)
    INTO tamamlanan, bekleyen, ortalama_dakika, yukler
    FROM kayitlar;
END;
$$;
