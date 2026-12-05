import { FlavorImages, IngredientAvailability, Product } from "../types"
import { asset } from "../utils/helpers"

// EATS_RIA_STEP24_INGREDIENT_AVAILABILITY — shared choices, controlled by ADMIN.
export const EATS_RIA_FLAVOR_OPTIONS = ["Vanilla", "Chocolate", "Ube", "Red velvet"] as const

export const EATS_RIA_FROSTING_OPTIONS = [
  "Creamy Frosting",
  "Chocolate",
  "Vanilla",
  "Other",
] as const

export const EATS_RIA_FLAVOR_FALLBACK_IMAGES: FlavorImages = {
  Vanilla: "/assets/shop/cream-cupcakes.jpg",
  Chocolate: "/assets/catalog/chocolate.jpg",
  Ube: "/assets/catalog/minimalist-korean.jpg",
  "Red velvet": "/assets/catalog/cupcakes-redvelvet.jpg",
}

export const defaultIngredientAvailability: IngredientAvailability = {
  flavors: Object.fromEntries(EATS_RIA_FLAVOR_OPTIONS.map((name) => [name, true])),
  frostings: Object.fromEntries(EATS_RIA_FROSTING_OPTIONS.map((name) => [name, true])),
}

export const baseProducts: Product[] = [
  {
    id: 1,
    name: "Chocolate Birthday Wishes",
    category: "Birthday Cake",
    description: "Rich chocolate cake with classic birthday piping.",
    price: 1450,
    image: `${asset}/catalog/birthday-chocolate.jpg`,
    tag: "Bestseller",
  },
  {
    id: 2,
    name: "Classic Candle Cake",
    category: "Birthday Cake",
    description: "A cheerful vanilla celebration cake made for wishes.",
    price: 1250,
    image: `${asset}/catalog/birthday-classic.jpg`,
  },
  {
    id: 3,
    name: "Rainbow Garden Cake",
    category: "Birthday Cake",
    description: "Colorful layers finished with delicate floral details.",
    price: 1650,
    image: `${asset}/catalog/birthday-rainbow.jpg`,
  },
  {
    id: 4,
    name: "Timeless Tiered Cake",
    category: "Wedding Cake",
    description: "An elegant tiered centerpiece with a polished finish.",
    price: 4200,
    image: `${asset}/catalog/wedding-tiered.jpg`,
    tag: "Wedding favorite",
  },
  {
    id: 5,
    name: "White Floral Wedding Cake",
    category: "Wedding Cake",
    description: "Soft white tiers decorated with romantic florals.",
    price: 4600,
    image: `${asset}/catalog/wedding-floral.jpg`,
  },
  {
    id: 6,
    name: "Blessings Christening Cake",
    category: "Christening Cake",
    description: "A graceful white cake for a meaningful milestone.",
    price: 1750,
    image: `${asset}/catalog/christening-white.jpg`,
  },
  {
    id: 7,
    name: "Pastel Promise Cake",
    category: "Christening Cake",
    description: "A gentle pastel design personalized for the little one.",
    price: 1850,
    image: `${asset}/catalog/christening-pastel.jpg`,
  },
  {
    id: 8,
    name: "Korean Minimalist Cake",
    category: "Minimalist Cake",
    description: "Clean buttercream lines with a sweet custom message.",
    price: 1150,
    image: `${asset}/catalog/minimalist-korean.jpg`,
    tag: "New",
  },
  {
    id: 9,
    name: "Blushing Minimalist Cake",
    category: "Minimalist Cake",
    description: "Simple floral details in soft blush and cream.",
    price: 1350,
    image: `${asset}/shop/floral-cake.jpg`,
  },
  {
    id: 10,
    name: "Floral Milestone Number",
    category: "Number Cake",
    description: "A milestone cake decorated with blooms and treats.",
    price: 1800,
    image: `${asset}/catalog/floral-number.jpg`,
  },
  {
    id: 11,
    name: "Sweet Eighteen Number Cake",
    category: "Number Cake",
    description: "A playful number cake with custom colors and toppings.",
    price: 1950,
    image: `${asset}/shop/cupcake-box.jpg`,
  },
  {
    id: 12,
    name: "Money Pull Celebration Cake",
    category: "Money Cake",
    description: "A festive surprise cake with a secure money-pull feature.",
    price: 2200,
    image: `${asset}/catalog/money-celebration.jpg`,
  },
  {
    id: 13,
    name: "Birthday Money Bouquet Cake",
    category: "Money Cake",
    description: "A celebratory design combining cake and gifting details.",
    price: 2450,
    image: `${asset}/shop/party-cupcakes.jpg`,
  },
  {
    id: 14,
    name: "Rosette Bento Cake",
    category: "Bento",
    description: "A petite cake with soft hand-piped rosettes.",
    price: 650,
    image: `${asset}/shop/pink-cupcake.jpg`,
  },
  {
    id: 15,
    name: "Cute Message Bento",
    category: "Bento",
    description: "A Korean-inspired mini cake with your own message.",
    price: 720,
    image: `${asset}/shop/cupcake.jpg`,
  },
  {
    id: 16,
    name: "Chocolate Fudge Dream",
    category: "Flavored",
    description: "Deep chocolate sponge with smooth fudge frosting.",
    price: 1450,
    image: `${asset}/catalog/chocolate.jpg`,
  },
  {
    id: 17,
    name: "Vanilla Cream Cloud",
    category: "Flavored",
    description: "Light vanilla chiffon with silky cream frosting.",
    price: 1250,
    image: `${asset}/shop/cream-cupcakes.jpg`,
  },
  {
    id: 18,
    name: "Storybook Character Cake",
    category: "Character",
    description: "A playful custom centerpiece inspired by a favorite character.",
    price: 2100,
    image: `${asset}/35564.png`,
  },
  {
    id: 22,
    name: "Cute Animal Character Cake",
    category: "Character",
    description: "A charming animal-themed cake for playful celebrations.",
    price: 1950,
    image: `${asset}/catalog/character-animal.jpg`,
  },
  {
    id: 23,
    name: "Teddy Bear Story Cake",
    category: "Character",
    description: "A sweet teddy-themed cake with soft personalized details.",
    price: 2050,
    image: `${asset}/catalog/character-teddy.jpg`,
  },
  {
    id: 19,
    name: "Chocolate Cupcake Box",
    category: "Cupcakes",
    description: "Six chocolate cupcakes with signature swirled frosting.",
    price: 720,
    image: `${asset}/catalog/cupcakes-chocolate.jpg`,
  },
  {
    id: 20,
    name: "Red Velvet Cupcake Set",
    category: "Cupcakes",
    description: "Red velvet cupcakes finished with cream cheese frosting.",
    price: 780,
    image: `${asset}/catalog/cupcakes-redvelvet.jpg`,
  },
  {
    id: 21,
    name: "Classic Vanilla Cupcakes",
    category: "Cupcakes",
    description: "Soft vanilla cupcakes ready for your chosen theme.",
    price: 690,
    image: `${asset}/catalog/cupcakes-vanilla.jpg`,
  },
]

