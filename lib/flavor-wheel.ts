export type FlavorNode = { id: string; label: string; children?: FlavorNode[] }

export const flavorWheel: FlavorNode[] = [
  {
    id: 'fruity',
    label: 'Fruity',
    children: [
      {
        id: 'berry',
        label: 'Berry',
        children: [
          { id: 'blackberry', label: 'Blackberry' },
          { id: 'raspberry', label: 'Raspberry' },
          { id: 'blueberry', label: 'Blueberry' },
          { id: 'strawberry', label: 'Strawberry' },
        ],
      },
      {
        id: 'dried-fruit',
        label: 'Dried Fruit',
        children: [
          { id: 'raisin', label: 'Raisin' },
          { id: 'prune', label: 'Prune' },
        ],
      },
      {
        id: 'other-fruit',
        label: 'Other Fruit',
        children: [
          { id: 'coconut', label: 'Coconut' },
          { id: 'cherry', label: 'Cherry' },
          { id: 'pomegranate', label: 'Pomegranate' },
          { id: 'pineapple', label: 'Pineapple' },
          { id: 'grape', label: 'Grape' },
          { id: 'apple', label: 'Apple' },
          { id: 'peach', label: 'Peach' },
          { id: 'pear', label: 'Pear' },
        ],
      },
      {
        id: 'citrus-fruit',
        label: 'Citrus Fruit',
        children: [
          { id: 'grapefruit', label: 'Grapefruit' },
          { id: 'orange', label: 'Orange' },
          { id: 'lemon', label: 'Lemon' },
          { id: 'lime', label: 'Lime' },
        ],
      },
    ],
  },
  {
    id: 'sour-fermented',
    label: 'Sour/Fermented',
    children: [
      {
        id: 'sour',
        label: 'Sour',
        children: [
          { id: 'sour-aromatics', label: 'Sour Aromatics' },
          { id: 'acetic-acid', label: 'Acetic Acid' },
          { id: 'butyric-acid', label: 'Butyric Acid' },
          { id: 'isovaleric-acid', label: 'Isovaleric Acid' },
          { id: 'citric-acid', label: 'Citric Acid' },
          { id: 'malic-acid', label: 'Malic Acid' },
        ],
      },
      {
        id: 'alcohol-fermented',
        label: 'Alcohol/Fermented',
        children: [
          { id: 'winey', label: 'Winey' },
          { id: 'whiskey', label: 'Whiskey' },
          { id: 'fermented', label: 'Fermented' },
          { id: 'overripe', label: 'Overripe' },
        ],
      },
    ],
  },
  {
    id: 'green-vegetative',
    label: 'Green/Vegetative',
    children: [
      { id: 'olive-oil', label: 'Olive Oil' },
      { id: 'raw', label: 'Raw' },
      {
        id: 'green-veg',
        label: 'Green/Vegetative',
        children: [
          { id: 'under-ripe', label: 'Under-ripe' },
          { id: 'peapod', label: 'Peapod' },
          { id: 'fresh', label: 'Fresh' },
          { id: 'dark-green', label: 'Dark Green' },
          { id: 'vegetative', label: 'Vegetative' },
          { id: 'hay-like', label: 'Hay-like' },
          { id: 'herb-like', label: 'Herb-like' },
        ],
      },
      { id: 'beany', label: 'Beany' },
    ],
  },
  {
    id: 'other',
    label: 'Other',
    children: [
      {
        id: 'papery-musty',
        label: 'Papery/Musty',
        children: [
          { id: 'stale', label: 'Stale' },
          { id: 'cardboard', label: 'Cardboard' },
          { id: 'papery', label: 'Papery' },
          { id: 'woody', label: 'Woody' },
          { id: 'moldy-damp', label: 'Moldy/Damp' },
          { id: 'musty-dusty', label: 'Musty/Dusty' },
          { id: 'musty-earthy', label: 'Musty/Earthy' },
          { id: 'animalic', label: 'Animalic' },
          { id: 'meaty-brothy', label: 'Meaty/Brothy' },
          { id: 'phenolic', label: 'Phenolic' },
        ],
      },
      {
        id: 'chemical',
        label: 'Chemical',
        children: [
          { id: 'bitter', label: 'Bitter' },
          { id: 'salty', label: 'Salty' },
          { id: 'medicinal', label: 'Medicinal' },
          { id: 'petroleum', label: 'Petroleum' },
          { id: 'skunky', label: 'Skunky' },
          { id: 'rubber', label: 'Rubber' },
        ],
      },
    ],
  },
  {
    id: 'roasted',
    label: 'Roasted',
    children: [
      { id: 'pipe-tobacco', label: 'Pipe Tobacco' },
      { id: 'tobacco', label: 'Tobacco' },
      {
        id: 'burnt',
        label: 'Burnt',
        children: [
          { id: 'acrid', label: 'Acrid' },
          { id: 'ashy', label: 'Ashy' },
          { id: 'smoky', label: 'Smoky' },
          { id: 'brown-roast', label: 'Brown Roast' },
        ],
      },
      {
        id: 'cereal',
        label: 'Cereal',
        children: [
          { id: 'grain', label: 'Grain' },
          { id: 'malt', label: 'Malt' },
        ],
      },
    ],
  },
  {
    id: 'spices',
    label: 'Spices',
    children: [
      { id: 'pungent', label: 'Pungent' },
      { id: 'pepper', label: 'Pepper' },
      {
        id: 'brown-spice',
        label: 'Brown Spice',
        children: [
          { id: 'anise', label: 'Anise' },
          { id: 'nutmeg', label: 'Nutmeg' },
          { id: 'cinnamon', label: 'Cinnamon' },
          { id: 'clove', label: 'Clove' },
        ],
      },
    ],
  },
  {
    id: 'nutty-cocoa',
    label: 'Nutty/Cocoa',
    children: [
      {
        id: 'nutty',
        label: 'Nutty',
        children: [
          { id: 'peanuts', label: 'Peanuts' },
          { id: 'hazelnut', label: 'Hazelnut' },
          { id: 'almond', label: 'Almond' },
        ],
      },
      {
        id: 'cocoa',
        label: 'Cocoa',
        children: [
          { id: 'chocolate', label: 'Chocolate' },
          { id: 'dark-chocolate', label: 'Dark Chocolate' },
        ],
      },
    ],
  },
  {
    id: 'sweet',
    label: 'Sweet',
    children: [
      {
        id: 'brown-sugar',
        label: 'Brown Sugar',
        children: [
          { id: 'molasses', label: 'Molasses' },
          { id: 'maple-syrup', label: 'Maple Syrup' },
          { id: 'caramelized', label: 'Caramelized' },
          { id: 'honey', label: 'Honey' },
        ],
      },
      { id: 'vanilla', label: 'Vanilla' },
      { id: 'vanillin', label: 'Vanillin' },
      { id: 'overall-sweet', label: 'Overall Sweet' },
      { id: 'sweet-aromatics', label: 'Sweet Aromatics' },
    ],
  },
  {
    id: 'floral',
    label: 'Floral',
    children: [
      { id: 'black-tea', label: 'Black Tea' },
      {
        id: 'floral-sub',
        label: 'Floral',
        children: [
          { id: 'chamomile', label: 'Chamomile' },
          { id: 'rose', label: 'Rose' },
          { id: 'jasmine', label: 'Jasmine' },
        ],
      },
    ],
  },
]
