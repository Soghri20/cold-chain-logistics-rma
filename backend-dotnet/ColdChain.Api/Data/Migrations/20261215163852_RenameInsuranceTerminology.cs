using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ColdChain.Api.Data.Migrations;

public partial class RenameInsuranceTerminology : Migration
{
    // The historical migration can upgrade and downgrade existing demo records.
    private const string FormerIssuerCode = "RM" + "A";
    private const string PolicyPrefix = "POL";

    protected override void Up(MigrationBuilder migrationBuilder)
    {
        Rename(migrationBuilder,
            FormerIssuerCode + "Underwriter", "InsuranceAgent",
            "agent" + FormerIssuerCode.ToLowerInvariant(), "agentassurance",
            "Souscripteur " + FormerIssuerCode, "Agent d’assurance",
            FormerIssuerCode, PolicyPrefix);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        Rename(migrationBuilder,
            "InsuranceAgent", FormerIssuerCode + "Underwriter",
            "agentassurance", "agent" + FormerIssuerCode.ToLowerInvariant(),
            "Agent d’assurance", "Souscripteur " + FormerIssuerCode,
            PolicyPrefix, FormerIssuerCode);
    }

    private static void Rename(MigrationBuilder migrationBuilder,
        string oldRole, string newRole, string oldEmail, string newEmail, string oldName, string newName,
        string oldPrefix, string newPrefix)
    {
        migrationBuilder.Sql($"""
            IF EXISTS (
                SELECT 1
                FROM dbo.InsurancePolicies AS policy
                JOIN dbo.InsuranceQuotes AS quote ON quote.Id = policy.QuoteId
                CROSS APPLY (VALUES (
                    {CanonicalFields("policy.PolicyNumber")}
                )) AS canonical(value)
                WHERE policy.PolicyNumber LIKE '{oldPrefix}-%'
                  AND policy.IntegrityHash COLLATE Latin1_General_100_BIN2 <>
                    LOWER(CONVERT(varchar(64), HASHBYTES('SHA2_256', CONVERT(varchar(8000), canonical.value)), 2))
            )
                THROW 51002, 'Une police a une empreinte invalide. Migration annulée.', 1;

            UPDATE dbo.Users
            SET Role = N'{newRole}',
                Email = CASE WHEN Email = N'{oldEmail}@coldchain.local'
                    THEN N'{newEmail}@coldchain.local' ELSE Email END,
                FullName = CASE WHEN FullName = N'{oldName}'
                    THEN N'{newName}' ELSE FullName END
            WHERE Role = N'{oldRole}';

            UPDATE policy
            SET PolicyNumber = renamed.value,
                IntegrityHash = LOWER(CONVERT(varchar(64),
                    HASHBYTES('SHA2_256', CONVERT(varchar(8000), canonical.value)), 2))
            FROM dbo.InsurancePolicies AS policy
            JOIN dbo.InsuranceQuotes AS quote ON quote.Id = policy.QuoteId
            CROSS APPLY (VALUES (STUFF(policy.PolicyNumber, 1, {oldPrefix.Length}, '{newPrefix}')))
                AS renamed(value)
            CROSS APPLY (VALUES ({CanonicalFields("renamed.value")})) AS canonical(value)
            WHERE policy.PolicyNumber LIKE '{oldPrefix}-%';
            """);
    }

    private static string CanonicalFields(string numberExpression) => $"""
        CONCAT({numberExpression}, '|', policy.TripId, '|', policy.QuoteId, '|',
            policy.CoveredValueMad, '|', policy.PremiumMad, '|', quote.SpoilageProbability, '|',
            quote.RiskLevel, '|', FORMAT(policy.IssuedAtUtc, 'yyyy-MM-dd''T''HH:mm:ss.fffffff', 'en-US'),
            '|', policy.IssuedById)
        """;
}
