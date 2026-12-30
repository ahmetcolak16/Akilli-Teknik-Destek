-- Çözülen kaydın açık görevini aynı işlemde kapat.
ALTER TABLE public.ariza
    ADD CONSTRAINT ariza_durum CHECK (durum IN ('acik','inceleniyor','cozuldu')),
    ADD CONSTRAINT ariza_oncelik CHECK (oncelik IN ('dusuk','normal','yuksek')),
    ADD CONSTRAINT ariza_cozum_tarihi CHECK (
        (durum = 'cozuldu') = (cozum_zamani IS NOT NULL)
        AND (cozum_zamani IS NULL OR cozum_zamani >= acilis_zamani)
    );

CREATE FUNCTION public.cozumu_isle() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.durum = 'cozuldu' THEN
        NEW.cozum_zamani := clock_timestamp();
        UPDATE public.gorev_atamasi SET bitis_zamani = NEW.cozum_zamani
        WHERE ariza_id = NEW.ariza_id AND bitis_zamani IS NULL;
    ELSE
        NEW.cozum_zamani := NULL;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER cozum_isle BEFORE UPDATE OF durum ON public.ariza
FOR EACH ROW WHEN (OLD.durum IS DISTINCT FROM NEW.durum)
EXECUTE FUNCTION public.cozumu_isle();

CREATE FUNCTION public.atamayi_dogrula() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.kullanici
                   WHERE kullanici_id = NEW.atayan_id AND rol = 'yonetici') THEN
        RAISE EXCEPTION 'Görev atamak için yönetici yetkisi gerekir.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.ariza
                   WHERE ariza_id = NEW.ariza_id AND durum <> 'cozuldu' FOR UPDATE) THEN
        RAISE EXCEPTION 'Yalnızca çözülmemiş bir arızaya görev atanabilir.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.teknisyen
                   WHERE teknisyen_id = NEW.teknisyen_id AND aktif_mi FOR SHARE) THEN
        RAISE EXCEPTION 'Teknisyen aktif olmalıdır.';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER atama_dogrula BEFORE INSERT OR UPDATE OF atayan_id, teknisyen_id, ariza_id
ON public.gorev_atamasi FOR EACH ROW EXECUTE FUNCTION public.atamayi_dogrula();
