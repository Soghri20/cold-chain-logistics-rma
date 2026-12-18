using ColdChain.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace ColdChain.Api.Services;

internal static class TripWriteLock
{
    public static async Task<IDbContextTransaction> AcquireAsync(
        AppDbContext db, int tripId, CancellationToken cancellationToken)
    {
        var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var resource = $"ColdChain:Trip:{tripId}";
            await db.Database.ExecuteSqlInterpolatedAsync($"""
                DECLARE @result int;
                EXEC @result = sys.sp_getapplock
                    @Resource = {resource}, @LockMode = N'Exclusive', @LockOwner = N'Transaction',
                    @LockTimeout = 5000;
                IF @result < 0 THROW 51001, 'Verrou du trajet indisponible.', 1;
                """, cancellationToken);
            return transaction;
        }
        catch
        {
            await transaction.DisposeAsync();
            throw;
        }
    }
}
