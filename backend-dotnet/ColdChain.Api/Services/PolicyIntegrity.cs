using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using ColdChain.Api.Domain.Entities;

namespace ColdChain.Api.Services;

/// <summary>
/// Empreinte d'intégrité d'une police : SHA-256 des champs contractuels sous une forme canonique.
/// Recalculée par GET /api/insurance/policies/{id}/verify pour détecter toute altération en base.
/// </summary>
public static class PolicyIntegrity
{
    public static string Compute(InsurancePolicy policy, InsuranceQuote quote)
    {
        var inv = CultureInfo.InvariantCulture;
        var canonical = string.Join('|',
            policy.PolicyNumber,
            policy.TripId.ToString(inv),
            policy.QuoteId.ToString(inv),
            policy.CoveredValueMad.ToString("F2", inv),
            policy.PremiumMad.ToString("F2", inv),
            quote.SpoilageProbability.ToString("F4", inv),
            quote.RiskLevel.ToString(),
            // Format explicite sans fuseau : le Kind du DateTime n'est pas conservé par SQL Server.
            policy.IssuedAtUtc.ToString("yyyy-MM-dd'T'HH:mm:ss.fffffff", inv),
            policy.IssuedById.ToString(inv));

        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(canonical))).ToLowerInvariant();
    }
}
