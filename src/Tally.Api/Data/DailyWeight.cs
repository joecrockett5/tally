namespace Tally.Api.Data;

public sealed class DailyWeight
{
    public Guid ProfileId { get; init; }
    public DateOnly Date { get; init; }
    public decimal WeightKg { get; set; }
}
