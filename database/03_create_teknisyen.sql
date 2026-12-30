CREATE TABLE public.teknisyen (
    teknisyen_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ad_soyad text NOT NULL,
    uzmanlik text NOT NULL,
    aktif_mi boolean NOT NULL DEFAULT true
);