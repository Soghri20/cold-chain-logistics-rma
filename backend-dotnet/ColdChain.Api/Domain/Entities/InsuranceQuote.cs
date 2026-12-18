namespace ColdChain.Api.Domain.Entities;

public class InsuranceQuote
{
    public int Id { get; set; }

    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    /// <summary>P(avarie) retournée par le service ML, entre 0 et 1.</summary>
    public decimal SpoilageProbability { get; set; }

    public RiskLevel RiskLevel { get; set; }
    public decimal? ForecastMaxTempC { get; set; }
    public decimal? ForecastAvgTempC { get; set; }
    public decimal BasePremiumMad { get; set; }
    public decimal DynamicPremiumMad { get; set; }
    public QuoteStatus Status { get; set; } = QuoteStatus.Pending;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAtUtc { get; set; }
    public string? EvaluationJson { get; set; }

    public static RiskLevel LevelFor(decimal probability) => probability switch
    {
        < 0.25m => RiskLevel.Faible,
        < 0.65m => RiskLevel.Modere,
        _ => RiskLevel.Eleve
    };
}
