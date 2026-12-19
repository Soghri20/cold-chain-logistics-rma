using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using ColdChain.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Controllers;

[ApiController]
[Route("api/trips")]
public class TripsController(AppDbContext db, TripEvaluation evaluation) : ControllerBase
{
    /// <summary>Le gestionnaire et l’agent d’assurance voient tous les trajets ; un chauffeur ne voit que les siens.</summary>
    [HttpGet]
    public async Task<IEnumerable<TripDto>> List([FromQuery] TripStatus? status, [FromQuery] int? driverId)
    {
        var q = VisibleTrips();
        if (status is not null) q = q.Where(t => t.Status == status);
        if (driverId is not null) q = q.Where(t => t.DriverId == driverId);
        return await Project(q.OrderByDescending(t => t.PlannedDepartureUtc)).ToListAsync();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<TripDto>> Get(int id)
    {
        var dto = await Project(VisibleTrips().Where(t => t.Id == id)).SingleOrDefaultAsync();
        return dto is null ? NotFound() : dto;
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost]
    public async Task<ActionResult<TripDto>> Create(TripRequest request)
    {
        if (request.PlannedDepartureUtc <= DateTime.UtcNow)
            ModelState.AddModelError(nameof(request.PlannedDepartureUtc), "Le départ prévu doit être dans le futur.");
        await ValidateReferences(request);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var trip = new Trip { CreatedById = User.GetUserId() };
        Apply(trip, request);
        db.Trips.Add(trip);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = trip.Id }, await LoadDto(trip.Id));
    }

    /// <summary>
    /// Modifiable seulement tant que le trajet est planifié et non assuré. Les cotations en attente
    /// sont expirées : elles ont été calculées sur les anciennes données.
    /// </summary>
    [Authorize(Roles = Roles.FleetManager)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<TripDto>> Update(int id, TripRequest request)
    {
        await using var tx = await TripWriteLock.AcquireAsync(db, id, HttpContext.RequestAborted);
        var trip = await db.Trips.Include(t => t.Policy).SingleOrDefaultAsync(t => t.Id == id);
        if (trip is null) return NotFound();
        if (trip.Status != TripStatus.Planned)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Seul un trajet planifié peut être modifié.");
        if (trip.Policy is not null)
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Ce trajet est déjà assuré : la police a été émise sur ces données.");

        await ValidateReferences(request);
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        Apply(trip, request);
        await db.InsuranceQuotes
            .Where(q => q.TripId == id && q.Status == QuoteStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(q => q.Status, QuoteStatus.Expired));
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        await evaluation.ForgetAsync(id);
        return await LoadDto(id);
    }

    /// <summary>Dernière évaluation du trajet, servie par Redis si possible (en-tête X-Cache : HIT ou MISS).</summary>
    [Authorize(Roles = Roles.ManagerOrInsuranceAgent)]
    [HttpGet("{id:int}/risk")]
    public async Task<ActionResult<TripEvaluationDto>> LatestRisk(int id, CancellationToken cancellationToken)
    {
        var (result, fromCache) = await evaluation.GetLatestAsync(id, cancellationToken);
        Response.Headers["X-Cache"] = fromCache ? "HIT" : "MISS";
        return result is null ? NotFound() : result;
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/evaluate")]
    public async Task<ActionResult<TripEvaluationDto>> Evaluate(int id, CancellationToken cancellationToken)
    {
        try
        {
            return await evaluation.EvaluateAsync(id, User.GetUserId(), cancellationToken);
        }
        catch (EvaluationException ex)
        {
            return Problem(statusCode: ex.Status, title: ex.Message);
        }
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult<TripDto>> Cancel(int id)
    {
        var result = await Transition(id, ownOnly: false, t =>
        {
            t.Cancel();
            if (t.Policy is not null) t.Policy.Status = PolicyStatus.Cancelled;
        });
        await evaluation.ForgetAsync(id);
        return result;
    }

    /// <summary>Le chauffeur déclare le départ.</summary>
    [Authorize(Roles = Roles.Driver)]
    [HttpPost("{id:int}/start")]
    public Task<ActionResult<TripDto>> Start(int id) =>
        Transition(id, ownOnly: true, t => t.Start(DateTime.UtcNow));

    /// <summary>Le chauffeur confirme la livraison.</summary>
    [Authorize(Roles = Roles.Driver)]
    [HttpPost("{id:int}/deliver")]
    public Task<ActionResult<TripDto>> Deliver(int id) =>
        Transition(id, ownOnly: true, t => t.Deliver(DateTime.UtcNow));

    // --- helpers -------------------------------------------------------------------------------

    private IQueryable<Trip> VisibleTrips()
    {
        var q = db.Trips.AsNoTracking();
        if (User.IsInRole(Roles.Driver))
        {
            var me = User.GetUserId();
            q = q.Where(t => t.DriverId == me);
        }
        return q;
    }

    private async Task<ActionResult<TripDto>> Transition(int id, bool ownOnly, Action<Trip> change)
    {
        await using var tx = await TripWriteLock.AcquireAsync(db, id, HttpContext.RequestAborted);
        var trip = await db.Trips.Include(t => t.Policy).SingleOrDefaultAsync(t => t.Id == id);
        // 404 (et non 403) pour un trajet d'un autre chauffeur : on ne confirme pas son existence.
        if (trip is null || (ownOnly && trip.DriverId != User.GetUserId())) return NotFound();

        try
        {
            change(trip);
        }
        catch (InvalidOperationException ex)
        {
            return Problem(statusCode: StatusCodes.Status409Conflict, title: ex.Message);
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return await LoadDto(id);
    }

    private async Task ValidateReferences(TripRequest r)
    {
        if (!await db.Vehicles.AnyAsync(v => v.Id == r.VehicleId && v.IsActive))
            ModelState.AddModelError(nameof(r.VehicleId), "Véhicule introuvable ou désactivé.");
        if (!await db.Users.AnyAsync(u => u.Id == r.DriverId && u.IsActive && u.Role == UserRole.Driver))
            ModelState.AddModelError(nameof(r.DriverId), "Chauffeur introuvable, désactivé ou n'ayant pas le rôle Driver.");
        if (!await db.CargoCategories.AnyAsync(c => c.Id == r.CargoCategoryId && c.IsActive))
            ModelState.AddModelError(nameof(r.CargoCategoryId), "Catégorie de marchandise introuvable ou désactivée.");
        if (string.Equals(r.Origin.Trim(), r.Destination.Trim(), StringComparison.OrdinalIgnoreCase))
            ModelState.AddModelError(nameof(r.Destination), "L'origine et la destination doivent différer.");
    }

    private static void Apply(Trip t, TripRequest r)
    {
        t.VehicleId = r.VehicleId;
        t.DriverId = r.DriverId;
        t.CargoCategoryId = r.CargoCategoryId;
        t.Origin = r.Origin.Trim();
        t.Destination = r.Destination.Trim();
        t.PlannedDepartureUtc = DateTime.SpecifyKind(r.PlannedDepartureUtc.ToUniversalTime(), DateTimeKind.Utc);
        t.DistanceKm = r.DistanceKm;
        t.EstimatedDurationHours = r.EstimatedDurationHours;
        t.CargoValueMad = r.CargoValueMad;
        t.ShelfLifeRemainingHours = r.ShelfLifeRemainingHours;
    }

    private Task<TripDto> LoadDto(int id) =>
        Project(db.Trips.AsNoTracking().Where(t => t.Id == id)).SingleAsync();

    /// <summary>Projection SQL unique (pas de N+1) : véhicule, chauffeur, catégorie, dernière cotation, police.</summary>
    private static IQueryable<TripDto> Project(IQueryable<Trip> q) => q.Select(t => new TripDto(
        t.Id,
        t.Status,
        t.Origin,
        t.Destination,
        t.PlannedDepartureUtc,
        t.DistanceKm,
        t.EstimatedDurationHours,
        t.CargoValueMad,
        t.ShelfLifeRemainingHours,
        t.ActualDepartureUtc,
        t.ArrivedAtUtc,
        t.VehicleId,
        t.Vehicle.PlateNumber,
        t.DriverId,
        t.Driver.FullName,
        t.CargoCategoryId,
        t.CargoCategory.Code,
        t.CargoCategory.Label,
        t.Quotes.OrderByDescending(x => x.CreatedAtUtc).Select(x => (RiskLevel?)x.RiskLevel).FirstOrDefault(),
        t.Quotes.OrderByDescending(x => x.CreatedAtUtc).Select(x => (decimal?)x.SpoilageProbability).FirstOrDefault(),
        t.Policy != null ? t.Policy.PolicyNumber : null,
        t.Policy != null ? (PolicyStatus?)t.Policy.Status : null));
}
