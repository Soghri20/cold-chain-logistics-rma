using System.Globalization;
using System.Text;
using System.Text.Json;
using StackExchange.Redis;

namespace ColdChain.Api.Services;

/// <summary>
/// Cache Redis du cahier des charges : météo par itinéraire et dernier résultat d’évaluation par trajet.
/// Redis accélère sans être indispensable : s’il est absent ou injoignable, chaque appel devient un
/// « cache miss » et l’API continue avec SQL Server et les services externes.
/// </summary>
public sealed class RedisCache(IConnectionMultiplexer? redis, ILogger<RedisCache> logger)
{
    public bool Enabled => redis is not null;
    public bool IsConnected => redis?.IsConnected == true;

    /// <summary>
    /// weather:{origine}:{destination}:{date} — la date est l’heure UTC de départ, suivie de la durée,
    /// car la prévision lit la température au départ et à l’arrivée.
    /// </summary>
    public static string WeatherKey(string origin, string destination, DateTime departureUtc, decimal durationHours) =>
        $"weather:{City(origin)}:{City(destination)}:{departureUtc:yyyy-MM-dd'T'HH}+{durationHours.ToString("0.##", CultureInfo.InvariantCulture)}h";

    public static string RiskKey(int tripId) => $"risk:trip:{tripId}";

    public async Task<T?> GetAsync<T>(string key) where T : class
    {
        if (!IsConnected) return null;
        try
        {
            var value = await redis!.GetDatabase().StringGetAsync(key);
            return value.IsNullOrEmpty ? null : JsonSerializer.Deserialize<T>(value.ToString(), JsonSerializerOptions.Web);
        }
        catch (Exception ex) when (ex is RedisException or TimeoutException or JsonException)
        {
            logger.LogWarning(ex, "Lecture Redis impossible pour {Key}", key);
            return null;
        }
    }

    public async Task SetAsync<T>(string key, T value, TimeSpan ttl)
    {
        if (!IsConnected || ttl <= TimeSpan.Zero) return;
        try
        {
            await redis!.GetDatabase().StringSetAsync(key, JsonSerializer.Serialize(value, JsonSerializerOptions.Web), ttl);
        }
        catch (Exception ex) when (ex is RedisException or TimeoutException)
        {
            logger.LogWarning(ex, "Écriture Redis impossible pour {Key}", key);
        }
    }

    public async Task RemoveAsync(string key)
    {
        if (!IsConnected) return;
        try
        {
            await redis!.GetDatabase().KeyDeleteAsync(key);
        }
        catch (Exception ex) when (ex is RedisException or TimeoutException)
        {
            logger.LogWarning(ex, "Suppression Redis impossible pour {Key}", key);
        }
    }

    /// <summary>« Casa », « casablanca » et « Casablanca » partagent la même clé.</summary>
    private static string City(string city)
    {
        var name = city.Trim().ToLowerInvariant();
        if (name == "casa") name = "casablanca";

        var builder = new StringBuilder(name.Length);
        foreach (var c in name.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(c) == UnicodeCategory.NonSpacingMark) continue;
            builder.Append(char.IsLetterOrDigit(c) ? c : '-');
        }
        return builder.ToString();
    }
}