export const categoryProductNames: Record<string, string[]> = {
  "Birthday Cake": [
    "Chocolate Birthday Wishes",
    "Classic Candle Cake",
    "Rainbow Garden Cake",
    "Floral Birthday Cake",
    "Number Birthday Cake",
  ],
  "Wedding Cake": [
    "Timeless Tiered Cake",
    "White Floral Wedding Cake",
    "Minimalist Wedding Cake",
    "Garden Wedding Cake",
    "Pearl Wedding Cake",
  ],
  "Christening Cake": [
    "Blessings Christening Cake",
    "Pastel Promise Cake",
    "Baby Cloud Cake",
    "Cross Detail Cake",
    "Little Angel Cake",
  ],
  "Minimalist Cake": [
    "Korean Minimalist Cake",
    "Blushing Minimalist Cake",
    "Simple Text Cake",
    "Floral Minimalist Cake",
    "Cream Line Cake",
  ],
  "Number Cake": [
    "Floral Milestone Number",
    "Sweet Eighteen Number Cake",
    "Twenty One Celebration",
    "Silver Fifty Cake",
    "Birthday Number Garden",
  ],
  "Money Cake": [
    "Money Pull Celebration Cake",
    "Birthday Money Bouquet Cake",
    "Cash Surprise Cake",
    "Elegant Money Pull Cake",
    "Celebration Gift Cake",
  ],
  Bento: [
    "Rosette Bento Cake",
    "Cute Message Bento",
    "Korean Heart Bento",
    "Mini Birthday Bento",
    "Pastel Bento Cake",
  ],
  Flavored: [
    "Chocolate Fudge Dream",
    "Vanilla Cream Cloud",
    "Strawberry Cream Cake",
    "Red Velvet Celebration",
    "Ube Mango Delight",
  ],
  Character: [
    "Storybook Character Cake",
    "Cute Animal Character Cake",
    "Teddy Bear Story Cake",
    "Princess Theme Cake",
    "Hero Adventure Cake",
  ],
  Cupcakes: [
    "Chocolate Cupcake Box",
    "Red Velvet Cupcake Set",
    "Classic Vanilla Cupcakes",
    "Strawberry Party Cupcakes",
    "Themed Birthday Cupcakes",
  ],
}

