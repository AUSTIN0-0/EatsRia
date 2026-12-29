import { useState } from "react"
import { IconName, Page, Product } from "../types"
import { Button, Icon, SectionTitle } from "../components/ui"
import { safeProductImage } from "../utils/helpers"
import { ProductCard } from "../components/ProductCard"

export function Home({
  products,
  setPage,
  viewProduct,
  addToCart,
  buyProduct,
  customerAuthenticated,
  requireLogin,
}: {
  products: Product[]
  setPage: (p: Page) => void
  viewProduct: (p: Product) => void
  addToCart: (p: Product) => void
  buyProduct: (p: Product) => void
  customerAuthenticated: boolean
  requireLogin: (destination: Page) => void
}) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [galleryProduct, setGalleryProduct] = useState<Product | null>(null)
  const heroProduct = products[0]
  const existingKitchenGallery = [
    "White Floral Wedding Cake",
    "Minimalist Wedding Cake",
    "Garden Wedding Cake",
    "Pearl Wedding Cake",
  ]
    .map((name) => products.find((product) => product.name === name))
    .filter((product): product is Product => Boolean(product))
  const galleryAdditions: Product[] = [
    {
      id: -101,
      name: "Strawberry Blush Celebration Cake",
      category: "Gallery Cake",
      description: "A blush celebration cake finished with fresh strawberries.",
      price: 0,
      image:
        "https://images.unsplash.com/photo-1677840147140-252adb9ca347?auto=format&fit=crop&w=1400&q=88",
    },
    {
      id: -102,
      name: "Pink Rose Chocolate Cake",
      category: "Gallery Cake",
      description: "A chocolate centerpiece finished with a delicate pink rose.",
      price: 0,
      image:
        "https://images.unsplash.com/photo-1628509633348-a39defbc44c4?auto=format&fit=crop&w=1400&q=88",
    },
  ]
  const kitchenGallery = [galleryAdditions[0], ...existingKitchenGallery, galleryAdditions[1]]
  return (
    <main>
      <section className="baking-intro" aria-label="Baking at EATS Ria">
        <div className="baking-animation">
          <span></span>
          <img src="/assets/0e9c4.png" alt="Cake being prepared" />
          <i>
            <Icon name="sparkle" />
          </i>
        </div>
        <div>
          <span>Fresh from our home kitchen</span>
          <strong>Mixing, baking, and decorating something sweet for you.</strong>
        </div>
      </section>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            <Icon name="sparkle" /> Handcrafted in Taguig
          </span>
          <h1>
            Sweet moments,
            <br />
            <em>made just for you.</em>
          </h1>
          <p>
            Thoughtfully baked cakes and pastries for every celebration, made fresh in our home
            kitchen with beautiful details and lots of heart.
          </p>
          <div className="button-row">
            <Button
              onClick={() => (customerAuthenticated ? setPage("menu") : requireLogin("menu"))}
            >
              Order now <Icon name="arrow" />
            </Button>
          </div>
          <div className="hero-notes">
            <span>
              <Icon name="check" /> Guaranteed freshly baked
            </span>
            <span>
              <Icon name="check" /> Creamy Frosting
            </span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-image-wrap">
            <img
              src={safeProductImage(heroProduct?.image || "/assets/35564.png")}
              alt={heroProduct ? `${heroProduct.name} from EATS Ria` : "Custom cakes by EATS Ria"}
            />
            <div className="floating-note">
              <span>{heroProduct ? "Featured from the menu" : "Made to order"}</span>
              <strong>{heroProduct?.name || "Sweet celebrations"}</strong>
            </div>
          </div>
          <div className="stamp">
            <Icon name="heart" />
            <span>
              Baked
              <br />
              with love
            </span>
          </div>
        </div>
      </section>
      <section className="trust-strip" aria-label="EATS Ria highlights">
        <button onClick={() => setPage("about")}>
          <strong>01</strong>
          <b>Made with Love</b>
          <span>Freshly prepared cakes and pastries.</span>
        </button>
        <button onClick={() => setPage("gallery")}>
          <strong>02</strong>
          <b>Sweet Celebrations</b>
          <span>Made for birthdays and special moments.</span>
        </button>
        <button onClick={() => setPage("menu")}>
          <strong>03</strong>
          <b>Baked Fresh</b>
          <span>Thoughtfully prepared for every order.</span>
        </button>
        <button onClick={() => setPage("reviews")}>
          <strong>04</strong>
          <b>Proudly Home-Baked</b>
          <span>Made with love in Taguig.</span>
        </button>
      </section>
      <section className="story-section" id="about">
        <div className="story-collage home-story-collage">
          <img
            src="https://images.unsplash.com/photo-1778940517351-3b2926043afd?auto=format&fit=crop&w=1400&q=85"
            alt="Cake maker decorating fresh bakes in a home kitchen"
          />
          <div className="year-card">
            <strong>Since 2020</strong>
            <span>From our home to your celebrations</span>
          </div>
        </div>
        <div className="story-copy">
          <span className="eyebrow">Our little story</span>
          <h2>
            A hobby that grew into something <em>sweet.</em>
          </h2>
          <p>
            EATS Ria began in a home kitchen with a love for creating beautiful cakes. Today, every
            order is still made with the same care, patience, and joy as the very first one.
          </p>
          <blockquote>
            “We don’t just make cakes. We help make your favorite moments feel even more special.”
          </blockquote>
          <Button variant="secondary" onClick={() => setPage("about")}>
            Meet EATS Ria <Icon name="arrow" />
          </Button>
        </div>
      </section>
      <section className="section gallery-section" id="gallery">
        <SectionTitle
          eyebrow="From our kitchen"
          title="Gallery"
          text="A little look at cakes and pastries lovingly made for EATS Ria celebrations."
        />
        <div className="gallery-grid">
          {kitchenGallery.map((product) => (
            <figure className={product.id < 0 ? "gallery-featured" : ""} key={product.id}>
              <button
                type="button"
                onClick={() => setGalleryProduct(product)}
                aria-label={`View larger image of ${product.name}`}
              >
                <img src={safeProductImage(product.image)} alt={product.name} />
                <figcaption>{product.name}</figcaption>
              </button>
            </figure>
          ))}
        </div>
        <Button variant="secondary" className="center-button" onClick={() => setPage("gallery")}>
          View Gallery <Icon name="arrow" />
        </Button>
      </section>
      <section className="section featured-section">
        <SectionTitle
          eyebrow="Fresh from the kitchen"
          title="Our most-loved treats"
          text="The cakes and bakes our customers come back for, again and again."
        />
        <div className="product-grid">
          {products.slice(0, 4).map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onView={() => viewProduct(p)}
              onAdd={() => viewProduct(p)}
              onBuy={() => buyProduct(p)}
            />
          ))}
        </div>
        <Button variant="secondary" className="center-button" onClick={() => setPage("menu")}>
          View the full menu <Icon name="arrow" />
        </Button>
      </section>
      <section className="why-section">
        <SectionTitle eyebrow="The EATS Ria promise" title="Made with care, every time" />
        <div className="promise-grid">
          {[
            ["cake", "Baked fresh", "Every order is freshly made, never mass produced."],
            ["sparkle", "Designed for you", "Your ideas become thoughtful, edible details."],
            ["heart", "Made with heart", "Personal attention from inquiry to first bite."],
            ["truck", "Easy to receive", "Pickup or courier delivery around Metro Manila."],
          ].map(([icon, title, text]) => (
            <article key={title}>
              <span>
                <Icon name={icon as IconName} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
      {galleryProduct && (
        <div
          className="overlay gallery-lightbox"
          onMouseDown={(event) => event.currentTarget === event.target && setGalleryProduct(null)}
        >
          <figure>
            <button
              type="button"
              className="modal-close"
              onClick={() => setGalleryProduct(null)}
              aria-label="Close gallery image"
            >
              <Icon name="close" />
            </button>
            <img src={safeProductImage(galleryProduct.image)} alt={galleryProduct.name} />
          </figure>
        </div>
      )}
    </main>
  )
}
