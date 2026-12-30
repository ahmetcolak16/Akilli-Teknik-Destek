using Dapper;
using Npgsql;
using System.Security.Claims;
using System.Text.Json;

static class Tickets
{
    record Form(int Cihaz, string Baslik, string Aciklama);
    record Assignment(int? Teknisyen);
    record Progress(string Durum, string Oncelik);
    public record Filters(string? Durum, string? Oncelik, int? Teknisyen, DateTime? Ilk, DateTime? Son)
    {
        public void Validate()
        {
            if (Ilk > Son) throw new ArgumentException("Başlangıç tarihi bitişten sonra olamaz.");
        }
    }

    public static void Map(RouteGroupBuilder api, RouteGroupBuilder admin)
    {
        api.MapGet("/ariza", async ([AsParameters] Filters f, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            f.Validate();
            await using var conn = await db.OpenConnectionAsync();
            var args = new { owner = user.Admin() ? (int?)null : user.Id(), f.Durum, f.Oncelik, f.Teknisyen, f.Ilk, f.Son };
            return await conn.QueryAsync("""
                SELECT * FROM ariza_filtrele(@owner,@Durum,@Oncelik,@Teknisyen,CAST(@Ilk AS date),CAST(@Son AS date))
                ORDER BY ariza_id DESC
                """, args);
        });

        api.MapGet("/ariza/{id:int}", async (int id, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            var ticket = await conn.QuerySingleOrDefaultAsync("""
                SELECT * FROM ariza_listesi WHERE ariza_id=@id AND (@admin OR bildiren_id=@owner)
                """, new { id, admin = user.Admin(), owner = user.Id() });
            if (ticket == null) return Results.NotFound(new { error = "Arıza bulunamadı." });
            var history = await conn.QueryAsync("""
                SELECT g.eski_durum, g.yeni_durum, g.islem_zamani, k.ad_soyad
                FROM durum_gecmisi g JOIN kullanici k ON k.kullanici_id=g.degistiren_id
                WHERE g.ariza_id=@id ORDER BY g.gecmis_id DESC
                """, new { id });
            return Results.Ok(new { ticket, history });
        });

        api.MapPost("/ariza/{id:int}", async (int id, Form form, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            var args = new { id, owner = user.Id(), admin = user.Admin(), form.Cihaz,
                             title = Check.Text(form.Baslik), detail = Check.Text(form.Aciklama, 4000) };
            await using var conn = await db.OpenConnectionAsync();
            var saved = await conn.QuerySingleOrDefaultAsync<int?>(id == 0
                ? """
                  INSERT INTO ariza(bildiren_id,cihaz_id,baslik,aciklama)
                  VALUES (@owner,@Cihaz,@title,@detail) RETURNING ariza_id
                  """
                : """
                  UPDATE ariza SET cihaz_id=@Cihaz, baslik=@title, aciklama=@detail
                  WHERE ariza_id=@id AND @admin RETURNING ariza_id
                  """, args);
            return saved == null ? Results.Forbid() : Results.Ok(new { id = saved });
        });

        admin.MapDelete("/ariza/{id:int}", async (int id, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            return Catalog.Saved(await conn.ExecuteAsync("DELETE FROM ariza WHERE ariza_id=@id", new { id }));
        });

        admin.MapPost("/ariza/{id:int}/durum", async (int id, Progress input, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            await using var tx = await conn.BeginTransactionAsync();
            await conn.ExecuteAsync("SELECT set_config('app.kullanici_id', @actor, true)",
                new { actor = user.Id().ToString() }, tx);
            var count = await conn.ExecuteAsync("""
                UPDATE ariza SET durum=@Durum, oncelik=@Oncelik WHERE ariza_id=@id
                """, new { id, input.Durum, input.Oncelik }, tx);
            await tx.CommitAsync();
            return Catalog.Saved(count);
        });

        admin.MapPost("/ariza/{id:int}/ata", async (int id, Assignment input, ClaimsPrincipal user, NpgsqlDataSource db) =>
        {
            await using var conn = await db.OpenConnectionAsync();
            await using var tx = await conn.BeginTransactionAsync();
            await conn.ExecuteAsync("CALL teknisyen_ata(@id,@actor,@Teknisyen)",
                new { id, actor = user.Id(), input.Teknisyen }, tx);
            await tx.CommitAsync();
            return Results.Ok();
        });

        admin.MapGet("/rapor", async ([AsParameters] Filters f, NpgsqlDataSource db) =>
        {
            f.Validate();
            await using var conn = await db.OpenConnectionAsync();
            var row = await conn.QuerySingleAsync("""
                CALL ariza_raporu(@Durum,@Oncelik,@Teknisyen,CAST(@Ilk AS date),CAST(@Son AS date),NULL,NULL,NULL,NULL)
                """, f);
            return new { row.tamamlanan, row.bekleyen, row.ortalama_dakika,
                         yukler = JsonSerializer.Deserialize<JsonElement>((string)row.yukler) };
        });
    }
}
