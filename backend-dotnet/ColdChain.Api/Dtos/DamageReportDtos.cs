using System.ComponentModel.DataAnnotations;
using ColdChain.Api.Domain;

namespace ColdChain.Api.Dtos;

public record CreateDamageReportRequest(
    [Range(1, int.MaxValue)] int TripId,
    bool HasDamage,
    DamageSeverity Severity,
    [DecimalRange("0", "100000000")] decimal EstimatedLossMad,
    [Required, MaxLength(2000)] string Description);

public record CloseDamageReportRequest([Required, MaxLength(2000)] string ReviewNotes);

public record DamageReportDto(
    int Id, int TripId, string TripRoute, int ReporterId, string ReporterName,
    bool HasDamage, DamageSeverity Severity, decimal EstimatedLossMad, string Description,
    DateTime ReportedAtUtc, DamageReportStatus Status,
    int? ReviewedById, string? ReviewedByName, string? ReviewNotes, DateTime? ClosedAtUtc);
