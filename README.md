# Akıllı Teknik Destek

Kurum içindeki cihaz arızalarını kaydeden, teknisyen atamalarını ve durum değişikliklerini izleyen web uygulaması. Otomatik atamada sistem, aktif adaylar arasından en az açık görevi olan teknisyeni seçer. Eşitlikte küçük teknisyen kimliği önceliklidir.

[ER diyagramı](docs/Teknik_Destek_ER.drawio)

## Yerel kurulum

.NET 10 SDK ve PostgreSQL gerekir. Yerel veritabanı dosyaları ve parolalar depoya dahil edilmez.

1. PostgreSQL sunucusunu 127.0.0.1 adresinde 55432 portunda çalıştırın. Yönetici olarak postgres veritabanında database/00_create_database.sql dosyasını çalıştırın.
2. Yeni akilli_teknik_destek veritabanına bağlanın. psql içinde yeni bir rol oluşturmak için sırasıyla aşağıdaki iki komutu kullanın. İstendiğinde güçlü bir parola belirleyin.

~~~sql
CREATE ROLE destek_web LOGIN;
\password destek_web
~~~

3. database klasöründeki 01 ile 12 arasındaki SQL dosyalarını yönetici olarak numara sırasıyla çalıştırın. test_ ile başlayan dosyalar kurulumun parçası değildir.
4. Proje kökünde postgresql-local klasörü oluşturun. Yalnızca kendi hesabınızın okuyabildiği web.pgpass dosyasına aşağıdaki satırı parolanızı yerleştirerek yazın. Dosyayı Git'e eklemeyin.

~~~text
127.0.0.1:55432:akilli_teknik_destek:destek_web:PAROLANIZ
~~~

5. Proje kökünde aşağıdaki komutu çalıştırın. http://127.0.0.1:5031 adresini açıp ilk yönetici hesabını oluşturun.

~~~sh
dotnet run --no-launch-profile --urls http://127.0.0.1:5031
~~~

Windows başlatma ve yönetim betikleri, özgün taşınabilir PostgreSQL dizin yapısını bekler. Harici PostgreSQL kurulumunda yukarıdaki komut yeterlidir.

## Kodun yapısı

- Program.cs oturum, kimlik doğrulama ve Npgsql bağlantısını yapılandırır.
- Tickets.cs arıza, atama ve raporlama isteklerini Dapper ile işler.
- Catalog.cs kullanıcı, cihaz ve teknisyen yönetimini içerir.
- wwwroot HTML, CSS ve JavaScript arayüzünü içerir.
- database/01–06 tabloları, 07–08 tetikleyicileri, 09–10 atama ve raporlama yordamlarını tanımlar. 11 yetkileri düzenler, 12 arıza listesinin görünümünü günceller.
