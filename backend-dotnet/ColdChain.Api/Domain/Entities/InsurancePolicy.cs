namespace ColdChain.Api.Domain.Entities;

public class InsurancePolicy
{
    public int Id { get; set; }

    public int QuoteId { get; set; }
    public InsuranceQuote Quote { get; set; } = null!;

    /// <summary>Redondant avec Quote.TripId, mais porte l'index unique « une police par trajet ».</summary>
    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    public string PolicyNumber { get; set; } = string.Empty;
    public decimal CoveredValueMad { get; set; }
    public decimal PremiumMad { get; set; }
    public PolicyStatus Status { get; set; } = PolicyStatus.Active;

    /// <summary>SHA-256 (hex) des champs contractuels, calculé à l'émission.</summary>
    public string IntegrityHash { get; set; } = string.Empty;

    public DateTime IssuedAtUtc { get; set; }
    public int IssuedById { get; set; }
    public User IssuedBy { get; set; } = null!;
}
