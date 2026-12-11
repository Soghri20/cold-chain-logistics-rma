using System.ComponentModel.DataAnnotations;
using ColdChain.Api.Domain.Entities;

namespace ColdChain.Api.Dtos;

public record VehicleDto(
    int Id, string PlateNumber, string Model, int Year, string RefrigerationUnit,
    DateOnly? LastServiceDate, decimal PastIncidentRate, bool IsActive)
{
    public static VehicleDto From(Vehicle v) => new(
        v.Id, v.PlateNumber, v.Model, v.Year, v.RefrigerationUnit, v.LastServiceDate, v.PastIncidentRate, v.IsActive);
}

public record VehicleRequest(
    [Required, MaxLength(20)] string PlateNumber,
    [Required, MaxLength(100)] string Model,
    [Range(1980, 2100)] int Year,
    [Required, MaxLength(100)] string RefrigerationUnit,
    DateOnly? LastServiceDate,
    [DecimalRange("0", "1")] decimal PastIncidentRate);

public record CargoCategoryDto(
    int Id, string Code, string Label, decimal MinTempC, decimal MaxTempC, decimal SensitivityFactor, bool IsActive)
{
    public static CargoCategoryDto From(CargoCategory c) => new(
        c.Id, c.Code, c.Label, c.MinTempC, c.MaxTempC, c.SensitivityFactor, c.IsActive);
}

public record CreateCargoCategoryRequest(
    [Required, MaxLength(40), RegularExpression("^[A-Z0-9_]+$", ErrorMessage = "Code en MAJUSCULES_AVEC_UNDERSCORES.")] string Code,
    [Required, MaxLength(100)] string Label,
    [DecimalRange("-60", "40")] decimal MinTempC,
    [DecimalRange("-60", "40")] decimal MaxTempC,
    [DecimalRange("0.1", "10")] decimal SensitivityFactor);

/// <summary>Le code n'est pas modifiable : c'est la clé envoyée au modèle ML.</summary>
public record UpdateCargoCategoryRequest(
    [Required, MaxLength(100)] string Label,
    [DecimalRange("-60", "40")] decimal MinTempC,
    [DecimalRange("-60", "40")] decimal MaxTempC,
    [DecimalRange("0.1", "10")] decimal SensitivityFactor);
