using System.ComponentModel.DataAnnotations;

namespace ColdChain.Api.Dtos;

/// <summary>
/// [Range] pour decimal, bornes lues en culture invariante : sans cela "0.1" échoue à l'analyse
/// sur une machine en culture fr-FR (séparateur décimal « , »).
/// </summary>
public sealed class DecimalRangeAttribute : RangeAttribute
{
    public DecimalRangeAttribute(string minimum, string maximum) : base(typeof(decimal), minimum, maximum)
    {
        ParseLimitsInInvariantCulture = true;
        ConvertValueInInvariantCulture = true;
    }
}
