using ColdChain.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<CargoCategory> CargoCategories => Set<CargoCategory>();
    public DbSet<Trip> Trips => Set<Trip>();
    public DbSet<InsuranceQuote> InsuranceQuotes => Set<InsuranceQuote>();
    public DbSet<InsurancePolicy> InsurancePolicies => Set<InsurancePolicy>();
    public DbSet<DamageReport> DamageReports => Set<DamageReport>();

    protected override void ConfigureConventions(ModelConfigurationBuilder builder)
    {
        // Enums stockés en texte (lisibles en SQL, robustes à un réordonnancement).
        builder.Properties<Enum>().HaveConversion<string>().HaveMaxLength(32);
        // Montants MAD par défaut ; les colonnes non monétaires surchargent plus bas.
        builder.Properties<decimal>().HavePrecision(18, 2);
        // Toutes les dates sont en UTC (suffixe *Utc) : relues comme telles.
        builder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(x => x.Email).HasMaxLength(256);
            e.Property(x => x.FullName).HasMaxLength(150);
            e.Property(x => x.PasswordHash).HasMaxLength(100);
            e.HasIndex(x => x.Email).IsUnique();
        });

        b.Entity<Vehicle>(e =>
        {
            e.Property(x => x.PlateNumber).HasMaxLength(20);
            e.Property(x => x.Model).HasMaxLength(100);
            e.Property(x => x.RefrigerationUnit).HasMaxLength(100);
            e.Property(x => x.PastIncidentRate).HasPrecision(5, 4);
            e.HasIndex(x => x.PlateNumber).IsUnique();
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Vehicles_PastIncidentRate", "[PastIncidentRate] >= 0 AND [PastIncidentRate] <= 1");
                t.HasCheckConstraint("CK_Vehicles_Year", "[Year] BETWEEN 1980 AND 2100");
            });
        });

        b.Entity<CargoCategory>(e =>
        {
            e.Property(x => x.Code).HasMaxLength(40);
            e.Property(x => x.Label).HasMaxLength(100);
            e.Property(x => x.MinTempC).HasPrecision(5, 2);
            e.Property(x => x.MaxTempC).HasPrecision(5, 2);
            e.Property(x => x.SensitivityFactor).HasPrecision(4, 2);
            e.HasIndex(x => x.Code).IsUnique();
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_CargoCategories_TempRange", "[MinTempC] < [MaxTempC]");
                t.HasCheckConstraint("CK_CargoCategories_Sensitivity", "[SensitivityFactor] > 0");
            });
            e.HasData(
                new CargoCategory { Id = 1, Code = "FRESH_PRODUCE", Label = "Produits frais", MinTempC = 0m, MaxTempC = 4m, SensitivityFactor = 1.00m },
                new CargoCategory { Id = 2, Code = "FROZEN", Label = "Surgelés", MinTempC = -25m, MaxTempC = -18m, SensitivityFactor = 1.30m },
                new CargoCategory { Id = 3, Code = "ICE_CREAM", Label = "Glaces", MinTempC = -25m, MaxTempC = -20m, SensitivityFactor = 1.50m },
                new CargoCategory { Id = 4, Code = "PHARMA_VACCINE", Label = "Vaccins / pharma", MinTempC = 2m, MaxTempC = 8m, SensitivityFactor = 2.00m });
        });

        b.Entity<Trip>(e =>
        {
            e.Property(x => x.Origin).HasMaxLength(120);
            e.Property(x => x.Destination).HasMaxLength(120);
            e.Property(x => x.DistanceKm).HasPrecision(8, 2);
            e.Property(x => x.EstimatedDurationHours).HasPrecision(6, 2);
            e.Property(x => x.ShelfLifeRemainingHours).HasPrecision(8, 2);
            e.HasOne(x => x.Driver).WithMany().HasForeignKey(x => x.DriverId);
            e.HasOne(x => x.CreatedBy).WithMany().HasForeignKey(x => x.CreatedById);
            e.HasIndex(x => new { x.DriverId, x.Status });
            e.HasIndex(x => x.Status);
            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Trips_Distance", "[DistanceKm] > 0");
                t.HasCheckConstraint("CK_Trips_Duration", "[EstimatedDurationHours] > 0");
                t.HasCheckConstraint("CK_Trips_CargoValue", "[CargoValueMad] >= 0");
                t.HasCheckConstraint("CK_Trips_ShelfLife", "[ShelfLifeRemainingHours] >= 0");
            });
        });

        b.Entity<InsuranceQuote>(e =>
        {
            e.Property(x => x.SpoilageProbability).HasPrecision(5, 4);
            e.Property(x => x.ForecastMaxTempC).HasPrecision(5, 2);
            e.Property(x => x.ForecastAvgTempC).HasPrecision(5, 2);
            e.HasIndex(x => new { x.TripId, x.CreatedAtUtc });
            e.ToTable(t => t.HasCheckConstraint("CK_InsuranceQuotes_Probability",
                "[SpoilageProbability] >= 0 AND [SpoilageProbability] <= 1"));
        });

        b.Entity<InsurancePolicy>(e =>
        {
            e.Property(x => x.PolicyNumber).HasMaxLength(40);
            e.Property(x => x.IntegrityHash).HasMaxLength(64).IsFixedLength();
            e.HasIndex(x => x.PolicyNumber).IsUnique();
            e.HasIndex(x => x.QuoteId).IsUnique();
            e.HasIndex(x => x.TripId).IsUnique();
            e.HasOne(x => x.Trip).WithOne(t => t.Policy).HasForeignKey<InsurancePolicy>(x => x.TripId);
        });

        b.Entity<DamageReport>(e =>
        {
            e.Property(x => x.Description).HasMaxLength(2000);
            e.Property(x => x.ReviewNotes).HasMaxLength(2000);
            e.HasOne(x => x.Reporter).WithMany().HasForeignKey(x => x.ReporterId);
            e.HasOne(x => x.ReviewedBy).WithMany().HasForeignKey(x => x.ReviewedById);
            e.HasIndex(x => x.Status);
            e.ToTable(t => t.HasCheckConstraint("CK_DamageReports_Loss", "[EstimatedLossMad] >= 0"));
        });

        // Rien n'est supprimé physiquement (désactivation / annulation à la place) :
        // aucune cascade, pour qu'une suppression accidentelle échoue au lieu d'effacer l'historique.
        foreach (var fk in b.Model.GetEntityTypes().SelectMany(t => t.GetForeignKeys()))
            fk.DeleteBehavior = DeleteBehavior.Restrict;
    }
}
