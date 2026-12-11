namespace ColdChain.Api.Domain.Entities;

public class Trip
{
    public int Id { get; set; }

    public int VehicleId { get; set; }
    public Vehicle Vehicle { get; set; } = null!;

    public int DriverId { get; set; }
    public User Driver { get; set; } = null!;

    public int CargoCategoryId { get; set; }
    public CargoCategory CargoCategory { get; set; } = null!;

    public string Origin { get; set; } = string.Empty;
    public string Destination { get; set; } = string.Empty;
    public DateTime PlannedDepartureUtc { get; set; }
    public decimal DistanceKm { get; set; }
    public decimal EstimatedDurationHours { get; set; }
    public decimal CargoValueMad { get; set; }

    /// <summary>Durée de conservation restante de la cargaison (entrée du modèle ML).</summary>
    public decimal ShelfLifeRemainingHours { get; set; }

    public TripStatus Status { get; private set; } = TripStatus.Planned;
    public DateTime? ActualDepartureUtc { get; private set; }
    public DateTime? ArrivedAtUtc { get; private set; }

    public int CreatedById { get; set; }
    public User CreatedBy { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public ICollection<InsuranceQuote> Quotes { get; set; } = new List<InsuranceQuote>();
    public InsurancePolicy? Policy { get; set; }
    public ICollection<DamageReport> DamageReports { get; set; } = new List<DamageReport>();

    // Transitions d'état gardées : toute modification du statut passe par ces méthodes.

    public void Start(DateTime nowUtc)
    {
        if (Status != TripStatus.Planned)
            throw new InvalidOperationException($"Impossible de démarrer un trajet au statut {Status}.");
        Status = TripStatus.InTransit;
        ActualDepartureUtc = nowUtc;
    }

    public void Deliver(DateTime nowUtc)
    {
        if (Status != TripStatus.InTransit)
            throw new InvalidOperationException($"Impossible de livrer un trajet au statut {Status}.");
        Status = TripStatus.Delivered;
        ArrivedAtUtc = nowUtc;
    }

    public void Cancel()
    {
        if (Status != TripStatus.Planned)
            throw new InvalidOperationException($"Seul un trajet planifié peut être annulé (statut actuel : {Status}).");
        Status = TripStatus.Cancelled;
    }
}
