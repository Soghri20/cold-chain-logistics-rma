using System.Text.Json;
using ColdChain.Api.Data;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Services;

public sealed class EvaluationException(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}

public sealed class TripEvaluation(
    AppDbContext db, RouteWeather weather, IHttpClientFactory clients, RedisCache cache, AuditStore audit,
    ILogger<TripEvaluation> logger)
{
    private static readonly JsonSerializerOptions MlJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    /// <summary>
    /// Dernière évaluation du trajet : Redis (risk:trip:{id}) puis, à défaut, la dernière cotation SQL.
    /// </summary>
    public async Task<(TripEvaluationDto? Result, bool FromCache)> GetLatestAsync(int tripId, CancellationToken cancellationToken)
    {
        var cached = await cache.GetAsync<TripEvaluationDto>(RedisCache.RiskKey(tripId));
        if (cached is not null) return (cached, true);

        var quote = await db.InsuranceQuotes.AsNoTracking()
            .Where(q => q.TripId == tripId && q.EvaluationJson != null)
            .OrderByDescending(q => q.CreatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);
        if (quote is null) return (null, false);

        var result = new TripEvaluationDto(ToDto(quote),
            JsonSerializer.Deserialize<EvaluationDetails>(quote.EvaluationJson!, JsonSerializerOptions.Web)!);
        await CacheAsync(result);
        return (result, false);
    }

    /// <summary>À appeler dès que la cotation en cache ne reflète plus l’état SQL du trajet.</summary>
    public Task ForgetAsync(int tripId) => cache.RemoveAsync(RedisCache.RiskKey(tripId));

    private Task CacheAsync(TripEvaluationDto result)
    {
        // Une cotation en attente vit jusqu’à son expiration ; une cotation figée reste 10 minutes.
        var ttl = result.Quote.Status == QuoteStatus.Pending
            ? result.Quote.ExpiresAtUtc - DateTime.UtcNow
            : TimeSpan.FromMinutes(10);
        return cache.SetAsync(RedisCache.RiskKey(result.Quote.TripId), result, ttl);
    }

    private static InsuranceQuoteDto ToDto(InsuranceQuote quote) => new(quote.Id, quote.TripId,
        quote.SpoilageProbability, quote.RiskLevel, quote.ForecastMaxTempC, quote.ForecastAvgTempC,
        quote.BasePremiumMad, quote.DynamicPremiumMad, quote.Status, quote.CreatedAtUtc, quote.ExpiresAtUtc);

    public async Task<TripEvaluationDto> EvaluateAsync(int id, int requestedById, CancellationToken cancellationToken)
    {
        var initial = await LoadAsync(id, cancellationToken);
        EnsureEligible(initial, DateTime.UtcNow);

        WeatherSnapshot forecast;
        RiskPrediction prediction;
        RiskInputs inputs;
        try
        {
            forecast = await weather.GetAsync(initial.Origin, initial.Destination, initial.Departure,
                initial.Duration, cancellationToken);
            inputs = new(id, initial.Category, initial.Sensitivity, initial.MinTempC, initial.MaxTempC,
                initial.ShelfLife, initial.Distance, initial.Duration, forecast.MaxTempC, forecast.AvgTempC,
                forecast.HeatAlert, Math.Max(0, initial.Departure.Year - initial.VehicleYear), initial.IncidentRate);

            using var client = clients.CreateClient("risk");
            using var response = await client.PostAsJsonAsync("predict/spoilage-risk", inputs, MlJson, cancellationToken);
            prediction = (await response.EnsureSuccessStatusCode()
                .Content.ReadFromJsonAsync<RiskPrediction>(MlJson, cancellationToken))!;
        }
        catch (Exception ex) when (ex is HttpRequestException or JsonException
            || (ex is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            logger.LogWarning(ex, "Dépendance météo ou ML en échec pour le trajet {TripId}", id);
            throw new EvaluationException(502, "Le service météo ou le service ML est indisponible.");
        }

        if (prediction?.SpoilageProbability is not (>= 0m and <= 1m)
            || string.IsNullOrWhiteSpace(prediction.ModelVersion)
            || prediction.TopFactors is null)
            throw new EvaluationException(502, "Réponse du service ML incomplète ou invalide.");

        var probability = decimal.Round(prediction.SpoilageProbability.Value, 4, MidpointRounding.AwayFromZero);
        var level = InsuranceQuote.LevelFor(probability);
        const decimal baseRate = 0.005m;
        var multiplier = 1m + probability;
        var details = new EvaluationDetails(forecast, inputs, prediction.ModelVersion, prediction.TopFactors,
            baseRate, multiplier);

        // L’HTTP est terminé. Le verrou ne couvre que la relecture et l’écriture SQL.
        await using var transaction = await TripWriteLock.AcquireAsync(db, id, cancellationToken);
        var current = await LoadAsync(id, cancellationToken);
        var now = DateTime.UtcNow;
        EnsureEligible(current, now);
        if (initial != current)
            throw new EvaluationException(409, "Les données du trajet ont changé. Relancez l’évaluation.");

        await db.InsuranceQuotes
            .Where(q => q.TripId == id && q.Status == QuoteStatus.Pending)
            .ExecuteUpdateAsync(update => update.SetProperty(q => q.Status, QuoteStatus.Expired), cancellationToken);

        var quote = new InsuranceQuote
        {
            TripId = id,
            SpoilageProbability = probability,
            RiskLevel = level,
            ForecastMaxTempC = forecast.MaxTempC,
            ForecastAvgTempC = forecast.AvgTempC,
            BasePremiumMad = decimal.Round(current.CargoValue * baseRate, 2, MidpointRounding.AwayFromZero),
            DynamicPremiumMad = decimal.Round(current.CargoValue * baseRate * multiplier, 2, MidpointRounding.AwayFromZero),
            CreatedAtUtc = now,
            ExpiresAtUtc = current.Departure < now.AddHours(24) ? current.Departure : now.AddHours(24),
            EvaluationJson = JsonSerializer.Serialize(details, JsonSerializerOptions.Web)
        };

        db.InsuranceQuotes.Add(quote);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        var result = new TripEvaluationDto(ToDto(quote), details);
        await CacheAsync(result);
        await audit.RecordAssessmentAsync(new RiskAssessmentRecord
        {
            TripId = id,
            QuoteId = quote.Id,
            RequestedById = requestedById,
            CreatedAtUtc = now,
            ModelVersion = prediction.ModelVersion,
            SpoilageProbability = probability,
            RiskLevel = level.ToString(),
            TopFactors = prediction.TopFactors,
            ModelInputs = inputs,
            Weather = forecast,
            BaseRate = baseRate,
            RiskMultiplier = multiplier,
            BasePremiumMad = quote.BasePremiumMad,
            DynamicPremiumMad = quote.DynamicPremiumMad
        });
        return result;
    }

    private async Task<EvaluationInput> LoadAsync(int id, CancellationToken cancellationToken) =>
        await db.Trips.AsNoTracking()
            .Where(t => t.Id == id)
            .Select(t => new EvaluationInput(t.Status, t.Policy != null, t.Origin, t.Destination,
                t.PlannedDepartureUtc, t.VehicleId, t.DriverId, t.Vehicle.Year, t.Vehicle.PastIncidentRate,
                t.CargoCategory.Code, t.CargoCategory.SensitivityFactor, t.CargoCategory.MinTempC,
                t.CargoCategory.MaxTempC, t.DistanceKm, t.EstimatedDurationHours, t.ShelfLifeRemainingHours,
                t.CargoValueMad))
            .SingleOrDefaultAsync(cancellationToken)
        ?? throw new EvaluationException(404, "Trajet introuvable.");

    private static void EnsureEligible(EvaluationInput trip, DateTime now)
    {
        if (trip.Status != TripStatus.Planned || trip.HasPolicy || trip.Departure <= now)
            throw new EvaluationException(409, "Seul un trajet planifié, à venir et sans police peut être évalué.");
    }

    private sealed record EvaluationInput(TripStatus Status, bool HasPolicy, string Origin, string Destination,
        DateTime Departure, int VehicleId, int DriverId, int VehicleYear, decimal IncidentRate, string Category,
        decimal Sensitivity, decimal MinTempC, decimal MaxTempC, decimal Distance, decimal Duration,
        decimal ShelfLife, decimal CargoValue);
}
