using ColdChain.Api.Auth;
using ColdChain.Api.Data;
using ColdChain.Api.Domain;
using ColdChain.Api.Domain.Entities;
using ColdChain.Api.Dtos;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace ColdChain.Api.Controllers;

[ApiController]
[Route("api/cargo-categories")]
public class CargoCategoriesController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IEnumerable<CargoCategoryDto>> List([FromQuery] bool includeInactive = false)
    {
        var q = db.CargoCategories.AsNoTracking();
        if (!includeInactive) q = q.Where(c => c.IsActive);
        return await q.OrderBy(c => c.Label)
            .Select(c => new CargoCategoryDto(c.Id, c.Code, c.Label, c.MinTempC, c.MaxTempC, c.SensitivityFactor, c.IsActive))
            .ToListAsync();
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<CargoCategoryDto>> Get(int id)
    {
        var c = await db.CargoCategories.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id);
        return c is null ? NotFound() : CargoCategoryDto.From(c);
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost]
    public async Task<ActionResult<CargoCategoryDto>> Create(CreateCargoCategoryRequest request)
    {
        if (request.MinTempC >= request.MaxTempC)
        {
            ModelState.AddModelError(nameof(request.MinTempC), "La température min doit être inférieure à la max.");
            return ValidationProblem(ModelState);
        }
        if (await db.CargoCategories.AnyAsync(c => c.Code == request.Code))
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "Ce code de catégorie existe déjà.");

        var category = new CargoCategory
        {
            Code = request.Code,
            Label = request.Label.Trim(),
            MinTempC = request.MinTempC,
            MaxTempC = request.MaxTempC,
            SensitivityFactor = request.SensitivityFactor
        };
        db.CargoCategories.Add(category);
        await db.SaveChangesAsync();
        return CreatedAtAction(nameof(Get), new { id = category.Id }, CargoCategoryDto.From(category));
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPut("{id:int}")]
    public async Task<ActionResult<CargoCategoryDto>> Update(int id, UpdateCargoCategoryRequest request)
    {
        if (request.MinTempC >= request.MaxTempC)
        {
            ModelState.AddModelError(nameof(request.MinTempC), "La température min doit être inférieure à la max.");
            return ValidationProblem(ModelState);
        }
        var category = await db.CargoCategories.FindAsync(id);
        if (category is null) return NotFound();

        category.Label = request.Label.Trim();
        category.MinTempC = request.MinTempC;
        category.MaxTempC = request.MaxTempC;
        category.SensitivityFactor = request.SensitivityFactor;
        await db.SaveChangesAsync();
        return CargoCategoryDto.From(category);
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/deactivate")]
    public async Task<ActionResult<CargoCategoryDto>> Deactivate(int id)
    {
        var category = await db.CargoCategories.FindAsync(id);
        if (category is null) return NotFound();

        if (await db.Trips.AnyAsync(t => t.CargoCategoryId == id && (t.Status == TripStatus.Planned || t.Status == TripStatus.InTransit)))
            return Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Des trajets planifiés ou en cours utilisent cette catégorie.");

        category.IsActive = false;
        await db.SaveChangesAsync();
        return CargoCategoryDto.From(category);
    }

    [Authorize(Roles = Roles.FleetManager)]
    [HttpPost("{id:int}/activate")]
    public async Task<ActionResult<CargoCategoryDto>> Activate(int id)
    {
        var category = await db.CargoCategories.FindAsync(id);
        if (category is null) return NotFound();
        category.IsActive = true;
        await db.SaveChangesAsync();
        return CargoCategoryDto.From(category);
    }
}
