using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ColdChain.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddQuoteEvaluationSnapshot : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "EvaluationJson",
                table: "InsuranceQuotes",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EvaluationJson",
                table: "InsuranceQuotes");
        }
    }
}
