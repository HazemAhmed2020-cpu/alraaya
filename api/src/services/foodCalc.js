import { findFoodById, FOOD_TABLE_VERSION } from './foodTable.js';

const NUTRIENTS = ['sodium_mg', 'potassium_mg', 'phosphorus_mg', 'protein_g'];

function round1(n) { return Math.round(n * 10) / 10; }

export function calculateMeal(items) {
  const results = [];
  const unknown_items = [];
  const missing_nutrients = [];
  const totals = { sodium_mg: 0, potassium_mg: 0, phosphorus_mg: 0, protein_g: 0 };

  for (const item of (items || [])) {
    const foodId = item.food_id || item.id;
    const grams = Number(item.grams);
    if (!foodId || !Number.isFinite(grams) || grams <= 0) {
      unknown_items.push({ ...item, reason: 'invalid_item' });
      continue;
    }
    const food = findFoodById(foodId);
    if (!food) {
      unknown_items.push({ food_id: foodId, grams, reason: 'not_in_table' });
      continue;
    }

    const row = {
      food_id: food.id,
      name_ar: food.name_ar,
      name_en: food.name_en,
      grams,
      source: food.source || FOOD_TABLE_VERSION,
    };

    for (const n of NUTRIENTS) {
      const per100 = food[n];
      if (per100 === null || per100 === undefined) {
        row[n] = null;
        missing_nutrients.push({ food_id: food.id, nutrient: n });
        // NOT counted as zero - we simply don't add it
      } else {
        const value = round1((per100 * grams) / 100);
        row[n] = value;
        totals[n] = round1(totals[n] + value);
      }
    }

    results.push(row);
  }

  return {
    items: results,
    totals,
    missing: missing_nutrients,
    unknown_items,
    source: FOOD_TABLE_VERSION,
    formula: 'value_per_100g * grams / 100',
  };
}
