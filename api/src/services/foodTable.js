/**
 * Egyptian food reference table (per 100g).
 * Values are approximate reference values for demo/educational use in the app.
 * Source label: food_table_v1 (compiled demo reference).
 *
 * Fields: sodium_mg, potassium_mg, phosphorus_mg, protein_g per 100g.
 * null = unknown/missing (must NOT be treated as zero).
 */

export const FOOD_TABLE_VERSION = 'food_table_v1';

export const FOOD_TABLE = [
  { id: 'foul_medames', name_ar: 'فول مدمس', name_en: 'Fava beans (ful medames)', category: 'بقوليات', sodium_mg: 140, potassium_mg: 230, phosphorus_mg: 100, protein_g: 7.0, source: FOOD_TABLE_VERSION },
  { id: 'taameya', name_ar: 'طعمية', name_en: 'Falafel (taameya)', category: 'بقوليات', sodium_mg: 320, potassium_mg: 300, phosphorus_mg: 150, protein_g: 13.0, source: FOOD_TABLE_VERSION },
  { id: 'baladi_bread', name_ar: 'عيش بلدي', name_en: 'Baladi bread', category: 'مخبوزات', sodium_mg: 266, potassium_mg: 111, phosphorus_mg: 89, protein_g: 8.0, source: FOOD_TABLE_VERSION },
  { id: 'white_rice_cooked', name_ar: 'أرز أبيض مطبوخ', name_en: 'Cooked white rice', category: 'نشويات', sodium_mg: 1, potassium_mg: 35, phosphorus_mg: 43, protein_g: 2.7, source: FOOD_TABLE_VERSION },
  { id: 'boiled_egg', name_ar: 'بيض مسلوق', name_en: 'Boiled egg', category: 'بروتين', sodium_mg: 124, potassium_mg: 126, phosphorus_mg: 172, protein_g: 12.6, source: FOOD_TABLE_VERSION },
  { id: 'fried_egg', name_ar: 'بيض مقلي', name_en: 'Fried egg', category: 'بروتين', sodium_mg: 207, potassium_mg: 152, phosphorus_mg: 215, protein_g: 13.6, source: FOOD_TABLE_VERSION },
  { id: 'milk', name_ar: 'لبن حليب', name_en: 'Milk', category: 'ألبان', sodium_mg: 44, potassium_mg: 150, phosphorus_mg: 93, protein_g: 3.4, source: FOOD_TABLE_VERSION },
  { id: 'yogurt', name_ar: 'زبادي', name_en: 'Yogurt', category: 'ألبان', sodium_mg: 36, potassium_mg: 141, phosphorus_mg: 95, protein_g: 3.5, source: FOOD_TABLE_VERSION },
  { id: 'white_cheese', name_ar: 'جبنة بيضاء', name_en: 'White cheese', category: 'ألبان', sodium_mg: 630, potassium_mg: 62, phosphorus_mg: 330, protein_g: 14.0, source: FOOD_TABLE_VERSION },
  { id: 'areesh_cheese', name_ar: 'جبنة قريش', name_en: 'Areesh cheese', category: 'ألبان', sodium_mg: 200, potassium_mg: 90, phosphorus_mg: 180, protein_g: 11.0, source: FOOD_TABLE_VERSION },
  { id: 'grilled_chicken', name_ar: 'فراخ مشوية', name_en: 'Grilled chicken', category: 'بروتين', sodium_mg: 75, potassium_mg: 256, phosphorus_mg: 220, protein_g: 27.0, source: FOOD_TABLE_VERSION },
  { id: 'fried_chicken', name_ar: 'فراخ مقلية', name_en: 'Fried chicken', category: 'بروتين', sodium_mg: 290, potassium_mg: 240, phosphorus_mg: 200, protein_g: 24.0, source: FOOD_TABLE_VERSION },
  { id: 'grilled_fish', name_ar: 'سمك مشوي', name_en: 'Grilled fish', category: 'بروتين', sodium_mg: 90, potassium_mg: 320, phosphorus_mg: 230, protein_g: 26.0, source: FOOD_TABLE_VERSION },
  { id: 'tuna_canned', name_ar: 'تونة مصفاة', name_en: 'Canned tuna (drained)', category: 'بروتين', sodium_mg: 300, potassium_mg: 200, phosphorus_mg: 180, protein_g: 25.0, source: FOOD_TABLE_VERSION },
  { id: 'beef_cooked', name_ar: 'لحمة مسلوقة', name_en: 'Cooked beef', category: 'بروتين', sodium_mg: 60, potassium_mg: 280, phosphorus_mg: 200, protein_g: 26.0, source: FOOD_TABLE_VERSION },
  { id: 'kofta', name_ar: 'كفتة', name_en: 'Kofta', category: 'بروتين', sodium_mg: 350, potassium_mg: 270, phosphorus_mg: 190, protein_g: 20.0, source: FOOD_TABLE_VERSION },
  { id: 'lentil_soup', name_ar: 'شوربة عدس', name_en: 'Lentil soup', category: 'بقوليات', sodium_mg: 180, potassium_mg: 220, phosphorus_mg: 120, protein_g: 6.0, source: FOOD_TABLE_VERSION },
  { id: 'koshari', name_ar: 'كشري', name_en: 'Koshari', category: 'وجبات', sodium_mg: 290, potassium_mg: 180, phosphorus_mg: 120, protein_g: 6.5, source: FOOD_TABLE_VERSION },
  { id: 'molokhia', name_ar: 'ملوخية', name_en: 'Molokhia', category: 'خضار', sodium_mg: 90, potassium_mg: 330, phosphorus_mg: 70, protein_g: 3.0, source: FOOD_TABLE_VERSION },
  { id: 'okra_stew', name_ar: 'بامية', name_en: 'Okra stew', category: 'خضار', sodium_mg: 120, potassium_mg: 260, phosphorus_mg: 60, protein_g: 2.0, source: FOOD_TABLE_VERSION },
  { id: 'stuffed_zucchini', name_ar: 'كوسة محشي', name_en: 'Stuffed zucchini', category: 'وجبات', sodium_mg: 200, potassium_mg: 210, phosphorus_mg: 80, protein_g: 5.5, source: FOOD_TABLE_VERSION },
  { id: 'mahshi_waraq', name_ar: 'محشي ورق عنب', name_en: 'Stuffed grape leaves', category: 'وجبات', sodium_mg: 350, potassium_mg: 180, phosphorus_mg: 60, protein_g: 4.0, source: FOOD_TABLE_VERSION },
  { id: 'macarona_bashamel', name_ar: 'مكرونة بشاميل', name_en: 'Macarona bechamel', category: 'وجبات', sodium_mg: 280, potassium_mg: 190, phosphorus_mg: 150, protein_g: 9.0, source: FOOD_TABLE_VERSION },
  { id: 'boiled_potato', name_ar: 'بطاطس مسلوقة', name_en: 'Boiled potato', category: 'نشويات', sodium_mg: 7, potassium_mg: 320, phosphorus_mg: 40, protein_g: 1.8, source: FOOD_TABLE_VERSION },
  { id: 'fried_potato', name_ar: 'بطاطس مقلية', name_en: 'French fries', category: 'نشويات', sodium_mg: 210, potassium_mg: 480, phosphorus_mg: 90, protein_g: 3.4, source: FOOD_TABLE_VERSION },
  { id: 'tomato', name_ar: 'طماطم', name_en: 'Tomato', category: 'خضار', sodium_mg: 5, potassium_mg: 237, phosphorus_mg: 24, protein_g: 0.9, source: FOOD_TABLE_VERSION },
  { id: 'cucumber', name_ar: 'خيار', name_en: 'Cucumber', category: 'خضار', sodium_mg: 2, potassium_mg: 147, phosphorus_mg: 24, protein_g: 0.7, source: FOOD_TABLE_VERSION },
  { id: 'carrot', name_ar: 'جزر', name_en: 'Carrot', category: 'خضار', sodium_mg: 69, potassium_mg: 320, phosphorus_mg: 35, protein_g: 0.9, source: FOOD_TABLE_VERSION },
  { id: 'apple', name_ar: 'تفاح', name_en: 'Apple', category: 'فواكه', sodium_mg: 1, potassium_mg: 107, phosphorus_mg: 11, protein_g: 0.3, source: FOOD_TABLE_VERSION },
  { id: 'banana', name_ar: 'موز', name_en: 'Banana', category: 'فواكه', sodium_mg: 1, potassium_mg: 358, phosphorus_mg: 22, protein_g: 1.1, source: FOOD_TABLE_VERSION },
  { id: 'orange', name_ar: 'برتقال', name_en: 'Orange', category: 'فواكه', sodium_mg: 0, potassium_mg: 181, phosphorus_mg: 14, protein_g: 0.9, source: FOOD_TABLE_VERSION },
  { id: 'guava', name_ar: 'جوافة', name_en: 'Guava', category: 'فواكه', sodium_mg: 2, potassium_mg: 417, phosphorus_mg: 40, protein_g: 2.6, source: FOOD_TABLE_VERSION },
  { id: 'watermelon', name_ar: 'بطيخ', name_en: 'Watermelon', category: 'فواكه', sodium_mg: 1, potassium_mg: 112, phosphorus_mg: 11, protein_g: 0.6, source: FOOD_TABLE_VERSION },
  { id: 'dates', name_ar: 'بلح', name_en: 'Dates', category: 'فواكه', sodium_mg: 1, potassium_mg: 696, phosphorus_mg: 62, protein_g: 1.8, source: FOOD_TABLE_VERSION },
  { id: 'tea', name_ar: 'شاي', name_en: 'Tea', category: 'مشروبات', sodium_mg: 3, potassium_mg: 18, phosphorus_mg: 1, protein_g: 0.0, source: FOOD_TABLE_VERSION },
  { id: 'coffee', name_ar: 'قهوة', name_en: 'Coffee', category: 'مشروبات', sodium_mg: 2, potassium_mg: 49, phosphorus_mg: 3, protein_g: 0.1, source: FOOD_TABLE_VERSION },
  { id: 'hibiscus', name_ar: 'كركديه', name_en: 'Hibiscus drink', category: 'مشروبات', sodium_mg: 4, potassium_mg: 10, phosphorus_mg: 2, protein_g: 0.0, source: FOOD_TABLE_VERSION },
  { id: 'pickles', name_ar: 'مخلل', name_en: 'Pickles', category: 'مقبلات', sodium_mg: 1200, potassium_mg: 100, phosphorus_mg: 20, protein_g: 0.5, source: FOOD_TABLE_VERSION },
  { id: 'tahini', name_ar: 'طحينة', name_en: 'Tahini', category: 'مقبلات', sodium_mg: 35, potassium_mg: 414, phosphorus_mg: 732, protein_g: 17.0, source: FOOD_TABLE_VERSION },
  { id: 'hummus', name_ar: 'حمص', name_en: 'Hummus', category: 'مقبلات', sodium_mg: 240, potassium_mg: 170, phosphorus_mg: 110, protein_g: 7.0, source: FOOD_TABLE_VERSION },
  { id: 'olive_oil', name_ar: 'زيت زيتون', name_en: 'Olive oil', category: 'دهون', sodium_mg: 2, potassium_mg: 1, phosphorus_mg: 0, protein_g: 0.0, source: FOOD_TABLE_VERSION },
  { id: 'butter', name_ar: 'زبدة', name_en: 'Butter', category: 'دهون', sodium_mg: 643, potassium_mg: 24, phosphorus_mg: 24, protein_g: 0.9, source: FOOD_TABLE_VERSION },
  { id: 'honey', name_ar: 'عسل', name_en: 'Honey', category: 'سكريات', sodium_mg: 4, potassium_mg: 52, phosphorus_mg: 4, protein_g: 0.3, source: FOOD_TABLE_VERSION },
  { id: 'jam', name_ar: 'مربى', name_en: 'Jam', category: 'سكريات', sodium_mg: 32, potassium_mg: 77, phosphorus_mg: 19, protein_g: 0.4, source: FOOD_TABLE_VERSION },
  { id: 'halawa', name_ar: 'حلاوة طحينية', name_en: 'Halva', category: 'سكريات', sodium_mg: 60, potassium_mg: 290, phosphorus_mg: 410, protein_g: 12.0, source: FOOD_TABLE_VERSION },
  { id: 'feteer', name_ar: 'فطير مشلتت', name_en: 'Feteer meshaltet', category: 'مخبوزات', sodium_mg: 400, potassium_mg: 120, phosphorus_mg: 130, protein_g: 8.0, source: FOOD_TABLE_VERSION },
  { id: 'salad_green', name_ar: 'سلطة خضراء', name_en: 'Green salad', category: 'خضار', sodium_mg: 30, potassium_mg: 180, phosphorus_mg: 25, protein_g: 1.2, source: FOOD_TABLE_VERSION },
  { id: 'roasted_peanuts', name_ar: 'سوداني محمص', name_en: 'Roasted peanuts', category: 'مكسرات', sodium_mg: 90, potassium_mg: 634, phosphorus_mg: 360, protein_g: 24.0, source: FOOD_TABLE_VERSION },
  { id: 'chicken_soup', name_ar: 'شوربة فراخ', name_en: 'Chicken soup', category: 'شوربة', sodium_mg: 220, potassium_mg: 150, phosphorus_mg: 90, protein_g: 4.5, source: FOOD_TABLE_VERSION },
  { id: 'vegetable_soup', name_ar: 'شوربة خضار', name_en: 'Vegetable soup', category: 'شوربة', sodium_mg: 180, potassium_mg: 200, phosphorus_mg: 50, protein_g: 1.5, source: FOOD_TABLE_VERSION },
  { id: 'basbousa', name_ar: 'بسبوسة', name_en: 'Basbousa', category: 'حلويات', sodium_mg: 180, potassium_mg: 90, phosphorus_mg: 110, protein_g: 4.5, source: FOOD_TABLE_VERSION },
  { id: 'rice_pudding', name_ar: 'رز بلبن', name_en: 'Rice pudding', category: 'حلويات', sodium_mg: 55, potassium_mg: 120, phosphorus_mg: 90, protein_g: 3.5, source: FOOD_TABLE_VERSION }
];

export function findFoodById(id) {
  return FOOD_TABLE.find((f) => f.id === id) || null;
}

export function searchFoods(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return FOOD_TABLE;
  return FOOD_TABLE.filter((f) => {
    return f.name_ar.includes(query) || f.name_en.toLowerCase().includes(q) || f.id.includes(q) || (f.category || '').includes(query);
  });
}
