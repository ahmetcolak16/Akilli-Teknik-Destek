CREATE FUNCTION public.ariza_durum_gecmisini_kaydet()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    degistiren integer;
BEGIN
    -- Durum güncellemesini yapan yönetici kimliğini işlemden al.
    degistiren := NULLIF(current_setting('app.kullanici_id', true), '')::integer;

    IF NOT EXISTS (
        SELECT 1
        FROM public.kullanici
        WHERE kullanici_id = degistiren
          AND rol = 'yonetici'
    ) THEN
        RAISE EXCEPTION 'Arıza durumunu değiştirmek için yönetici kimliği gerekir.';
    END IF;

    INSERT INTO public.durum_gecmisi (
        ariza_id, degistiren_id, eski_durum, yeni_durum
    )
    VALUES (
        NEW.ariza_id, degistiren, OLD.durum, NEW.durum
    );

    RETURN NEW;
END;
$$;

CREATE TRIGGER ariza_durum_gecmisi_trigger
AFTER UPDATE OF durum ON public.ariza
FOR EACH ROW
WHEN (OLD.durum IS DISTINCT FROM NEW.durum)
EXECUTE FUNCTION public.ariza_durum_gecmisini_kaydet();