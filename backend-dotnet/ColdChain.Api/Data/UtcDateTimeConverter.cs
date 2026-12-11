using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ColdChain.Api.Data;

/// <summary>
/// SQL Server (datetime2) ne conserve pas DateTimeKind : à la relecture on remarque explicitement
/// les dates comme UTC, pour que le JSON sorte avec le suffixe « Z ».
/// </summary>
public class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
    v => v.Kind == DateTimeKind.Local ? v.ToUniversalTime() : v,
    v => DateTime.SpecifyKind(v, DateTimeKind.Utc));
