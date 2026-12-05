import { IconName, Page } from "../types"
import { Button, Icon, SectionTitle } from "../components/ui"
import { safeProductImage } from "../utils/helpers"
import { products } from "../data/catalog"

export function AboutPage({ setPage }: { setPage: (page: Page) => void }) {
  const values: [IconName, string, string][] = [
    ["cake", "Freshly baked", "Every cake and pastry is prepared fresh for your order."],
    ["heart", "Made with love", "Personal care and thoughtful details go into every creation."],
    [
      "sparkle",
      "Customized for you",
      "We bring your colors, themes, and celebration ideas to life.",
    ],
    [
      "user",
      "Proudly home-based",
      "A small Taguig kitchen creating sweets for meaningful moments.",
    ],
  ]
  return (
    <main className="about-page">
      <section className="about-hero reveal-section">
        <div className="about-hero-copy">
          <span className="eyebrow">About EATS Ria</span>
          <h1>
            A home kitchen filled with <em>big dreams.</em>
          </h1>
          <p>
            What began as a joyful baking hobby in 2020 has grown into a home-based pastry business
            trusted for beautiful, made-to-order cakes and heartfelt service.
          </p>
          <Button onClick={() => setPage("menu")}>
            Explore our creations <Icon name="arrow" />
          </Button>
        </div>
        <div className="about-hero-images">
          <img src="/assets/35564.png" alt="A collection of custom EATS Ria cakes" />
          <img src={safeProductImage(products[0].image)} alt="An elegant floral cake" />
          <span className="decorative-sparkle">
            <Icon name="sparkle" />
          </span>
        </div>
      </section>
      <section className="about-story reveal-section">
        <div>
          <img
            src={safeProductImage(products[4].image)}
            alt="Fresh cupcakes prepared by EATS Ria"
          />
        </div>
        <div>
          <span className="eyebrow">Our story</span>
          <h2>Celebrating life, one sweet detail at a time.</h2>
          <p>
            EATS Ria started with family recipes, a creative eye, and a desire to make celebrations
            more personal. Every order is still baked in small batches, decorated by hand, and
            carefully prepared from our home to yours.
          </p>
          <p>
            We believe the most memorable cakes are not only beautiful—they carry a story, make
            people smile, and bring everyone closer.
          </p>
        </div>
      </section>
      <section className="mission-section reveal-section">
        <article>
          <span>Our mission</span>
          <h2>Make every celebration feel personal.</h2>
          <p>
            To create fresh, thoughtful, and accessible cakes that turn simple gatherings into sweet
            memories.
          </p>
        </article>
        <article>
          <span>Our vision</span>
          <h2>Grow with the families we serve.</h2>
          <p>
            To become a trusted local pastry brand known for warm service, creative details, and
            consistent quality.
          </p>
        </article>
      </section>
      <section className="section about-values reveal-section">
        <SectionTitle
          eyebrow="What makes us special"
          title="Small-batch care in every order"
          text="The details that have stayed with us from the very beginning."
        />
        <div className="promise-grid">
          {values.map(([icon, title, text]) => (
            <article key={title}>
              <span>
                <Icon name={icon} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
