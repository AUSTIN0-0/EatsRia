import { useState, useEffect } from "react"
import { Button, Icon, SectionTitle } from "../components/ui"

export function CustomizePage({ onAddCombo }: { onAddCombo: () => void }) {
  const [packageType, setPackageType] = useState("Cake + Cupcakes")
  const [sent, setSent] = useState(false)
  useEffect(() => {
    if (!sent) return
    const timer = window.setTimeout(() => setSent(false), 2800)
    return () => window.clearTimeout(timer)
  }, [sent])
  return (
    <main className="page-main customize-page">
      <SectionTitle
        eyebrow="Made around your story"
        title="Create your dream cake"
        text="Share your ideas and we’ll turn them into something beautiful and delicious."
      />
      <div className="custom-layout">
        <aside>
          <img src="/assets/35564.png" alt="Custom cakes by EATS Ria" />
          <h3>Before you order</h3>
          <ul>
            <li>
              <Icon name="check" /> Allow 5–7 days for custom orders
            </li>
            <li>
              <Icon name="check" /> Final pricing depends on design
            </li>
            <li>
              <Icon name="check" /> We confirm every detail with you
            </li>
          </ul>
        </aside>
        <form
          className="custom-form"
          onSubmit={(e) => {
            e.preventDefault()
            setSent(true)
          }}
        >
          <div className="form-heading">
            <span>01</span>
            <div>
              <h3>Choose your package</h3>
              <p>Start with one cake or build a matching set.</p>
            </div>
          </div>
          <div className="choice-grid">
            {["Custom Cake", "Cake + Cupcakes", "Cake + Bento Cake", "Complete Party Package"].map(
              (x) => (
                <button
                  type="button"
                  className={packageType === x ? "active" : ""}
                  onClick={() => setPackageType(x)}
                  key={x}
                >
                  <Icon name="cake" />
                  <span>{x}</span>
                </button>
              ),
            )}
          </div>
          <div className="form-heading">
            <span>02</span>
            <div>
              <h3>Tell us the details</h3>
              <p>We’ll use these to prepare your initial quote.</p>
            </div>
          </div>
          <div className="field-grid">
            <label>
              Occasion
              <input required placeholder="Birthday, wedding, christening..." />
            </label>
            <label>
              Preferred date
              <input required type="date" />
            </label>
            <label>
              Flavor
              <select>
                <option>Vanilla chiffon</option>
                <option>Chocolate fudge</option>
                <option>Ube cream</option>
                <option>Red velvet</option>
              </select>
            </label>
            <label>
              Serving size
              <select>
                <option>8–12 guests</option>
                <option>15–20 guests</option>
                <option>25–30 guests</option>
              </select>
            </label>
            <label>
              Cake message
              <input placeholder="Happy birthday, Mia!" />
            </label>
            <label>
              Color theme
              <input placeholder="Blush pink and cream" />
            </label>
            <label className="full">
              Design or character
              <textarea
                rows={3}
                placeholder="Describe the design, theme, or special details you have in mind..."
              />
            </label>
            <label className="upload full">
              <Icon name="upload" />
              <span>
                Upload a reference image<small>PNG or JPG, up to 10 MB</small>
              </span>
              <input type="file" accept="image/png,image/jpeg" />
            </label>
          </div>
          <div className="form-submit">
            <div>
              <span>Selected package</span>
              <strong>{packageType}</strong>
            </div>
            <Button type="submit">
              Request a quote <Icon name="arrow" />
            </Button>
          </div>
          {sent && (
            <div className="success-message">
              <Icon name="check" />
              <div>
                <strong>Your request is ready!</strong>
                <p>We’ll contact you within one business day with your quote.</p>
              </div>
              <Button variant="ghost" onClick={onAddCombo}>
                Add sample combo to cart
              </Button>
            </div>
          )}
        </form>
      </div>
    </main>
  )
}
