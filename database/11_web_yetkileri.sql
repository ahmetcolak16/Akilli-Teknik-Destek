-- Yerel web uygulaması için yalnızca gerekli işlemler.
GRANT USAGE ON SCHEMA public TO destek_web;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cihaz, public.kullanici,
    public.teknisyen, public.ariza TO destek_web;
GRANT SELECT, INSERT ON public.durum_gecmisi, public.gorev_atamasi TO destek_web;
GRANT UPDATE (bitis_zamani) ON public.gorev_atamasi TO destek_web;
GRANT SELECT ON public.ariza_listesi TO destek_web;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO destek_web;
GRANT EXECUTE ON ALL ROUTINES IN SCHEMA public TO destek_web;
