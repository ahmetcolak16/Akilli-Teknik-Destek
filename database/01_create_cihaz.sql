CREATE TABLE cihaz (
    cihaz_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    envanter_no text NOT NULL UNIQUE,
    cihaz_adi text NOT NULL,
    tur text NOT NULL,
    konum text NOT NULL
);
