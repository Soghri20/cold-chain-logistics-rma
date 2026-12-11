using System.ComponentModel.DataAnnotations;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;

namespace ColdChain.Api.Dtos;

public record LoginRequest(
    [Required, EmailAddress] string Email,
    [Required] string Password);

public record LoginResponse(string AccessToken, DateTime ExpiresAtUtc, UserDto User);

public record UserDto(int Id, string Email, string FullName, UserRole Role, bool IsActive)
{
    public static UserDto From(User u) => new(u.Id, u.Email, u.FullName, u.Role, u.IsActive);
}

public record CreateUserRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required, MaxLength(150)] string FullName,
    [Required, MinLength(8), MaxLength(72)] string Password,
    [Required] UserRole Role);
