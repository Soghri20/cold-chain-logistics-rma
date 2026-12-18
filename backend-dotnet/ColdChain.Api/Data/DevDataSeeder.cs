using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Data;

/// <summary>
/// Comptes de démonstration, créés uniquement en environnement Development et seulement si la table
/// Users est vide. Le mot de passe vient de la configuration (Seed:DefaultPassword).
/// </summary>
public static class DevDataSeeder
{
    public static async Task SeedAsync(AppDbContext db, IConfiguration config, ILogger logger)
    {
        if (await db.Users.AnyAsync()) return;

        var password = config["Seed:DefaultPassword"];
        if (string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Seed:DefaultPassword absent : aucun compte de démonstration créé.");
            return;
        }

        var hash = BCrypt.Net.BCrypt.HashPassword(password);
        db.Users.AddRange(
            new User { Email = "manager@coldchain.local", FullName = "Gestionnaire Flotte", Role = UserRole.FleetManager, PasswordHash = hash },
            new User { Email = "driver@coldchain.local", FullName = "Chauffeur Démo", Role = UserRole.Driver, PasswordHash = hash },
            new User { Email = "agentassurance@coldchain.local", FullName = "Agent d’assurance", Role = UserRole.InsuranceAgent, PasswordHash = hash });

        db.Vehicles.AddRange(
            new Vehicle { PlateNumber = "12345-A-6", Model = "Renault Master Frigo", Year = 2021, RefrigerationUnit = "Carrier Xarios 350", LastServiceDate = new DateOnly(2026, 9, 15), PastIncidentRate = 0.03m },
            new Vehicle { PlateNumber = "67890-B-1", Model = "Mercedes Atego", Year = 2017, RefrigerationUnit = "Thermo King T-800", LastServiceDate = new DateOnly(2026, 3, 2), PastIncidentRate = 0.08m });

        await db.SaveChangesAsync();
        logger.LogInformation("Comptes et véhicules de démonstration créés.");
    }
}
