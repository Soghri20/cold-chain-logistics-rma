#Requires -Version 7.0
param(
    [string]$BaseUrl = 'http://localhost:5090',
    [string]$Password,
    [ValidateSet('demo', 'open-meteo')]
    [string]$ExpectedWeatherSource = 'demo',
    [string]$DriverPassword
)
$ErrorActionPreference = 'Stop'
if (-not $DriverPassword) {
    $DriverPassword = if ($Password) { $Password } else { Read-Host 'Mot de passe du chauffeur de démo' -MaskInput }
}
if (-not $Password) { $Password = Read-Host 'Mot de passe du gestionnaire de démo' -MaskInput }
$BaseUrl = $BaseUrl.TrimEnd('/')

function Invoke-Api {
    param([string]$Method, [string]$Path, [string]$Token, $Payload)
    $options = @{ Method = $Method; Uri = "$BaseUrl$Path"; TimeoutSec = 40 }
    if ($Token) { $options.Headers = @{ Authorization = "Bearer $Token" } }
    if ($null -ne $Payload) {
        $options.ContentType = 'application/json'
        $options.Body = $Payload | ConvertTo-Json -Depth 8 -Compress
    }
    Invoke-RestMethod @options
}

function Assert-Status {
    param([int]$Expected, [scriptblock]$Action)
    try { & $Action | Out-Null }
    catch {
        if ($null -ne $_.Exception.Response -and [int]$_.Exception.Response.StatusCode -eq $Expected) {
            return
        }
        throw
    }
    throw "Le statut HTTP $Expected était attendu."
}

$manager = (Invoke-Api POST '/api/auth/login' -Payload @{
    email = 'manager@coldchain.local'
    password = $Password
}).accessToken
$driverLogin = Invoke-Api POST '/api/auth/login' -Payload @{
    email = 'driver@coldchain.local'
    password = $DriverPassword
}
$vehicles = Invoke-Api GET '/api/vehicles' $manager
$categories = Invoke-Api GET '/api/cargo-categories' $manager
$vehicle = $vehicles | Where-Object plateNumber -eq '12345-A-6' | Select-Object -First 1
$category = $categories | Where-Object code -eq 'FRESH_PRODUCE' | Select-Object -First 1
if (-not $vehicle -or -not $category) { throw 'Véhicule ou cargaison de démo introuvable.' }

$trip = Invoke-Api POST '/api/trips' $manager @{
    origin = 'Casablanca'
    destination = 'Marrakech'
    plannedDepartureUtc = [DateTime]::UtcNow.AddHours(6).ToString('o')
    distanceKm = 245
    estimatedDurationHours = 3.5
    cargoValueMad = 80000
    shelfLifeRemainingHours = 48
    vehicleId = $vehicle.id
    driverId = $driverLogin.user.id
    cargoCategoryId = $category.id
}

$evaluate = "/api/trips/$($trip.id)/evaluate"
Assert-Status 403 { Invoke-Api POST $evaluate $driverLogin.accessToken }
$previous = Invoke-Api POST $evaluate $manager
$result = Invoke-Api POST $evaluate $manager
$quote = $result.quote
if ($quote.id -eq $previous.quote.id) { throw 'La réévaluation doit créer une nouvelle cotation.' }
$expectedPremium = [Math]::Round(400d * (1 + [Math]::Round([decimal]$quote.spoilageProbability, 4)), 2,
    [MidpointRounding]::AwayFromZero)
if ([decimal]$quote.basePremiumMad -ne 400d -or [Math]::Round([decimal]$quote.dynamicPremiumMad, 2) -ne $expectedPremium) {
    throw 'Prime du scénario incorrecte.'
}
if ($quote.spoilageProbability -lt 0 -or $quote.spoilageProbability -gt 1 -or $quote.status -ne 'Pending') {
    throw 'Probabilité ou statut de cotation invalide.'
}
$quotes = Invoke-Api GET "/api/insurance/quotes?tripId=$($trip.id)" $manager
if (($quotes | Where-Object id -eq $previous.quote.id).status -ne 'Expired') {
    throw 'La cotation précédente doit être expirée.'
}
$audit = Invoke-Api GET "/api/insurance/quotes/$($quote.id)/evaluation" $manager
if (
    $audit.weather.source -ne $ExpectedWeatherSource -or $audit.modelInputs.tripId -ne $trip.id -or
    $audit.modelVersion -ne 'synthetic-logistic-v1'
) {
    throw 'La provenance météo ou le snapshot ML est incorrect.'
}
$driverTrip = Invoke-Api GET "/api/trips/$($trip.id)" $driverLogin.accessToken
if ($driverTrip.latestRiskLevel -ne $quote.riskLevel) { throw 'Score absent de la fiche chauffeur.' }

Assert-Status 409 { Invoke-Api POST "/api/insurance/quotes/$($previous.quote.id)/subscribe" $manager }
$policy = Invoke-Api POST "/api/insurance/quotes/$($quote.id)/subscribe" $manager
$verification = Invoke-Api GET "/api/insurance/policies/$($policy.id)/verify" $manager
if (-not $verification.isValid -or [decimal]$policy.premiumMad -ne [decimal]$quote.dynamicPremiumMad) {
    throw 'La police ne correspond pas à la cotation.'
}
Assert-Status 409 { Invoke-Api POST $evaluate $manager }

[pscustomobject]@{
    Trajet = "$($trip.origin) → $($trip.destination)"
    TrajetId = $trip.id
    CotationId = $quote.id
    Meteo = $audit.weather.source
    TempMaxC = $audit.weather.maxTempC
    TempMoyC = $audit.weather.avgTempC
    Probabilite = $quote.spoilageProbability
    Niveau = $quote.riskLevel
    PrimeBaseMAD = $quote.basePremiumMad
    PrimeMAD = $quote.dynamicPremiumMad
    Police = $policy.policyNumber
    EmpreinteValide = $verification.isValid
} | ConvertTo-Json
