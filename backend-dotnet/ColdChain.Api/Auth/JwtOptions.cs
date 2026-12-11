namespace ColdChain.Api.Auth;

public class JwtOptions
{
    public const string Section = "Jwt";

    public string Issuer { get; set; } = "ColdChain.Api";
    public string Audience { get; set; } = "ColdChain.Clients";

    /// <summary>Clé HMAC (≥ 32 caractères). Jamais dans appsettings : user-secrets en dev, variable Jwt__Key ailleurs.</summary>
    public string Key { get; set; } = string.Empty;

    public int ExpiresMinutes { get; set; } = 480;
}
