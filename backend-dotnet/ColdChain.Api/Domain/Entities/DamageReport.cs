namespace ColdChain.Api.Domain.Entities;

public class DamageReport
{
    public int Id { get; set; }

    public int TripId { get; set; }
    public Trip Trip { get; set; } = null!;

    public int ReporterId { get; set; }
    public User Reporter { get; set; } = null!;

    public bool HasDamage { get; set; }
    public DamageSeverity Severity { get; set; }
    public decimal EstimatedLossMad { get; set; }
    public string Description { get; set; } = string.Empty;
    public DateTime ReportedAtUtc { get; set; } = DateTime.UtcNow;

    // Instruction du dossier par le souscripteur / gestionnaire sinistres RMA.
    public DamageReportStatus Status { get; set; } = DamageReportStatus.Submitted;
    public int? ReviewedById { get; set; }
    public User? ReviewedBy { get; set; }
    public string? ReviewNotes { get; set; }
    public DateTime? ClosedAtUtc { get; set; }
}
