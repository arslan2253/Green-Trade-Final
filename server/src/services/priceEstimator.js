/**
 * Smart carbon credit price estimator
 *
 * Based on real carbon market pricing factors:
 * - Global voluntary carbon market baseline: ~$15-50/tCO2e (2024-2026)
 * - NDVI health premium: healthier bamboo = higher sequestration confidence
 * - Species premium: some bamboo species sequester more carbon
 * - Confidence score: how well-verified the plot is
 * - Age: mature bamboo sequesters more reliably
 */

// Base price per ton CO2 in USD (voluntary carbon market range)
const BASE_PRICE_PER_TON = 22;

// Species multipliers based on known sequestration rates
const SPECIES_MULTIPLIERS = {
  'moso':                1.35,  // Phyllostachys edulis — highest sequestration
  'guadua':              1.30,  // Guadua angustifolia — premium tropical species
  'dendrocalamus':       1.20,  // Giant bamboo — high biomass
  'bambusa vulgaris':    1.10,  // Common but reliable
  'phyllostachys':       1.25,  // Running bamboo — fast growth
  'default':             1.00,
};

/**
 * Estimate fair market price for a carbon credit
 *
 * @param {object} plot - land_plot row
 * @param {object} credit - credits row (partial ok)
 * @returns {{ suggested_price: number, breakdown: object }}
 */
function estimatePrice(plot, credit) {
  const tons            = parseFloat(credit.sequestration_estimate_tons || plot.sequestration_estimate_tons || 0);
  const ndvi            = parseFloat(credit.baseline_ndvi ?? plot.ndvi_value ?? plot.ndvi_baseline ?? 0.5);
  const confidenceScore = parseInt(plot.confidence_score ?? 70);
  const ageYears        = parseFloat(plot.age_years ?? 3);
  const species         = (plot.bamboo_species || '').toLowerCase().trim();

  if (tons <= 0) return { suggested_price: 0, breakdown: { error: 'No sequestration data' } };

  // 1. Base value from sequestration tonnage
  const baseValue = tons * BASE_PRICE_PER_TON;

  // 2. NDVI health multiplier (0.3–0.9 NDVI maps to 0.75–1.40 multiplier)
  //    NDVI < 0.3 = stressed/sparse vegetation
  //    NDVI > 0.7 = dense healthy bamboo
  const ndviClamped    = Math.min(0.9, Math.max(0.2, ndvi));
  const ndviMultiplier = 0.70 + (ndviClamped - 0.2) * (0.70 / 0.7);

  // 3. Species premium
  let speciesMultiplier = SPECIES_MULTIPLIERS.default;
  for (const [key, mult] of Object.entries(SPECIES_MULTIPLIERS)) {
    if (key !== 'default' && species.includes(key)) {
      speciesMultiplier = mult;
      break;
    }
  }

  // 4. Confidence score multiplier (50–100 maps to 0.80–1.15)
  const confClamped        = Math.min(100, Math.max(50, confidenceScore));
  const confidenceMultiplier = 0.80 + (confClamped - 50) * (0.35 / 50);

  // 5. Age premium (bamboo peaks in carbon absorption around 4-7 years)
  //    < 2 years: 0.80,  2-4: 0.95,  4-7: 1.10,  7+: 1.05
  let ageMultiplier;
  if      (ageYears < 2)  ageMultiplier = 0.80;
  else if (ageYears < 4)  ageMultiplier = 0.95;
  else if (ageYears <= 7) ageMultiplier = 1.10;
  else                    ageMultiplier = 1.05;

  const rawPrice = baseValue * ndviMultiplier * speciesMultiplier * confidenceMultiplier * ageMultiplier;

  // Round to nearest $0.50 for clean pricing
  const suggested_price = Math.round(rawPrice * 2) / 2;

  return {
    suggested_price,
    breakdown: {
      tons,
      base_value:             Math.round(baseValue * 100) / 100,
      ndvi_score:             ndvi,
      ndvi_multiplier:        Math.round(ndviMultiplier * 100) / 100,
      species_multiplier:     speciesMultiplier,
      confidence_multiplier:  Math.round(confidenceMultiplier * 100) / 100,
      age_multiplier:         ageMultiplier,
      final_price:            suggested_price,
    },
  };
}

module.exports = { estimatePrice };
