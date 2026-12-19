using System.Text;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using MongoDB.Driver;
using StackExchange.Redis;

var builder = WebApplication.CreateBuilder(args);

// --- Base relationnelle (SQL Server Express) ------------------------------------------------------
builder.Services.AddDbContext<AppDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("SqlServer")
                   ?? throw new InvalidOperationException("ConnectionStrings:SqlServer manquant.")));

// --- Authentification JWT -------------------------------------------------------------------------
var jwt = builder.Configuration.GetSection(JwtOptions.Section).Get<JwtOptions>() ?? new JwtOptions();
if (Encoding.UTF8.GetByteCount(jwt.Key) < 32)
    throw new InvalidOperationException(
        "Jwt:Key absent ou trop court (32 caractères minimum). En dev : dotnet user-secrets set \"Jwt:Key\" \"...\".");

builder.Services.Configure<JwtOptions>(builder.Configuration.GetSection(JwtOptions.Section));
builder.Services.AddSingleton<JwtTokenService>();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o => o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidIssuer = jwt.Issuer,
        ValidAudience = jwt.Audience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
        ClockSkew = TimeSpan.FromMinutes(1)
    });

// Tout endpoint exige un utilisateur connecté, sauf [AllowAnonymous] explicite (login).
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

// Tentatives de connexion par minute et par adresse IP : 5 par défaut, relevé en Development
// (appsettings.Development.json) pour les démonstrations où plusieurs comptes se connectent.
var loginPerMinute = builder.Configuration.GetValue("RateLimit:LoginPerMinute", 5);
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = loginPerMinute, Window = TimeSpan.FromMinutes(1) }));
});

builder.Services.AddHttpClient("geocoding", client =>
{
    client.BaseAddress = new Uri("https://geocoding-api.open-meteo.com");
    client.Timeout = TimeSpan.FromSeconds(8);
});
builder.Services.AddHttpClient("forecast", client =>
{
    client.BaseAddress = new Uri("https://api.open-meteo.com");
    client.Timeout = TimeSpan.FromSeconds(8);
});
builder.Services.AddHttpClient("risk", client =>
{
    var baseUrl = builder.Configuration["RiskService:BaseUrl"] ?? "http://127.0.0.1:8000";
    client.BaseAddress = new Uri($"{baseUrl.TrimEnd('/')}/");
    client.Timeout = TimeSpan.FromSeconds(8);
});
// --- Redis (cache météo et évaluations) et MongoDB (audit) ---------------------------------------
// Les deux sont optionnels : sans chaîne de connexion, ou s’ils sont injoignables, l’API fonctionne
// avec SQL Server seul. abortConnect=false laisse StackExchange.Redis se reconnecter en arrière-plan.
var redisConnection = builder.Configuration.GetConnectionString("Redis");
builder.Services.AddSingleton(services =>
{
    IConnectionMultiplexer? redis = null;
    if (!string.IsNullOrWhiteSpace(redisConnection))
    {
        var options = ConfigurationOptions.Parse(redisConnection);
        options.AbortOnConnectFail = false;
        options.ConnectTimeout = 2000;
        options.SyncTimeout = options.AsyncTimeout = 2000;
        redis = ConnectionMultiplexer.Connect(options);
    }
    return new RedisCache(redis, services.GetRequiredService<ILogger<RedisCache>>());
});

var mongoConnection = builder.Configuration.GetConnectionString("MongoDb");
builder.Services.AddSingleton(services =>
{
    IMongoDatabase? database = null;
    if (!string.IsNullOrWhiteSpace(mongoConnection))
    {
        var url = MongoUrl.Create(mongoConnection);
        var settings = MongoClientSettings.FromUrl(url);
        settings.ServerSelectionTimeout = TimeSpan.FromSeconds(2);
        settings.ConnectTimeout = TimeSpan.FromSeconds(2);
        database = new MongoClient(settings).GetDatabase(url.DatabaseName ?? "coldchain");
    }
    return new AuditStore(database, services.GetRequiredService<ILogger<AuditStore>>());
});

builder.Services.AddScoped<RouteWeather>();
builder.Services.AddScoped<TripEvaluation>();

// --- API ------------------------------------------------------------------------------------------
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();
if (builder.Environment.IsDevelopment())
{
    builder.Services.AddCors(options => options.AddPolicy("ExpoDevelopment", policy =>
        policy.WithOrigins("http://localhost:8081", "http://127.0.0.1:8081")
            .WithMethods("GET", "POST")
            .WithHeaders("Authorization", "Content-Type")));
}

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "ColdChain API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "Jeton obtenu via POST /api/auth/login"
    });
    c.AddSecurityRequirement(doc => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", doc)] = []
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    await DevDataSeeder.SeedAsync(db, app.Configuration, app.Logger);
}

await app.Services.GetRequiredService<AuditStore>().EnsureIndexesAsync();
var redisCache = app.Services.GetRequiredService<RedisCache>();
app.Logger.LogInformation("Redis : {State} · MongoDB : {Mongo}",
    !redisCache.Enabled ? "désactivé" : redisCache.IsConnected ? "connecté" : "injoignable (cache ignoré)",
    app.Services.GetRequiredService<AuditStore>().Enabled ? "configuré" : "désactivé");

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseHttpsRedirection();
app.UseDefaultFiles();
app.UseStaticFiles();
if (app.Environment.IsDevelopment())
    app.UseCors("ExpoDevelopment");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();

app.Run();