export const catalogImagePool = [
  "/assets/catalog/birthday-chocolate.jpg",
  "/assets/catalog/birthday-classic.jpg",
  "/assets/catalog/birthday-rainbow.jpg",
  "/assets/catalog/wedding-tiered.jpg",
  "/assets/catalog/wedding-floral.jpg",
  "/assets/catalog/christening-white.jpg",
  "/assets/catalog/christening-pastel.jpg",
  "/assets/catalog/minimalist-korean.jpg",
  "/assets/catalog/chocolate.jpg",
  "/assets/catalog/floral-number.jpg",
  "/assets/catalog/money-celebration.jpg",
  "/assets/catalog/character-animal.jpg",
  "/assets/catalog/character-teddy.jpg",
  "/assets/catalog/cupcakes-chocolate.jpg",
  "/assets/catalog/cupcakes-redvelvet.jpg",
  "/assets/catalog/cupcakes-vanilla.jpg",
  "/assets/shop/floral-cake.jpg",
  "/assets/shop/pink-cupcake.jpg",
  "/assets/shop/party-cupcakes.jpg",
  "/assets/shop/cream-cupcakes.jpg",
]

export const products: Product[] = Object.entries(categoryProductNames).flatMap(
  ([category, names], categoryIndex) => {
    const existing = baseProducts.filter((product) => product.category === category)
    return names.map(
      (name, index) =>
        existing.find((product) => product.name === name) || {
          id: 100 + categoryIndex * 5 + index,
          name,
          category,
          description: `A freshly baked ${name.toLowerCase()} finished with creamy frosting and thoughtful details.`,
          price: 950 + categoryIndex * 110 + index * 125,
          image: catalogImagePool[(categoryIndex * 3 + index) % catalogImagePool.length],
          available: true,
        },
    )
  },
)

export const categories = [
  {
    name: "Celebration",
    sub: "Birthday · Wedding · Christening",
    image: products[2].image,
  },
  {
    name: "Customized",
    sub: "Minimalist · Number · Money Cake",
    image: products[7].image,
  },
  {
    name: "Bento",
    sub: "Petite cakes for little moments",
    image: products[13].image,
  },
  {
    name: "Flavored",
    sub: "Chocolate · Vanilla · Seasonal",
    image: products[15].image,
  },
  {
    name: "Character",
    sub: "Made for their favorite stories",
    image: products[17].image,
  },
  {
    name: "Cupcakes",
    sub: "Boxes, bouquets, and party sets",
    image: products[19].image,
  },
]
