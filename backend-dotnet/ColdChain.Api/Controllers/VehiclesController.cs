using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Controllers;

[ApiController]
[Route("api/vehicles")]
[Authorize(Roles = Roles.ManagerOrInsuranceAgent)]
public class VehiclesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<VehicleDto>> List([FromQuery] bool includeInactive = false)
    {
        var q = db.Vehicles.AsNoTracking();
        if (!includeInactive) q = q.Where(v => v.IsActive);
        return await q.OrderBy(v => v.PlateNumber)
            .Select(v => new VehicleDto(v.Id, v.PlateNumber, v.Model, v.Year, v.RefrigerationUnit,
                v.LastServiceDate, v.PastIncidentRate, v.IsActive))
            .ToListAsync();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<VehicleDto>> Get(int id)
    {
        var v = await db.Vehicles.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id);
        return v is null ? NotFound() : VehicleDto.From(v);
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost]
    public async Task<ActionResult<VehicleDto>> Create(VehicleRequest request)
    {
        var plate = NormalizePlate(request.PlateNumber);
        if (await db.Vehicles.AnyAsync(v => v.PlateNumber == plate))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Immatriculation déjà enregistrée.");

        var vehicle = new Vehicle();
        Apply(vehicle, request, plate);
        db.Vehicles.Add(vehicle);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = vehicle.Id }, VehicleDto.From(vehicle));
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<VehicleDto>> Update(int id, VehicleRequest request)
    {
        var vehicle = await db.Vehicles.FindAsync(id);
        if (vehicle is null) return NotFound();

        var plate = NormalizePlate(request.PlateNumber);
        if (await db.Vehicles.AnyAsync(v => v.PlateNumber == plate && v.Id != id))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Immatriculation déjà enregistrée.");

        Apply(vehicle, request, plate);
        await db.SaveChangesAsync();
        return VehicleDto.From(vehicle);
    }

    /// <summary>Désactivation (pas de suppression) : refusée si le véhicule a un trajet planifié ou en cours.</summary>
    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/deactivate")]
    public async Task<ActionResult<VehicleDto>> Deactivate(int id)
    {
        var vehicle = await db.Vehicles.FindAsync(id);
        if (vehicle is null) return NotFound();

        if (await db.Trips.AnyAsync(t => t.VehicleId == id && (t.Status == TripStatus.Planned || t.Status == TripStatus.InTransit)))
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Ce véhicule a des trajets planifiés ou en cours.");

        vehicle.IsActive = false;
        await db.SaveChangesAsync();
        return VehicleDto.From(vehicle);
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/activate")]
    public async Task<ActionResult<VehicleDto>> Activate(int id)
    {
        var vehicle = await db.Vehicles.FindAsync(id);
        if (vehicle is null) return NotFound();
        vehicle.IsActive = true;
        await db.SaveChangesAsync();
        return VehicleDto.From(vehicle);
    }

    private static string NormalizePlate(string plate) => plate.Trim().ToUpperInvariant();

    private static void Apply(Vehicle v, VehicleRequest r, string plate)
    {
        v.PlateNumber = plate;
        v.Model = r.Model.Trim();
        v.Year = r.Year;
        v.RefrigerationUnit = r.RefrigerationUnit.Trim();
        v.LastServiceDate = r.LastServiceDate;
        v.PastIncidentRate = r.PastIncidentRate;
    }
}
