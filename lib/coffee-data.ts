// Brew Methods
export const BREW_METHODS = [
  'Pourover',
  'Drip',
  'Espresso',
  'Espresso+Milk'
];

// --- COUNTRIES (Categorized by Region) ---
export const SPECIALTY_REGIONS = [
  "Hawaii",
  "Puerto Rico",
  "Galápagos Islands",
  "Saint Helena",
  "Réunion"
];

// --- VARIETIES (From Heirloom to Lab-Created) ---
export const VARIETIES = [
  // Landrace & Traditional
  "Ethiopian Landrace", "Typica", "Bourbon", "Geisha / Gesha", "Sudan Rume", "Yemeni Haraaz",
  // Natural Mutations
  "Pacamara", "Maragogype", "Caturra", "Villa Sarchi", "Laurina",
  // Selected Hybrids
  "SL28", "SL34", "Batian", "Ruiru 11", "Castillo", "Colombia", "Catuai", "Mundo Novo", 
  "Pacas", "Tabi", "Pink Bourbon", "Sidra", "Wush Wush", "Java", "H1 / Centroamericano",
  // High Yield/Resistant
  "Obata", "Marsellesa", "Parainema", "Sarchimor", "Catimor", "Robusta / Canephora"
].sort();

// --- PROCESSES (The Modern Fermentation Spectrum) ---
export const PROCESSES = [
  // Traditional
  "Washed", 
  "Natural", 
  "Honey", 
  "Wet Hulled (Giling Basah)",
  // Advanced Fermentation
  "Anaerobic Washed", 
  "Anaerobic Natural", 
  "Carbonic Maceration (CM)", 
  "Lactic Fermentation", 
  "Acetic Fermentation",
  // Experimental
  "Co-fermented (Fruit/Infused)", 
  "Thermal Shock", 
  "Cold Fermentation", 
  "Double / Triple Anaerobic", 
  "Koji Process", 
  "Yeast Inoculated"
];

// --- SENSORY LEXICON (Based on WCR & SCA Wheel) ---
export const LEXICON_NOTES = [
  // Floral
  "Floral", "Jasmine", "Rose", "Hibiscus", "Orange Blossom",
  // Fruit
  "Citrus", "Lemon", "Lime", "Bergamot", "Grapefruit", "Orange",
  "Berry", "Blueberry", "Strawberry", "Raspberry", "Blackberry",
  "Stone Fruit", "Peach", "Apricot", "Nectarine", "Plum", "Cherry",
  "Tropical", "Mango", "Pineapple", "Passionfruit", "Lychee", "Papaya",
  "Dried Fruit", "Raisin", "Date", "Fig",
  // Sweets & Cocoa
  "Chocolate", "Dark Chocolate", "Milk Chocolate", "Cocoa nibs",
  "Caramel", "Brown Sugar", "Molasses", "Honey", "Maple Syrup",
  "Nutty", "Almond", "Hazelnut", "Pistachio", "Walnut",
  // Spice & Savory
  "Spices", "Cinnamon", "Clove", "Ginger", "Black Pepper",
  "Earthy", "Herbal", "Tea-like", "Earl Grey", "Black Tea"
].sort();