using System.Security.Claims;

namespace ColdChain.Api.Auth;

public static class ClaimsPrincipalExtensions
{
    // JwtBearer mappe "sub" -> NameIdentifier et "role" -> ClaimTypes.Role (MapInboundClaims par défaut).
    public static int GetUserId(this ClaimsPrincipal user) =>
        int.Parse(user.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? throw new InvalidOperationException("Jeton sans identifiant utilisateur."));
}
