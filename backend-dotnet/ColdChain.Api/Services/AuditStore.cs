using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;
using MongoDB.Driver;

namespace ColdChain.Api.Services;

/// <summary>Instantané d’une évaluation ML (collection ml_risk_assessments).</summary>
public sealed class RiskAssessmentRecord
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }
    public int TripId { get; set; }
    public int QuoteId { get; set; }
    public int RequestedById { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public string ModelVersion { get; set; } = string.Empty;
    public decimal SpoilageProbability { get; set; }
    public string RiskLevel { get; set; } = string.Empty;
    public string[] TopFactors { get; set; } = [];
    public RiskInputs ModelInputs { get; set; } = null!;
    public WeatherSnapshot Weather { get; set; } = null!;
    public decimal BaseRate { get; set; }
    public decimal RiskMultiplier { get; set; }
    public decimal BasePremiumMad { get; set; }
    public decimal DynamicPremiumMad { get; set; }
}

/// <summary>Une étape d’un dossier d’avarie, avec l’état complet du dossier (collection incident_audit_logs).</summary>
public sealed class IncidentAuditEntry
{
    [BsonId, BsonRepresentation(BsonType.ObjectId)]
    public string? Id { get; set; }
    public int DamageReportId { get; set; }
    public int TripId { get; set; }
    public string Action { get; set; } = string.Empty;
    public int ActorId { get; set; }
    public string ActorRole { get; set; } = string.Empty;
    public DateTime AtUtc { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool HasDamage { get; set; }
    public string Severity { get; set; } = string.Empty;
    public decimal EstimatedLossMad { get; set; }
    public string Description { get; set; } = string.Empty;
    public string? ReviewNotes { get; set; }
}

public sealed class AuditUnavailableException() : Exception("L’audit MongoDB est indisponible.");

/// <summary>
/// Journal d’audit MongoDB. SQL Server reste la source de vérité : un échec d’écriture d’audit est
/// journalisé mais n’annule pas l’opération métier. La lecture échoue en 503 si MongoDB est absent.
/// </summary>
public sealed class AuditStore(IMongoDatabase? database, ILogger<AuditStore> logger)
{
    public const string RiskAssessments = "ml_risk_assessments";
    public const string IncidentLogs = "incident_audit_logs";

    public bool Enabled => database is not null;

    private IMongoCollection<RiskAssessmentRecord> Assessments =>
        database!.GetCollection<RiskAssessmentRecord>(RiskAssessments);

    private IMongoCollection<IncidentAuditEntry> Incidents =>
        database!.GetCollection<IncidentAuditEntry>(IncidentLogs);

    public Task RecordAssessmentAsync(RiskAssessmentRecord record) =>
        WriteAsync(() => Assessments.InsertOneAsync(record), "évaluation du trajet {Id}", record.TripId);

    public Task RecordIncidentAsync(DamageReport report, string action, int actorId, string actorRole) =>
        WriteAsync(() => Incidents.InsertOneAsync(new IncidentAuditEntry
        {
            DamageReportId = report.Id,
            TripId = report.TripId,
            Action = action,
            ActorId = actorId,
            ActorRole = actorRole,
            AtUtc = DateTime.UtcNow,
            Status = report.Status.ToString(),
            HasDamage = report.HasDamage,
            Severity = report.Severity.ToString(),
            EstimatedLossMad = report.EstimatedLossMad,
            Description = report.Description,
            ReviewNotes = report.ReviewNotes
        }), "déclaration {Id}", report.Id);

    public Task<List<RiskAssessmentRecord>> ListAssessmentsAsync(int? tripId, CancellationToken cancellationToken) =>
        ReadAsync(() => Assessments
            .Find(tripId is null ? FilterDefinition<RiskAssessmentRecord>.Empty
                : Builders<RiskAssessmentRecord>.Filter.Eq(r => r.TripId, tripId.Value))
            .SortByDescending(r => r.CreatedAtUtc)
            .Limit(200)
            .ToListAsync(cancellationToken));

    public Task<List<IncidentAuditEntry>> ListIncidentsAsync(int? damageReportId, int? tripId, CancellationToken cancellationToken)
    {
        var filter = Builders<IncidentAuditEntry>.Filter;
        var query = filter.Empty;
        if (damageReportId is not null) query &= filter.Eq(e => e.DamageReportId, damageReportId.Value);
        if (tripId is not null) query &= filter.Eq(e => e.TripId, tripId.Value);
        return ReadAsync(() => Incidents.Find(query).SortBy(e => e.AtUtc).Limit(500).ToListAsync(cancellationToken));
    }

    /// <summary>Index de lecture par trajet et par dossier. Sans effet si MongoDB est absent.</summary>
    public async Task EnsureIndexesAsync()
    {
        if (!Enabled) return;
        try
        {
            await Assessments.Indexes.CreateOneAsync(new CreateIndexModel<RiskAssessmentRecord>(
                Builders<RiskAssessmentRecord>.IndexKeys.Ascending(r => r.TripId).Descending(r => r.CreatedAtUtc)));
            await Incidents.Indexes.CreateOneAsync(new CreateIndexModel<IncidentAuditEntry>(
                Builders<IncidentAuditEntry>.IndexKeys.Ascending(e => e.DamageReportId).Ascending(e => e.AtUtc)));
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            logger.LogWarning(ex, "MongoDB injoignable au démarrage : l’audit sera tenté à chaque opération.");
        }
    }

    private async Task WriteAsync(Func<Task> write, string what, int id)
    {
        if (!Enabled) return;
        try
        {
            await write();
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            logger.LogWarning(ex, "Audit MongoDB non enregistré : " + what, id);
        }
    }

    private async Task<T> ReadAsync<T>(Func<Task<T>> read)
    {
        if (!Enabled) throw new AuditUnavailableException();
        try
        {
            return await read();
        }
        catch (Exception ex) when (ex is MongoException or TimeoutException)
        {
            logger.LogWarning(ex, "Lecture de l’audit MongoDB impossible");
            throw new AuditUnavailableException();
        }
    }
}
