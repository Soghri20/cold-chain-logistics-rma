using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Controllers;

[ApiController]
[Route("api/users")]
[Authorize(Roles = Roles.FleetManager)]
public class UsersController(AppDbContext db) : ControllerBase
{
    /// <summary>Liste des comptes, filtrable par rôle (ex. ?role=Driver pour l'affectation des trajets).</summary>
    [HttpGet]
    public async Task<IEnumerable<UserDto>> List([FromQuery] UserRole? role, [FromQuery] bool includeInactive = false)
    {
        var q = db.Users.AsNoTracking();
        if (role is not null) q = q.Where(u => u.Role == role);
        if (!includeInactive) q = q.Where(u => u.IsActive);
        return await q.OrderBy(u => u.FullName)
            .Select(u => new UserDto(u.Id, u.Email, u.FullName, u.Role, u.IsActive))
            .ToListAsync();
    }

    [HttpPost]
    public async Task<ActionResult<UserDto>> Create(CreateUserRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Un compte existe déjà avec cet email.");

        var user = new User
        {
            Email = email,
            FullName = request.FullName.Trim(),
            Role = request.Role,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
        };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(List), null, UserDto.From(user));
    }

    [HttpPost("{id:int}/deactivate")]
    public async Task<ActionResult<UserDto>> Deactivate(int id)
    {
        if (id == User.GetUserId())
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Vous ne pouvez pas désactiver votre propre compte.");

        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();

        if (user.Role == UserRole.Driver &&
            await db.Trips.AnyAsync(t => t.DriverId == id && (t.Status == TripStatus.Planned || t.Status == TripStatus.InTransit)))
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Ce chauffeur a des trajets planifiés ou en cours : réaffectez-les d'abord.");

        user.IsActive = false;
        await db.SaveChangesAsync();
        return UserDto.From(user);
    }

    [HttpPost("{id:int}/activate")]
    public async Task<ActionResult<UserDto>> Activate(int id)
    {
        var user = await db.Users.FindAsync(id);
        if (user is null) return NotFound();
        user.IsActive = true;
        await db.SaveChangesAsync();
        return UserDto.From(user);
    }
}
