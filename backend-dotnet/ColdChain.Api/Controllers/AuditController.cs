using ColdChain.Api.Auth;
using ColdChain.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ColdChain.Api.Controllers;

/// <summary>Historique MongoDB : évaluations ML et étapes des dossiers d’avarie.</summary>
[ApiController]
[Route("api/audit")]
[Authorize(Roles = Roles.ManagerOrInsuranceAgent)]
public class AuditController(AuditStore audit) : ControllerBase
{
    [HttpGet("risk-assessments")]
    public Task<ActionResult<List<RiskAssessmentRecord>>> RiskAssessments(
        [FromQuery] int? tripId, CancellationToken cancellationToken) =>
        Read(() => audit.ListAssessmentsAsync(tripId, cancellationToken));

    [HttpGet("incidents")]
    public Task<ActionResult<List<IncidentAuditEntry>>> Incidents(
        [FromQuery] int? damageReportId, [FromQuery] int? tripId, CancellationToken cancellationToken) =>
        Read(() => audit.ListIncidentsAsync(damageReportId, tripId, cancellationToken));

    private async Task<ActionResult<T>> Read<T>(Func<Task<T>> read)
    {
        try
        {
            return await read();
        }
        catch (AuditUnavailableException ex)
        {
            return Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: ex.Message);
        }
    }
}
