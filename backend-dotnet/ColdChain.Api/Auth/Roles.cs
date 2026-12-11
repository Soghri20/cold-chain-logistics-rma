using ColdChain.Api.Domain;

namespace ColdChain.Api.Auth;

/// <summary>Noms de rôles utilisables dans [Authorize(Roles = ...)].</summary>
public static class Roles
{
    public const string FleetManager = nameof(UserRole.FleetManager);
    public const string Driver = nameof(UserRole.Driver);
    public const string RMAUnderwriter = nameof(UserRole.RMAUnderwriter);

    public const string ManagerOrUnderwriter = FleetManager + "," + RMAUnderwriter;
}
