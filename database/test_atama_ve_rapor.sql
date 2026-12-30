-- Query Tool'da dosyanın tamamını birlikte çalıştırın.
-- Kontroller hata verirse aynı sekmede ROLLBACK; çalıştırın.
BEGIN;
DO $$
DECLARE
    yonetici integer;
    kisi integer;
    cihaz_no integer;
    ilk integer;
    ikinci integer;
    is_no integer;
    onceki integer;
    secim integer;
    toplam bigint;
    bekleyen bigint;
    ortalama numeric;
    yukler jsonb;
BEGIN
    INSERT INTO kullanici(e_posta,ad_soyad,sifre_ozeti,rol)
    VALUES ('test-'||txid_current()||'@example.test','Deneme','test','kullanici')
    RETURNING kullanici_id INTO kisi;
    INSERT INTO kullanici(e_posta,ad_soyad,sifre_ozeti,rol)
    VALUES ('yonetim-'||txid_current()||'@example.test','Yönetici','test','yonetici')
    RETURNING kullanici_id INTO yonetici;
    INSERT INTO cihaz(envanter_no,cihaz_adi,tur,konum)
    VALUES ('TEST-'||txid_current(),'Deneme','Bilgisayar','Lab') RETURNING cihaz_id INTO cihaz_no;
    INSERT INTO teknisyen(ad_soyad,uzmanlik) VALUES ('Deneme A','Ağ') RETURNING teknisyen_id INTO ilk;
    INSERT INTO teknisyen(ad_soyad,uzmanlik) VALUES ('Deneme B','Ağ') RETURNING teknisyen_id INTO ikinci;
    INSERT INTO ariza(bildiren_id,cihaz_id,baslik,aciklama)
    VALUES (kisi,cihaz_no,'Deneme','Kontrol') RETURNING ariza_id INTO is_no;

    CALL teknisyen_ata(is_no, yonetici, ilk);
    BEGIN
        CALL teknisyen_ata(is_no, kisi, ikinci);
        RAISE EXCEPTION USING ERRCODE = 'P0004', MESSAGE = 'Yetkisiz atama kabul edildi.';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        IF SQLERRM <> 'Görev atamak için yönetici yetkisi gerekir.' THEN RAISE; END IF;
    END;
    SELECT teknisyen_id INTO STRICT onceki FROM gorev_atamasi
    WHERE ariza_id=is_no AND bitis_zamani IS NULL;
    IF onceki <> ilk THEN RAISE EXCEPTION 'Önceki görev geri yüklenmedi.'; END IF;
    CALL teknisyen_ata(is_no, yonetici);
    SELECT teknisyen_id INTO STRICT secim FROM gorev_atamasi WHERE ariza_id=is_no AND bitis_zamani IS NULL;
    IF secim = ilk OR EXISTS (
        SELECT FROM gorev_atamasi WHERE teknisyen_id=secim AND bitis_zamani IS NULL AND ariza_id<>is_no
    ) THEN RAISE EXCEPTION 'İş yükü seçimi hatalı.'; END IF;
    PERFORM set_config('app.kullanici_id',yonetici::text,true);
    UPDATE ariza SET durum='cozuldu' WHERE ariza_id=is_no;
    IF EXISTS (SELECT FROM gorev_atamasi WHERE ariza_id=is_no AND bitis_zamani IS NULL)
       OR NOT EXISTS (SELECT FROM durum_gecmisi WHERE ariza_id=is_no AND degistiren_id=yonetici
                      AND eski_durum='acik' AND yeni_durum='cozuldu') THEN
        RAISE EXCEPTION 'Görev kapanışı veya geçmiş kaydı hatalı.';
    END IF;
    CALL ariza_raporu('cozuldu',NULL,secim,NULL,NULL,toplam,bekleyen,ortalama,yukler);
    IF toplam < 1 OR bekleyen <> 0 OR ortalama IS NULL THEN RAISE EXCEPTION 'Rapor hatalı.'; END IF;
    UPDATE ariza SET durum='acik' WHERE ariza_id=is_no;
    IF EXISTS (SELECT FROM ariza_listesi WHERE ariza_id=is_no AND teknisyen_id IS NOT NULL)
        THEN RAISE EXCEPTION 'Kapalı görev yeniden açıldı.'; END IF;
    RAISE NOTICE 'Yetki, geri alma, atama, durum geçmişi, rapor ve yeniden açma başarılı.';
END;
$$;
ROLLBACK;
