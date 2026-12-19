using System.Globalization;
using System.Text.Json.Serialization;
using ColdChain.Api.Dtos;
using Microsoft.AspNetCore.WebUtilities;

namespace ColdChain.Api.Services;

public sealed class RouteWeather(
    IHttpClientFactory clients, IConfiguration configuration, IWebHostEnvironment environment,
    RedisCache cache, ILogger<RouteWeather> logger)
{
    // Open-Meteo actualise ses prévisions toutes les heures.
    private static readonly TimeSpan CacheDuration = TimeSpan.FromHours(1);

    public async Task<WeatherSnapshot> GetAsync(
        string origin, string destination, DateTime departure, decimal durationHours, CancellationToken cancellationToken)
    {
        var key = RedisCache.WeatherKey(origin, destination, departure, durationHours);
        var cached = await cache.GetAsync<WeatherSnapshot>(key);
        if (cached is not null)
        {
            logger.LogInformation("Météo servie par Redis ({Key})", key);
            return cached;
        }

        var forecast = await FetchAsync(origin, destination, departure, durationHours, cancellationToken);
        await cache.SetAsync(key, forecast, CacheDuration);
        return forecast;
    }

    private async Task<WeatherSnapshot> FetchAsync(
        string origin, string destination, DateTime departure, decimal durationHours, CancellationToken cancellationToken)
    {
        if (configuration["Weather:Mode"] == "Demo")
        {
            if (!environment.IsDevelopment())
                throw new InvalidOperationException("Weather:Mode=Demo requiert l’environnement Development.");
            if (!IsCasaMarrakech(origin, destination))
                throw new EvaluationException(422, "La météo de démo couvre Casablanca ↔ Marrakech uniquement.");

            return Summarize("demo", [28m, 39m]);
        }

        var arrival = departure.AddHours((double)durationHours);
        var today = DateTime.UtcNow.Date;
        if (departure.Date < today || arrival.Date >= today.AddDays(16))
            throw new EvaluationException(422, "Le trajet dépasse les 16 jours de prévision météo (UTC).");

        var fromTask = LocateAsync(origin, cancellationToken);
        var toTask = LocateAsync(destination, cancellationToken);
        await Task.WhenAll(fromTask, toTask);

        var first = TemperatureAsync(await fromTask, departure, cancellationToken);
        var last = TemperatureAsync(await toTask, arrival, cancellationToken);
        return Summarize("open-meteo", await Task.WhenAll(first, last));
    }

    private async Task<Coordinates> LocateAsync(string city, CancellationToken cancellationToken)
    {
        var search = city.Trim().Equals("Casa", StringComparison.OrdinalIgnoreCase) ? "Casablanca" : city;
        var uri = QueryHelpers.AddQueryString("/v1/search", new Dictionary<string, string?>
        {
            ["name"] = search, ["count"] = "1", ["countryCode"] = "MA", ["language"] = "fr"
        });

        using var client = clients.CreateClient("geocoding");
        var result = await client.GetFromJsonAsync<Locations>(uri, cancellationToken);
        return result?.Results?.FirstOrDefault()
            ?? throw new EvaluationException(422, $"Ville marocaine introuvable pour la météo : {city}.");
    }

    private async Task<decimal> TemperatureAsync(
        Coordinates point, DateTime time, CancellationToken cancellationToken)
    {
        var hour = new DateTime(time.Year, time.Month, time.Day, time.Hour, 0, 0, DateTimeKind.Utc);
        var timestamp = hour.ToString("yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture);
        var uri = QueryHelpers.AddQueryString("/v1/forecast", new Dictionary<string, string?>
        {
            ["latitude"] = point.Latitude.ToString(CultureInfo.InvariantCulture),
            ["longitude"] = point.Longitude.ToString(CultureInfo.InvariantCulture),
            ["hourly"] = "temperature_2m", ["timezone"] = "GMT",
            ["start_hour"] = timestamp, ["end_hour"] = timestamp
        });

        using var client = clients.CreateClient("forecast");
        var result = await client.GetFromJsonAsync<Forecast>(uri, cancellationToken);
        if (result?.Hourly is { Time: [var returnedHour], Temperatures: [decimal value] }
            && returnedHour == timestamp && value is >= -90m and <= 65m)
            return value;

        throw new EvaluationException(502, "Aucune température exploitable pour l’heure prévue.");
    }

    private static WeatherSnapshot Summarize(string source, decimal[] temperatures)
    {
        var max = temperatures.Max();
        return new(source, max, decimal.Round(temperatures.Average(), 2), max >= 35m);
    }

    private static bool IsCasaMarrakech(string origin, string destination)
    {
        static bool IsCasa(string city) => city.Equals("Casa", StringComparison.OrdinalIgnoreCase)
            || city.Equals("Casablanca", StringComparison.OrdinalIgnoreCase);
        static bool IsMarrakech(string city) => city.Equals("Marrakech", StringComparison.OrdinalIgnoreCase);
        return (IsCasa(origin) && IsMarrakech(destination)) || (IsMarrakech(origin) && IsCasa(destination));
    }

    private sealed record Coordinates(decimal Latitude, decimal Longitude);
    private sealed record Locations(Coordinates[]? Results);
    private sealed record Forecast(HourlyForecast? Hourly);
    private sealed record HourlyForecast(string[] Time, [property: JsonPropertyName("temperature_2m")] decimal?[] Temperatures);
}
