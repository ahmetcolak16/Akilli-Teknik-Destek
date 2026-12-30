CREATE TABLE public.gorev_atamasi (
    atama_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ariza_id integer NOT NULL REFERENCES public.ariza (ariza_id),
    teknisyen_id integer NOT NULL REFERENCES public.teknisyen (teknisyen_id),
    atayan_id integer NOT NULL REFERENCES public.kullanici (kullanici_id),
    baslangic_zamani timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    bitis_zamani timestamptz,
    CHECK (bitis_zamani >= baslangic_zamani)
);

-- Her arıza için aynı anda en fazla bir açık atama olabilir.
CREATE UNIQUE INDEX gorev_atamasi_tek_acik_atama
    ON public.gorev_atamasi (ariza_id)
    WHERE bitis_zamani IS NULL;