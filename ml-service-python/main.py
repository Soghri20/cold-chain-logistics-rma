from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

from model import FACTOR_NAMES, MODEL_VERSION, load_or_train, risk_level


class RiskInputs(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    trip_id: int = Field(gt=0)
    cargo_category_code: str = Field(min_length=1, max_length=40)
    cargo_sensitivity: float = Field(gt=0)
    target_temp_min: float
    target_temp_max: float
    shelf_life_remaining_hours: float = Field(ge=0)
    distance_km: float = Field(gt=0)
    estimated_duration_hours: float = Field(gt=0)
    forecast_max_temp_c: float = Field(ge=-90, le=65)
    forecast_avg_temp_c: float = Field(ge=-90, le=65)
    heat_alert: bool
    vehicle_age_years: int = Field(ge=0)
    vehicle_past_incident_rate: float = Field(ge=0, le=1)

    @model_validator(mode="after")
    def check_temperature_ranges(self):
        if self.target_temp_min >= self.target_temp_max:
            raise ValueError("La température cible minimale doit être inférieure à la maximale.")
        if self.forecast_avg_temp_c > self.forecast_max_temp_c:
            raise ValueError("La moyenne météo ne peut pas dépasser le maximum.")
        return self


class RiskPrediction(BaseModel):
    spoilage_probability: float = Field(ge=0, le=1)
    risk_level: str
    model_version: str
    top_factors: list[str]


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.model, app.state.model_source = load_or_train()
    yield


app = FastAPI(title="ColdChain — estimation du risque d’avarie", lifespan=lifespan)


@app.get("/health")
def health():
    return {"status": "ok", "model_version": MODEL_VERSION, "model_source": app.state.model_source}


@app.post("/predict/spoilage-risk", response_model=RiskPrediction)
def predict(inputs: RiskInputs, request: Request):
    row = [[
        inputs.cargo_sensitivity,
        max(0, inputs.forecast_max_temp_c - inputs.target_temp_max),
        inputs.forecast_avg_temp_c,
        inputs.estimated_duration_hours,
        inputs.distance_km,
        max(0, inputs.estimated_duration_hours - inputs.shelf_life_remaining_hours),
        inputs.vehicle_age_years,
        inputs.vehicle_past_incident_rate,
        inputs.heat_alert,
    ]]
    pipeline = request.app.state.model
    probability = pipeline.predict_proba(row)[0, 1]

    scaled = pipeline.named_steps["standardscaler"].transform(row)[0]
    coefficients = pipeline.named_steps["logisticregression"].coef_[0]
    contributions = sorted(zip(scaled * coefficients, FACTOR_NAMES), reverse=True)
    factors = [name for impact, name in contributions if impact > 0][:3]
    return RiskPrediction(
        spoilage_probability=float(probability),
        risk_level=risk_level(float(probability)),
        model_version=MODEL_VERSION,
        top_factors=factors,
    )
