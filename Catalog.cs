using Dapper;
using Npgsql;
using System.Security.Claims;

static class Catalog
{
    record Device(string Envanter, string Ad, string Tur, string Konum);
    record Technician(string Ad, string Uzmanlik, bool Aktif);
    record Person(string Ad, string Email, string? Password, string Rol);

    public static void Map(RouteGroupBuilder api, RouteGroupBuilder admin)
    {
        api.MapGet("/cihaz", async (NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            return await conn.QueryAsync("SELECT * FROM cihaz ORDER BY envanter_no");
        });
        admin.MapGet("/teknisyen", async (NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            return await conn.QueryAsync("SELECT * FROM teknisyen ORDER BY ad_soyad, teknisyen_id");
        });
        admin.MapGet("/kullanici", async (NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            return await conn.QueryAsync("SELECT kullanici_id, e_posta, ad_soyad, rol FROM kullanici ORDER BY ad_soyad");
        });

        admin.MapPost("/cihaz/{id:int}", async (int id, Device form, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            var args = new { id, no = Check.Text(form.Envanter), ad = Check.Text(form.Ad),
                             tur = Check.Text(form.Tur), konum = Check.Text(form.Konum) };
            return Saved(await conn.ExecuteAsync(id == 0
                ? "INSERT INTO cihaz(envanter_no, cihaz_adi, tur, konum) VALUES (@no,@ad,@tur,@konum)"
                : "UPDATE cihaz SET envanter_no=@no, cihaz_adi=@ad, tur=@tur, konum=@konum WHERE cihaz_id=@id", args));
        });

        admin.MapPost("/teknisyen/{id:int}", async (int id, Technician form, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            await using var tx = await conn.BeginTransactionAsync();
            if (id != 0 && !form.Aktif)
            {
                await conn.ExecuteAsync("SELECT teknisyen_id FROM teknisyen WHERE teknisyen_id=@id FOR UPDATE", new { id }, tx);
                if (await conn.ExecuteScalarAsync<bool>("""
                    SELECT EXISTS (SELECT FROM gorev_atamasi WHERE teknisyen_id=@id AND bitis_zamani IS NULL)
                    """, new { id }, tx))
                    throw new ArgumentException("Önce bu teknisyenin açık görevlerini devredin.");
            }
            var args = new { id, ad = Check.Text(form.Ad), uzmanlik = Check.Text(form.Uzmanlik), form.Aktif };
            var rows = await conn.ExecuteAsync(id == 0
                ? "INSERT INTO teknisyen(ad_soyad, uzmanlik, aktif_mi) VALUES (@ad,@uzmanlik,@Aktif)"
                : "UPDATE teknisyen SET ad_soyad=@ad, uzmanlik=@uzmanlik, aktif_mi=@Aktif WHERE teknisyen_id=@id", args, tx);
            await tx.CommitAsync();
            return Saved(rows);
        });

        admin.MapPost("/kullanici/{id:int}", async (int id, Person form, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            if (id == user.Id() && form.Rol != "yonetici")
                throw new ArgumentException("Kendi yönetici yetkinizi kaldıramazsınız.");
            var hash = id != 0 && string.IsNullOrEmpty(form.Password) ? null : Check.Hash(form.Password);
            var args = new { id, email = Check.Email(form.Email), ad = Check.Text(form.Ad), hash, form.Rol };
            await using var conn = await db.OpenConnectionAsync();
            return Saved(await conn.ExecuteAsync(id == 0
                ? "INSERT INTO kullanici(ad_soyad,e_posta,sifre_ozeti,rol) VALUES (@ad,@email,@hash,@Rol)"
                : """
                  UPDATE kullanici SET ad_soyad=@ad,e_posta=@email,sifre_ozeti=coalesce(@hash,sifre_ozeti),rol=@Rol
                  WHERE kullanici_id=@id
                  """, args));
        });

        admin.MapDelete("/{kind}/{id:int}", async (string kind, int id, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            if (kind == "kullanici" && id == user.Id())
                throw new ArgumentException("Kendi hesabınızı silemezsiniz.");
            var sql = kind switch
            {
                "cihaz" => "DELETE FROM cihaz WHERE cihaz_id=@id",
                "kullanici" => "DELETE FROM kullanici WHERE kullanici_id=@id",
                "teknisyen" => "DELETE FROM teknisyen WHERE teknisyen_id=@id",
                _ => throw new ArgumentException("Geçersiz kayıt türü.")
            };
            await using var conn = await db.OpenConnectionAsync();
            return Saved(await conn.ExecuteAsync(sql, new { id }));
        });
    }

    public static IResult Saved(int count) => count == 1 ? Results.Ok()
        : Results.NotFound(new { error = "Kayıt bulunamadı veya bu işlem için uygun değil." });
}
