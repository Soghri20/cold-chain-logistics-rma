namespace ColdChain.Api.Dtos;

public record WeatherSnapshot(string Source, decimal MaxTempC, decimal AvgTempC, bool HeatAlert);

public record RiskInputs(
    int TripId,
    string CargoCategoryCode,
    decimal CargoSensitivity,
    decimal TargetTempMin,
    decimal TargetTempMax,
    decimal ShelfLifeRemainingHours,
    decimal DistanceKm,
    decimal EstimatedDurationHours,
    decimal ForecastMaxTempC,
    decimal ForecastAvgTempC,
    bool HeatAlert,
    int VehicleAgeYears,
    decimal VehiclePastIncidentRate);

public record RiskPrediction(decimal? SpoilageProbability, string ModelVersion, string[] TopFactors);

public record EvaluationDetails(
    WeatherSnapshot Weather, RiskInputs ModelInputs, string ModelVersion, string[] TopFactors,
    decimal BaseRate, decimal RiskMultiplier);

public record TripEvaluationDto(InsuranceQuoteDto Quote, EvaluationDetails Evaluation);
