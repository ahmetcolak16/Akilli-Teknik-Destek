using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Dapper;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
var database = builder.Configuration["DestekDb"] ?? "akilli_teknik_destek";
var connection = new NpgsqlConnectionStringBuilder
{
    Host = "127.0.0.1", Port = 55432, Database = database, Username = "destek_web",
    Passfile = Path.Combine(builder.Environment.ContentRootPath, "postgresql-local", "web.pgpass"),
    Timezone = "Europe/Istanbul", Timeout = 5
};
builder.Services.AddSingleton(_ => NpgsqlDataSource.Create(connection.ConnectionString));
builder.Services.AddAuthentication("Destek").AddCookie("Destek", options =>
{
    options.Cookie.Name = "Destek." + database;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.ExpireTimeSpan = TimeSpan.FromHours(8);
    options.Events.OnRedirectToLogin = context => { context.Response.StatusCode = 401; return Task.CompletedTask; };
    options.Events.OnRedirectToAccessDenied = context => { context.Response.StatusCode = 403; return Task.CompletedTask; };
    options.Events.OnValidatePrincipal = async context =>
    {
        var db = context.HttpContext.RequestServices.GetRequiredService<NpgsqlDataSource>();
        var user = context.Principal!;
        await using var conn = await db.OpenConnectionAsync();
        var account = await conn.QuerySingleOrDefaultAsync<Account>(
            "SELECT kullanici_id, ad_soyad, rol, sifre_ozeti FROM kullanici WHERE kullanici_id=@id",
            new { id = user.Id() });
        if (account == null || account.Stamp != user.FindFirstValue("stamp"))
            context.RejectPrincipal();
    };
});
builder.Services.AddAuthorization(options => options.AddPolicy("Yonetim", policy => policy.RequireRole("yonetici")));
var app = builder.Build();
app.Use(async (context, next) =>
{
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    if (!HttpMethods.IsGet(context.Request.Method) && context.Request.Headers["X-Destek"] != "1")
    {
        context.Response.StatusCode = 403;
        return;
    }
    try { await next(); }
    catch (Exception ex) when (ex is NpgsqlException or ArgumentException or BadHttpRequestException)
    {
        var message = ex switch
        {
            PostgresException { SqlState: "P0001" } error => error.MessageText,
            PostgresException { SqlState: "23505" } => "Bu e-posta veya envanter numarası zaten kayıtlı.",
            PostgresException { SqlState: "23503" } => "İlişkili kayıtları kontrol edin. Kullanımdaki kayıtlar silinemez.",
            PostgresException { SqlState: "23514" } => "Durum, öncelik veya tarih değerlerini kontrol edin.",
            ArgumentException error => error.Message,
            BadHttpRequestException => "Form alanlarını kontrol edin.",
            _ => "İşlem tamamlanamadı. Veritabanı bağlantısını kontrol edin."
        };
        if (ex is NpgsqlException) app.Logger.LogWarning("SQL hatası {State}", ((NpgsqlException)ex).SqlState);
        context.Response.StatusCode = ex is NpgsqlException and not PostgresException ? 503 : 400;
        await context.Response.WriteAsJsonAsync(new { error = message });
    }
});
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/oturum", async (ClaimsPrincipal user, NpgsqlDataSource db) =>
{
    await using var conn = await db.OpenConnectionAsync();
    return new {
        kurulum = !await conn.ExecuteScalarAsync<bool>("SELECT EXISTS(SELECT FROM kullanici)"),
        ad = user.Identity?.Name, yonetici = user.Admin(),
        id = user.Identity?.IsAuthenticated == true ? user.Id() : 0
    };
});

app.MapPost("/api/kurulum", async (Login input, NpgsqlDataSource db) =>
{
    var email = Check.Email(input.Email);
    var name = Check.Text(input.Name);
    var hash = Check.Hash(input.Password);
    await using var conn = await db.OpenConnectionAsync();
    await using var tx = await conn.BeginTransactionAsync();
    await conn.ExecuteAsync("LOCK TABLE kullanici IN SHARE ROW EXCLUSIVE MODE", transaction: tx);
    if (await conn.ExecuteScalarAsync<bool>("SELECT EXISTS(SELECT FROM kullanici)", transaction: tx))
        return Results.Conflict(new { error = "Yönetici zaten oluşturuldu. Giriş yapın." });
    await conn.ExecuteAsync("""
        INSERT INTO kullanici(e_posta, ad_soyad, sifre_ozeti, rol)
        VALUES (@email, @name, @hash, 'yonetici')
        """, new { email, name, hash }, tx);
    await tx.CommitAsync();
    return Results.Ok();
});

