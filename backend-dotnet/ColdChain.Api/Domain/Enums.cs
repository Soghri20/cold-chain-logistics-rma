namespace ColdChain.Api.Domain;

public enum UserRole
{
    FleetManager,
    Driver,
    RMAUnderwriter
}

public enum TripStatus
{
    Planned,
    InTransit,
    Delivered,
    Cancelled
}

/// <summary>Seuils du cahier des charges : FAIBLE &lt; 0,25 ; MODERE 0,25 à &lt; 0,65 ; ELEVE ≥ 0,65.</summary>
public enum RiskLevel
{
    Faible,
    Modere,
    Eleve
}

public enum QuoteStatus
{
    Pending,
    Accepted,
    Expired
}

public enum PolicyStatus
{
    Active,
    Expired,
    Cancelled
}

public enum DamageSeverity
{
    None,
    Minor,
    Moderate,
    Severe,
    TotalLoss
}

public enum DamageReportStatus
{
    Submitted,
    UnderReview,
    Closed
}
