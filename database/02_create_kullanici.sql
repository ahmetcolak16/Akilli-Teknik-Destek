CREATE TABLE kullanici (
    kullanici_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    e_posta text NOT NULL UNIQUE,
    ad_soyad text NOT NULL,
    sifre_ozeti text NOT NULL,
    rol text NOT NULL CHECK (rol IN ('kullanici', 'yonetici'))
);