app.MapPost("/api/kayit", async (Login input, NpgsqlDataSource db) =>
{
    var email = Check.Email(input.Email);
    var name = Check.Text(input.Name);
    var hash = Check.Hash(input.Password);
    await using var conn = await db.OpenConnectionAsync();
    var count = await conn.ExecuteAsync("""
        INSERT INTO kullanici(e_posta, ad_soyad, sifre_ozeti, rol)
        SELECT @email, @name, @hash, 'kullanici'
        WHERE EXISTS (SELECT FROM kullanici WHERE rol='yonetici')
        ON CONFLICT (e_posta) DO NOTHING
        """, new { email, name, hash });
    if (count == 0)
        return Results.Conflict(new { error = "Hesap oluşturulamadı. Yönetici kurulumu tamamlandıysa e-posta adresinizi kontrol edin." });
    return Results.Ok();
});

app.MapPost("/api/giris", async (Login input, HttpContext http, NpgsqlDataSource db) =>
{
    await using var conn = await db.OpenConnectionAsync();
    var account = await conn.QuerySingleOrDefaultAsync<Account>("""
        SELECT kullanici_id, ad_soyad, rol, sifre_ozeti FROM kullanici WHERE e_posta=@email
        """, new { email = Check.Email(input.Email) });
    if (account == null || !Check.Matches(account.sifre_ozeti, input.Password))
        return Results.BadRequest(new { error = "E-posta veya parola hatalı." });
    Claim[] claims = [
        new(ClaimTypes.NameIdentifier, account.kullanici_id.ToString()),
        new(ClaimTypes.Name, account.ad_soyad), new(ClaimTypes.Role, account.rol),
        new("stamp", account.Stamp)
    ];
    await http.SignInAsync("Destek", new ClaimsPrincipal(new ClaimsIdentity(claims, "Destek")),
        new AuthenticationProperties { IsPersistent = input.Remember });
    return Results.Ok();
});
app.MapPost("/api/cikis", (HttpContext http) => http.SignOutAsync("Destek"));

var api = app.MapGroup("/api").RequireAuthorization();
var admin = api.MapGroup("/yonetim").RequireAuthorization("Yonetim");
Catalog.Map(api, admin);
Tickets.Map(api, admin);
app.Run();

record Login(string Email, string Password, string? Name, bool Remember = false);
record Account(int kullanici_id, string ad_soyad, string rol, string sifre_ozeti)
{
    public string Stamp => Convert.ToHexString(SHA256.HashData(
        Encoding.UTF8.GetBytes($"{ad_soyad}:{rol}:{sifre_ozeti}")));
}

static class Check
{
    public static int Id(this ClaimsPrincipal user) => int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)!);
    public static bool Admin(this ClaimsPrincipal user) => user.IsInRole("yonetici");
    public static string Text(string? value, int limit = 160)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Length > limit)
            throw new ArgumentException($"Zorunlu alanları doldurun. En fazla {limit} karakter girebilirsiniz.");
        return value.Trim();
    }

    public static string Email(string? value)
    {
        var email = Text(value, 254).ToLowerInvariant();
        if (!System.Net.Mail.MailAddress.TryCreate(email, out var address) || address.Address != email)
            throw new ArgumentException("Geçerli bir e-posta girin.");
        return email;
    }

    public static string Hash(string? password)
    {
        if (string.IsNullOrWhiteSpace(password) || password.Length is < 8 or > 128)
            throw new ArgumentException("Parola 8 ile 128 karakter arasında olmalı.");
        return new PasswordHasher<string>().HashPassword("", password);
    }

    public static bool Matches(string hash, string password)
    {
        try { return new PasswordHasher<string>().VerifyHashedPassword("", hash, password) != PasswordVerificationResult.Failed; }
        catch (FormatException) { return false; }
    }
}

