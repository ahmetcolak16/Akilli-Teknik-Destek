CREATE TABLE public.durum_gecmisi (
    gecmis_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ariza_id integer NOT NULL REFERENCES public.ariza (ariza_id),
    degistiren_id integer NOT NULL REFERENCES public.kullanici (kullanici_id),
    eski_durum text NOT NULL,
    yeni_durum text NOT NULL,
    islem_zamani timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);