namespace ColdChain.Api.Domain.Entities;

public class CargoCategory
{
    public int Id { get; set; }

    /// <summary>Code stable envoyé au service ML (ex. PHARMA_VACCINE).</summary>
    public string Code { get; set; } = string.Empty;

    public string Label { get; set; } = string.Empty;
    public decimal MinTempC { get; set; }
    public decimal MaxTempC { get; set; }

    /// <summary>Facteur de sensibilité (1 = référence, plus élevé = plus fragile).</summary>
    public decimal SensitivityFactor { get; set; } = 1m;

    public bool IsActive { get; set; } = true;
}
