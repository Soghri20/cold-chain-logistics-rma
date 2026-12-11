using System.ComponentModel.DataAnnotations;
using ColdChain.Api.Domain;

namespace ColdChain.Api.Dtos;

public record TripRequest(
    [Range(1, int.MaxValue)] int VehicleId,
    [Range(1, int.MaxValue)] int DriverId,
    [Range(1, int.MaxValue)] int CargoCategoryId,
    [Required, MaxLength(120)] string Origin,
    [Required, MaxLength(120)] string Destination,
    DateTime PlannedDepartureUtc,
    [DecimalRange("0.1", "5000")] decimal DistanceKm,
    [DecimalRange("0.1", "200")] decimal EstimatedDurationHours,
    [DecimalRange("0", "100000000")] decimal CargoValueMad,
    [DecimalRange("0", "10000")] decimal ShelfLifeRemainingHours);

public record TripDto(
    int Id,
    TripStatus Status,
    string Origin,
    string Destination,
    DateTime PlannedDepartureUtc,
    decimal DistanceKm,
    decimal EstimatedDurationHours,
    decimal CargoValueMad,
    decimal ShelfLifeRemainingHours,
    DateTime? ActualDepartureUtc,
    DateTime? ArrivedAtUtc,
    int VehicleId,
    string VehiclePlate,
    int DriverId,
    string DriverName,
    int CargoCategoryId,
    string CargoCategoryCode,
    string CargoCategoryLabel,
    RiskLevel? LatestRiskLevel,
    decimal? LatestSpoilageProbability,
    string? PolicyNumber,
    PolicyStatus? PolicyStatus);
