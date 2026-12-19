using System.Text.Json;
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

/// <summary>
/// Consultation des cotations et souscription des polices issues de l’évaluation du trajet.
/// </summary>
[ApiController]
[Route("api/insurance")]
[Authorize(Roles = Roles.ManagerOrInsuranceAgent)]
public class InsuranceController(AppDbContext db, TripEvaluation evaluation) : ControllerBase
{
    [HttpGet("quotes")]
    public async Task<IEnumerable<InsuranceQuoteDto>> ListQuotes([FromQuery] int? tripId, [FromQuery] QuoteStatus? status)
    {
        var q = db.InsuranceQuotes.AsNoTracking();
        if (tripId is not null) q = q.Where(x => x.TripId == tripId);
        if (status is not null) q = q.Where(x => x.Status == status);
        return await q.OrderByDescending(x => x.CreatedAtUtc)
            .Select(x => new InsuranceQuoteDto(x.Id, x.TripId, x.SpoilageProbability, x.RiskLevel,
                x.ForecastMaxTempC, x.ForecastAvgTempC, x.BasePremiumMad, x.DynamicPremiumMad, x.Status,
                x.CreatedAtUtc, x.ExpiresAtUtc))
            .ToListAsync();
    }

    [HttpGet("quotes/{id:int}/evaluation")]
    public async Task<ActionResult<EvaluationDetails>> GetEvaluation(int id, CancellationToken cancellationToken)
    {
        var json = await db.InsuranceQuotes.AsNoTracking()
            .Where(quote => quote.Id == id)
            .Select(quote => quote.EvaluationJson)
            .SingleOrDefaultAsync(cancellationToken);
        if (json is null) return NotFound();

        return JsonSerializer.Deserialize<EvaluationDetails>(json, JsonSerializerOptions.Web)!;
    }

    /// <summary>Souscription : transforme une cotation valide en police d’assurance, avec empreinte d'intégrité.</summary>
    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("quotes/{id:int}/subscribe")]
    public async Task<ActionResult<InsurancePolicyDto>> Subscribe(int id)
    {
        var tripId = await db.InsuranceQuotes.AsNoTracking()
            .Where(q => q.Id == id).Select(q => (int?)q.TripId).SingleOrDefaultAsync();
        if (tripId is null) return NotFound();

        await using var tx = await TripWriteLock.AcquireAsync(db, tripId.Value, HttpContext.RequestAborted);
        var quote = await db.InsuranceQuotes.Include(q => q.Trip).ThenInclude(t => t.Policy)
            .SingleOrDefaultAsync(q => q.Id == id);
        if (quote is null) return NotFound();

        var now = DateTime.UtcNow;
        if (quote.Status != QuoteStatus.Pending || quote.ExpiresAtUtc <= now)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Cotation expirée ou déjà utilisée : relancez l'évaluation.");
        if (quote.Trip.Status != TripStatus.Planned)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Seul un trajet planifié peut être assuré.");
        if (quote.Trip.Policy is not null)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Ce trajet a déjà une police.");

        var policy = new InsurancePolicy
        {
            QuoteId = quote.Id,
            TripId = quote.TripId,
            PolicyNumber = $"POL-{now:yyyyMMdd}-{quote.TripId:D6}",
            CoveredValueMad = quote.Trip.CargoValueMad,
            PremiumMad = quote.DynamicPremiumMad,
            Status = PolicyStatus.Active,
            IssuedAtUtc = now,
            IssuedById = User.GetUserId()
        };
        policy.IntegrityHash = PolicyIntegrity.Compute(policy, quote);

        quote.Status = QuoteStatus.Accepted;
        await db.InsuranceQuotes
            .Where(q => q.TripId == quote.TripId && q.Id != quote.Id && q.Status == QuoteStatus.Pending)
            .ExecuteUpdateAsync(s => s.SetProperty(q => q.Status, QuoteStatus.Expired));
        db.InsurancePolicies.Add(policy);
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            // Index uniques TripId / QuoteId : une souscription concurrente est passée avant celle-ci.
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Ce trajet a déjà une police.");
        }
        await tx.CommitAsync();
        // La cotation en cache est désormais « Accepted » côté SQL.
        await evaluation.ForgetAsync(quote.TripId);

        return CreatedAtAction(nameof(GetPolicy), new { id = policy.Id }, await LoadPolicy(policy.Id));
    }

    [HttpGet("policies")]
    public async Task<IEnumerable<InsurancePolicyDto>> ListPolicies([FromQuery] PolicyStatus? status)
    {
        var q = db.InsurancePolicies.AsNoTracking();
        if (status is not null) q = q.Where(p => p.Status == status);
        return await ProjectPolicy(q.OrderByDescending(p => p.IssuedAtUtc)).ToListAsync();
    }

    [HttpGet("policies/{id:int}")]
    public async Task<ActionResult<InsurancePolicyDto>> GetPolicy(int id)
    {
        var dto = await ProjectPolicy(db.InsurancePolicies.AsNoTracking().Where(p => p.Id == id)).SingleOrDefaultAsync();
        return dto is null ? NotFound() : dto;
    }

    /// <summary>Recalcule l'empreinte et la compare à celle stockée à l'émission.</summary>
    [HttpGet("policies/{id:int}/verify")]
    public async Task<ActionResult<PolicyVerificationDto>> VerifyPolicy(int id)
    {
        var policy = await db.InsurancePolicies.AsNoTracking().Include(p => p.Quote).SingleOrDefaultAsync(p => p.Id == id);
        if (policy is null) return NotFound();

        var computed = PolicyIntegrity.Compute(policy, policy.Quote);
        return new PolicyVerificationDto(policy.Id, policy.IntegrityHash, computed,
            string.Equals(policy.IntegrityHash, computed, StringComparison.Ordinal));
    }

    private Task<InsurancePolicyDto> LoadPolicy(int id) =>
        ProjectPolicy(db.InsurancePolicies.AsNoTracking().Where(p => p.Id == id)).SingleAsync();

    private static IQueryable<InsurancePolicyDto> ProjectPolicy(IQueryable<InsurancePolicy> q) => q.Select(p =>
        new InsurancePolicyDto(p.Id, p.PolicyNumber, p.TripId, p.QuoteId, p.CoveredValueMad, p.PremiumMad,
            p.Status, p.IntegrityHash, p.IssuedAtUtc, p.IssuedById, p.IssuedBy.FullName));
}
