CREATE TABLE public.ariza (
    ariza_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    bildiren_id integer NOT NULL REFERENCES public.kullanici (kullanici_id),
    cihaz_id integer NOT NULL REFERENCES public.cihaz (cihaz_id),
    baslik text NOT NULL,
    aciklama text NOT NULL,
    oncelik text NOT NULL DEFAULT 'normal',
    durum text NOT NULL DEFAULT 'acik',
    acilis_zamani timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    cozum_zamani timestamptz
);
