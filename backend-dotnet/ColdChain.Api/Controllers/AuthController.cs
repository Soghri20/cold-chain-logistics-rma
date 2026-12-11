using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(AppDbContext db, JwtTokenService jwt) : ControllerBase
{
    /// <summary>Connexion par email + mot de passe ; renvoie un JWT (web et mobile).</summary>
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [HttpPost("login")]
    public async Task<ActionResult<LoginResponse>> Login(LoginRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email);

        // Même réponse pour « inconnu », « inactif » et « mauvais mot de passe ».
        if (user is null || !user.IsActive || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Identifiants invalides.");

        var (token, expiresAt) = jwt.CreateToken(user);
        return new LoginResponse(token, expiresAt, UserDto.From(user));
    }

    [HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me()
    {
        var user = await db.Users.FindAsync(User.GetUserId());
        return user is null || !user.IsActive ? Unauthorized() : UserDto.From(user);
    }
}
