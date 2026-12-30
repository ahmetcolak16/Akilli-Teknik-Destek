-- NULL seçiminde iş yükü en az olan aktif teknisyeni bul.
-- Yeniden atamada mevcut görevliyi dışarıda bırak.
CREATE PROCEDURE public.teknisyen_ata(
    p_ariza integer, p_yonetici integer, p_teknisyen integer DEFAULT NULL
)
LANGUAGE plpgsql AS $$
DECLARE
    onceki integer;
    secilen integer;
    zaman timestamptz;
BEGIN
    -- Eşzamanlı otomatik seçimler güncel görev sayılarını görsün.
    PERFORM pg_advisory_xact_lock(55432, 9);
    PERFORM 1 FROM public.ariza
    WHERE ariza_id = p_ariza AND durum <> 'cozuldu' FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Arıza bulunamadı veya daha önce çözüldü.';
    END IF;

    SELECT teknisyen_id INTO onceki FROM public.gorev_atamasi
    WHERE ariza_id = p_ariza AND bitis_zamani IS NULL;

    SELECT t.teknisyen_id INTO secilen
    FROM public.teknisyen t
    LEFT JOIN public.gorev_atamasi g
      ON g.teknisyen_id = t.teknisyen_id AND g.bitis_zamani IS NULL
    WHERE t.aktif_mi AND t.teknisyen_id IS DISTINCT FROM onceki
      AND (p_teknisyen IS NULL OR t.teknisyen_id = p_teknisyen)
    GROUP BY t.teknisyen_id
    ORDER BY count(g.atama_id), t.teknisyen_id
    LIMIT 1;
    IF secilen IS NULL THEN
        RAISE EXCEPTION 'Atama için uygun başka aktif teknisyen bulunamadı.';
    END IF;

    zaman := clock_timestamp();
    UPDATE public.gorev_atamasi SET bitis_zamani = zaman
    WHERE ariza_id = p_ariza AND bitis_zamani IS NULL;
    INSERT INTO public.gorev_atamasi (ariza_id, teknisyen_id, atayan_id, baslangic_zamani)
    VALUES (p_ariza, secilen, p_yonetici, zaman);
END;
$$;
