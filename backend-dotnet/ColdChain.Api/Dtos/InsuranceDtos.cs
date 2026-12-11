using ColdChain.Api.Domain;

namespace ColdChain.Api.Dtos;

public record InsuranceQuoteDto(
    int Id, int TripId, decimal SpoilageProbability, RiskLevel RiskLevel,
    decimal? ForecastMaxTempC, decimal? ForecastAvgTempC,
    decimal BasePremiumMad, decimal DynamicPremiumMad, QuoteStatus Status,
    DateTime CreatedAtUtc, DateTime ExpiresAtUtc);

public record InsurancePolicyDto(
    int Id, string PolicyNumber, int TripId, int QuoteId, decimal CoveredValueMad, decimal PremiumMad,
    PolicyStatus Status, string IntegrityHash, DateTime IssuedAtUtc, int IssuedById, string IssuedByName);

public record PolicyVerificationDto(int PolicyId, string StoredHash, string ComputedHash, bool IsValid);
