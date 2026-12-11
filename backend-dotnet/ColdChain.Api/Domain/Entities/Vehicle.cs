namespace ColdChain.Api.Domain.Entities;

public class Vehicle
{
    public int Id { get; set; }
    public string PlateNumber { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public int Year { get; set; }

    /// <summary>Groupe froid (marque / modèle de l'unité frigorifique).</summary>
    public string RefrigerationUnit { get; set; } = string.Empty;

    public DateOnly? LastServiceDate { get; set; }

    /// <summary>Taux historique d'incidents, entre 0 et 1.</summary>
    public decimal PastIncidentRate { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
