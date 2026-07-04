// Brew Methods
export const BREW_METHODS = [
  'Pourover',
  'Drip',
  'Espresso',
  'Espresso+Milk',
  'Instant'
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

export const SCA_FLAVOR_MAP: Record<string, { category: string, color: string }> = {
  // Fruity
  'Blackberry': { category: 'Fruity', color: '#da1f28' },
  'Raspberry': { category: 'Fruity', color: '#da1f28' },
  'Blueberry': { category: 'Fruity', color: '#da1f28' },
  'Strawberry': { category: 'Fruity', color: '#da1f28' },
  'Cherry': { category: 'Fruity', color: '#da1f28' },
  'Plum': { category: 'Fruity', color: '#da1f28' },
  'Orange': { category: 'Fruity', color: '#da1f28' },
  'Lemon': { category: 'Fruity', color: '#da1f28' },
  'Lime': { category: 'Fruity', color: '#da1f28' },
  'Grape': { category: 'Fruity', color: '#da1f28' },
  'Apple': { category: 'Fruity', color: '#da1f28' },
  'Peach': { category: 'Fruity', color: '#da1f28' },
  'Pear': { category: 'Fruity', color: '#da1f28' },
  'Pineapple': { category: 'Fruity', color: '#da1f28' },
  // Floral
  'Jasmine': { category: 'Floral', color: '#e0719c' },
  'Rose': { category: 'Floral', color: '#e0719c' },
  'Chamomile': { category: 'Floral', color: '#e0719c' },
  'Black Tea': { category: 'Floral', color: '#e0719c' },
  // Sweet
  'Caramel': { category: 'Sweet', color: '#f39422' },
  'Honey': { category: 'Sweet', color: '#f39422' },
  'Vanilla': { category: 'Sweet', color: '#f39422' },
  'Brown Sugar': { category: 'Sweet', color: '#f39422' },
  'Maple Syrup': { category: 'Sweet', color: '#f39422' },
  // Nutty/Cocoa
  'Chocolate': { category: 'Nutty/Cocoa', color: '#a87b51' },
  'Dark Chocolate': { category: 'Nutty/Cocoa', color: '#a87b51' },
  'Almond': { category: 'Nutty/Cocoa', color: '#a87b51' },
  'Hazelnut': { category: 'Nutty/Cocoa', color: '#a87b51' },
  'Peanut': { category: 'Nutty/Cocoa', color: '#a87b51' },
  // Spices
  'Cinnamon': { category: 'Spices', color: '#c94930' },
  'Nutmeg': { category: 'Spices', color: '#c94930' },
  'Clove': { category: 'Spices', color: '#c94930' },
  // Roasted
  'Smoky': { category: 'Roasted', color: '#3e3b39' },
  'Tobacco': { category: 'Roasted', color: '#3e3b39' },
  'Malt': { category: 'Roasted', color: '#3e3b39' },
};