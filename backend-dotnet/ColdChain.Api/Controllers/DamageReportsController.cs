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
[Route("api/damage-reports")]
public class DamageReportsController(AppDbContext db, AuditStore audit) : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<DamageReportDto>> List([FromQuery] DamageReportStatus? status, [FromQuery] int? tripId)
    {
        var q = Visible();
        if (status is not null) q = q.Where(r => r.Status == status);
        if (tripId is not null) q = q.Where(r => r.TripId == tripId);
        return await Project(q.OrderByDescending(r => r.ReportedAtUtc)).ToListAsync();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<DamageReportDto>> Get(int id)
    {
        var dto = await Project(Visible().Where(r => r.Id == id)).SingleOrDefaultAsync();
        return dto is null ? NotFound() : dto;
    }

    /// <summary>Le chauffeur déclare une avarie / un incident sur un de ses trajets, en cours ou livré.</summary>
    [Authorize(Roles = Roles.Driver)]
    [HttpPost]
    public async Task<ActionResult<DamageReportDto>> Create(CreateDamageReportRequest request)
    {
        var me = User.GetUserId();
        var trip = await db.Trips.AsNoTracking().SingleOrDefaultAsync(t => t.Id == request.TripId && t.DriverId == me);
        if (trip is null)
        {
            ModelState.AddModelError(nameof(request.TripId), "Trajet introuvable parmi vos trajets.");
            return ValidationProblem(ModelState);
        }
        if (trip.Status is not (TripStatus.InTransit or TripStatus.Delivered))
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Une déclaration n'est possible que sur un trajet en cours ou livré.");

        if (request.HasDamage && request.Severity == DamageSeverity.None)
            ModelState.AddModelError(nameof(request.Severity), "Indiquez la gravité de l'avarie.");
        if (!request.HasDamage && (request.Severity != DamageSeverity.None || request.EstimatedLossMad != 0))
            ModelState.AddModelError(nameof(request.HasDamage), "Sans avarie, la gravité doit être None et la perte 0.");
        if (!ModelState.IsValid) return ValidationProblem(ModelState);

        var report = new DamageReport
        {
            TripId = trip.Id,
            ReporterId = me,
            HasDamage = request.HasDamage,
            Severity = request.Severity,
            EstimatedLossMad = request.EstimatedLossMad,
            Description = request.Description.Trim(),
            ReportedAtUtc = DateTime.UtcNow
        };
        db.DamageReports.Add(report);
        await db.SaveChangesAsync();
        await audit.RecordIncidentAsync(report, "Submitted", me, Roles.Driver);

        var dto = await Project(db.DamageReports.AsNoTracking().Where(r => r.Id == report.Id)).SingleAsync();
        return CreatedAtAction(nameof(Get), new { id = report.Id }, dto);
    }

    /// <summary>Le agent d’assurance prend le dossier en instruction.</summary>
    [Authorize(Roles = Roles.InsuranceAgent)]
    [HttpPost("{id:int}/review")]
    public async Task<ActionResult<DamageReportDto>> Review(int id)
    {
        var report = await db.DamageReports.FindAsync(id);
        if (report is null) return NotFound();
        if (report.Status != DamageReportStatus.Submitted)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: $"Dossier déjà au statut {report.Status}.");

        report.Status = DamageReportStatus.UnderReview;
        report.ReviewedById = User.GetUserId();
        await db.SaveChangesAsync();
        await audit.RecordIncidentAsync(report, "UnderReview", report.ReviewedById.Value, Roles.InsuranceAgent);
        return await Project(db.DamageReports.AsNoTracking().Where(r => r.Id == id)).SingleAsync();
    }

    /// <summary>Clôture du dossier par le agent d’assurance, avec ses conclusions.</summary>
    [Authorize(Roles = Roles.InsuranceAgent)]
    [HttpPost("{id:int}/close")]
    public async Task<ActionResult<DamageReportDto>> Close(int id, CloseDamageReportRequest request)
    {
        var report = await db.DamageReports.FindAsync(id);
        if (report is null) return NotFound();
        if (report.Status == DamageReportStatus.Closed)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Dossier déjà clôturé.");

        report.Status = DamageReportStatus.Closed;
        report.ReviewedById = User.GetUserId();
        report.ReviewNotes = request.ReviewNotes.Trim();
        report.ClosedAtUtc = DateTime.UtcNow;
        await db.SaveChangesAsync();
        await audit.RecordIncidentAsync(report, "Closed", report.ReviewedById.Value, Roles.InsuranceAgent);
        return await Project(db.DamageReports.AsNoTracking().Where(r => r.Id == id)).SingleAsync();
    }

    private IQueryable<DamageReport> Visible()
    {
        var q = db.DamageReports.AsNoTracking();
        if (User.IsInRole(Roles.Driver))
        {
            var me = User.GetUserId();
            q = q.Where(r => r.ReporterId == me);
        }
        return q;
    }

    private static IQueryable<DamageReportDto> Project(IQueryable<DamageReport> q) => q.Select(r => new DamageReportDto(
        r.Id,
        r.TripId,
        r.Trip.Origin + " → " + r.Trip.Destination,
        r.ReporterId,
        r.Reporter.FullName,
        r.HasDamage,
        r.Severity,
        r.EstimatedLossMad,
        r.Description,
        r.ReportedAtUtc,
        r.Status,
        r.ReviewedById,
        r.ReviewedBy != null ? r.ReviewedBy.FullName : null,
        r.ReviewNotes,
        r.ClosedAtUtc));
}
