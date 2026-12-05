import { useState, useEffect, useMemo } from "react"
import { Product } from "../types"
import { Icon } from "../components/ui"
import { ProductCard } from "../components/ProductCard"

export function MenuPage({
  products,
  enabledCategories,
  viewProduct,
  addToCart,
  buyProduct,
}: {
  products: Product[]
  enabledCategories: Record<string, boolean>
  viewProduct: (p: Product) => void
  addToCart: (p: Product) => void
  buyProduct: (p: Product) => void
}) {
  const [search, setSearch] = useState("")
  const [committedSearch, setCommittedSearch] = useState("")
  const [searchLoading, setSearchLoading] = useState(false)
  useEffect(() => {
    if (!search.trim()) {
      setCommittedSearch("")
      setSearchLoading(false)
      return
    }
    setSearchLoading(true)
    const timer = window.setTimeout(() => {
      setCommittedSearch(search.trim())
      setSearchLoading(false)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [search])
  const [category, setCategory] = useState("All")
  const [expanded, setExpanded] = useState<string[]>(["Celebration Cake"])
  const [mobileSidebar, setMobileSidebar] = useState(false)
  const categoryGroups = [
    {
      label: "Celebration Cake",
      symbol: "🎂",
      children: [
        ["Birthday Cake", "🎂"],
        ["Wedding Cake", "💒"],
        ["Christening Cake", "🎂"],
      ],
    },
    {
      label: "Customized Cake",
      symbol: "🎨",
      children: [
        ["Minimalist Cake", "🎂"],
        ["Number Cake", "🎂"],
        ["Money Cake", "🎂"],
      ],
    },
    { label: "Bento Cake", symbol: "🍰", value: "Bento" },
    { label: "Flavored Cake", symbol: "🍓", value: "Flavored" },
    { label: "Character Cake", symbol: "🎭", value: "Character" },
    { label: "Cupcakes", symbol: "🧁", value: "Cupcakes" },
  ]
  const shown = useMemo(
    () =>
      products.filter(
        (p) =>
          enabledCategories[p.category] !== false &&
          (category === "All" ||
            p.category === category ||
            (category === "Celebration Cake" &&
              ["Celebration", "Birthday Cake", "Wedding Cake", "Christening Cake"].includes(
                p.category,
              )) ||
            (category === "Customized Cake" &&
              ["Minimalist Cake", "Number Cake", "Money Cake"].includes(p.category))) &&
          `${p.name} ${p.category}`
            .toLocaleLowerCase()
            .includes(committedSearch.trim().toLocaleLowerCase()),
      ),
    [committedSearch, category, products, enabledCategories],
  )
  return (
    <main className="menu-page">
      <div className="menu-page-heading reveal-section">
        <div>
          <span className="eyebrow">Made fresh to order</span>
          <h1>The sweet menu</h1>
          <p>Find a favorite or choose a design to personalize for your celebration.</p>
        </div>
        <label className="search-field menu-search">
          <Icon name="search" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search birthday cake, cupcakes, bento..."
          />
          {searchLoading && (
            <span className="cakecraft-inline-loader" role="status" aria-label="Searching" />
          )}
        </label>
      </div>
      <button className="sidebar-mobile-trigger" onClick={() => setMobileSidebar(true)}>
        <Icon name="menu" /> Cake categories
      </button>
      <div className="menu-catalog">
        {mobileSidebar && (
          <button
            className="sidebar-scrim"
            aria-label="Close categories"
            onClick={() => setMobileSidebar(false)}
          />
        )}
        <aside className={`menu-sidebar ${mobileSidebar ? "open" : ""}`}>
          <div className="sidebar-title">
            <div>
              <span>Browse by</span>
              <h2>Cake categories</h2>
            </div>
            <button className="sidebar-close" onClick={() => setMobileSidebar(false)}>
              <Icon name="close" />
            </button>
          </div>
          <nav className="category-nav">
            {categoryGroups
              .filter((group) =>
                group.children
                  ? group.children.some(([child]) => enabledCategories[child] !== false)
                  : enabledCategories[group.value || ""] !== false,
              )
              .map((group) => {
                const isOpen = expanded.includes(group.label)
                return (
                  <div className="category-group" key={group.label}>
                    <button
                      className={
                        category === (group.value || group.label) ||
                        group.children?.some(([child]) => child === category)
                          ? "active"
                          : ""
                      }
                      onClick={() => {
                        setCategory(group.value || group.label)
                        if (group.children)
                          setExpanded(
                            isOpen
                              ? expanded.filter((x) => x !== group.label)
                              : [...expanded, group.label],
                          )
                      }}
                    >
                      <b className="category-symbol">{group.symbol}</b>
                      <span>{group.label}</span>
                      {group.children && (
                        <i className={isOpen ? "open" : ""}>
                          <Icon name="arrow" />
                        </i>
                      )}
                    </button>
                    {group.children && (
                      <div className={`subcategory-list ${isOpen ? "open" : ""}`}>
                        {group.children
                          .filter(([child]) => enabledCategories[child] !== false)
                          .map(([child, symbol]) => (
                            <button
                              className={category === child ? "active" : ""}
                              key={child}
                              onClick={() => setCategory(child)}
                            >
                              <b className="category-symbol">{symbol}</b>
                              {child}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )
              })}
          </nav>
        </aside>
        <section className="menu-products reveal-section">
          <div className="menu-results-head">
            <div>
              <span aria-live="polite">
                {searchLoading ? "Searching cakes…" : `Showing ${shown.length} creations`}
              </span>
              <h2>{category === "All" ? "All cakes & pastries" : category}</h2>
            </div>
            {category !== "All" && <button onClick={() => setCategory("All")}>Clear filter</button>}
          </div>
          {searchLoading ? (
            <div className="cakecraft-search-loading" role="status" aria-live="polite">
              <span className="cakecraft-inline-loader" /> Searching for sweets…
            </div>
          ) : (
            <div className="product-grid menu-grid">
              {shown.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onView={() => viewProduct(p)}
                  onAdd={() => viewProduct(p)}
                  onBuy={() => buyProduct(p)}
                />
              ))}
            </div>
          )}
          {!searchLoading && shown.length === 0 && (
            <div className="empty-state">
              <Icon name="search" />
              <h3>No sweets found</h3>
              <p>Try another product name or category.</p>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
