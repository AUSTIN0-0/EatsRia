/* CAKECRAFT_REAL_SITE_DESIGN_UPDATE_V6: Testing React UI only */
/* CAKECRAFT_REAL_SITE_DESIGN_UPDATE_V3: local Testing React layout only */
// CAKECRAFT_REAL_SITE_CUSTOMER_PATCH_V1 — Testing-site frontend changes only.
// CAKECRAFT_DAY2_RUSH_FEE_PATCH: requires Testing SQL upgrade AND Testing backend deployment.
import { useState, useEffect } from "react"
import { hasDevelopmentAdminSession, developmentAdminProfile } from "./lib/developmentAdmin"
import {
  type AccountProfile,
  apiRequest,
  customerProfileFromUser,
  signOut,
  supabase,
  signUp,
  signIn,
} from "./lib/backend"
import {
  AuthRole,
  CartItem,
  CustomerProfile,
  FlavorImages,
  IngredientAvailability,
  Order,
  OrderNotification,
  Page,
  Product,
  ProfileSection,
  SavedAddress,
} from "./types"
import { cartSignature, readStoredArray, readStoredRecord } from "./utils/helpers"
import { defaultIngredientAvailability, products } from "./data/catalog"
import { Home } from "./pages/Home"
import { AboutPage } from "./pages/AboutPage"
import { GalleryPage } from "./pages/GalleryPage"
import { MenuPage } from "./pages/MenuPage"
import { CustomizePage } from "./pages/CustomizePage"
import { ProductPage } from "./pages/ProductPage"
import { ReviewsPage } from "./pages/ReviewsPage"
import { ReviewsDirectoryPage } from "./pages/ReviewsDirectoryPage"
import { TrackingPage } from "./pages/TrackingPage"
import { AccountPage } from "./pages/AccountPage"
import { CartPage } from "./pages/CartPage"
import { AdminDashboard } from "./admin/AdminDashboard"
import { Header } from "./components/Header"
import { Footer } from "./components/Footer"
import { Button, Icon } from "./components/ui"
import { AuthModal } from "./components/AuthModal"
import { Checkout } from "./components/Checkout"
import { Chatbot } from "./components/Chatbot"
import { ReceiptModal } from "./components/ReceiptModal"
import "./styles/cart.css"
import "./styles/ingredients.css"
import "./styles/flavor-images.css" // EATS_RIA_STEP25_FLAVOR_IMAGE_MANAGER
import "./styles/payment-qr.css"

export default function App() {
  const [page, setPageState] = useState<Page>("home")
  const [selected, setSelected] = useState<Product | null>(null)
  const [editingCartItem, setEditingCartItem] = useState<CartItem | null>(null)
  const [buyNowItems, setBuyNowItems] = useState<CartItem[] | null>(null)
  const [catalog, setCatalog] = useState<Product[]>(() => {
    const saved = readStoredArray<Product>("eats-ria-products", [])
    if (localStorage.getItem("eats-ria-products") !== null) return saved
    return products.map((product) => ({ ...product, available: true }))
  })
  const [ingredientAvailability, setIngredientAvailability] = useState<IngredientAvailability>(
    defaultIngredientAvailability,
  )
  const [flavorImages, setFlavorImages] = useState<FlavorImages>({})
  const [orders, setOrders] = useState<Order[]>(() => readStoredArray<Order>("eats-ria-orders", []))
  const [enabledCategories, setEnabledCategories] = useState<Record<string, boolean>>(() =>
    readStoredRecord("eats-ria-categories"),
  )
  // EATS_RIA_STEP23D_STRICT_ACCESS_FIX — never hydrate a logged-out cart.
  const [cart, setCart] = useState<CartItem[]>([])
  const [selectedCartIds, setSelectedCartIds] = useState<number[]>([])
  const [pendingDestination, setPendingDestination] = useState<Page | null>(null)
  const [pendingCheckout, setPendingCheckout] = useState(false)
  const [checkout, setCheckout] = useState(false)
  const [returnToCheckoutAfterAddressEdit, setReturnToCheckoutAfterAddressEdit] = useState(false)
  const [referenceUploadToken, setReferenceUploadToken] = useState(
    () => `${crypto.randomUUID()}${crypto.randomUUID()}`,
  )
  // Guest mode requires explicit opt-in after every page load.
  const [guestShopping, setGuestShopping] = useState(false)
  const [authMode, setAuthMode] = useState<"login" | "signup" | null>(() =>
    new URLSearchParams(window.location.search).has("reset-password") ? "login" : null,
  )
  const [passwordRecovery, setPasswordRecovery] = useState(() =>
    new URLSearchParams(window.location.search).has("reset-password"),
  )
  const [authRole, setAuthRole] = useState<AuthRole>("GUEST")
  const [authReady, setAuthReady] = useState(false)
  const [accountCartReady, setAccountCartReady] = useState(false)
  const [profileSection, setProfileSection] = useState<ProfileSection>("profile")
  const [profile, setProfile] = useState<CustomerProfile>(() => {
    try {
      const saved = localStorage.getItem("eats-ria-profile")
      return saved
        ? JSON.parse(saved)
        : {
            photo: "/assets/0e9c4.png",
            fullName: "Maria Santos",
            email: "maria@example.com",
            contact: "09171234567",
          }
    } catch {
      return {
        photo: "/assets/0e9c4.png",
        fullName: "Maria Santos",
        email: "maria@example.com",
        contact: "09171234567",
      }
    }
  })
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    readStoredArray<SavedAddress>("eats-ria-addresses", []),
  )
  const [paymentPreference, setPaymentPreference] = useState<Order["paymentMethod"]>(() => {
    const stored = localStorage.getItem("eats-ria-payment")
    return stored === ["B", "D", "O"].join("") || stored === "Metrobank Bank" + " Transfer"
      ? "Metrobank"
      : (stored as Order["paymentMethod"]) || "GCash"
  })
  const [notifications, setNotifications] = useState(true)
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null)
  const [cartPulse, setCartPulse] = useState(false)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<string | null>(null)
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null)
  const [notice, setNotice] = useState("")
  const [loading, setLoading] = useState(true)
  const adminAuthenticated = authRole === "ADMIN"
  const staffAuthenticated = authRole === "STAFF"
  const developmentAdminPreview =
    import.meta.env.MODE === "development" && hasDevelopmentAdminSession()
  const customerAuthenticated = authRole === "CUSTOMER"
  const canShop = authReady && (customerAuthenticated || guestShopping)
  const safeCatalog = Array.isArray(catalog)
    ? catalog
    : products.map((product) => ({ ...product, available: true }))
  const safeOrders = Array.isArray(orders) ? orders : []
  const safeCategories =
    enabledCategories && typeof enabledCategories === "object" && !Array.isArray(enabledCategories)
      ? enabledCategories
      : {}
  const customerOrders = safeOrders.filter(
    (order) => order.email?.toLowerCase() === profile.email.toLowerCase(),
  )
  const checkoutItems = buyNowItems ?? cart.filter((item) => selectedCartIds.includes(item.id))
  const applyAuthenticatedProfile = (authenticated: AccountProfile) => {
    setAccountCartReady(false)
    setCart([])
    setSelectedCartIds([])
    setBuyNowItems(null)
    setGuestShopping(false)
    sessionStorage.removeItem("eats-ria-guest-shopping")
    sessionStorage.removeItem("eats-ria-guest-cart")
    sessionStorage.removeItem("eats-ria-guest-selected-cart-items")
    setAuthRole(authenticated.role)
    setProfile((current) => ({
      ...current,
      email: authenticated.email,
      fullName: authenticated.fullName,
      contact: authenticated.contact,
      photo: authenticated.photo || current.photo,
    }))
  }
  const loadAuthenticatedData = async (authenticated: AccountProfile) => {
    applyAuthenticatedProfile(authenticated)
    if (authenticated.role === "ADMIN" || authenticated.role === "STAFF") {
      const result = await apiRequest<{ orders: Order[] }>("/orders")
      setOrders(result.orders)
      return
    }
    const result = await apiRequest<{
      addresses: SavedAddress[]
      cart: CartItem[]
      orders: Order[]
    }>("/account")
    setAddresses(result.addresses)
    setCart(result.cart)
    setSelectedCartIds(result.cart.map((item) => item.id))
    setOrders((current) => [
      ...current.filter(
        (order) => (order.email || "").toLowerCase() !== authenticated.email.toLowerCase(),
      ),
      ...result.orders,
    ])
    setAccountCartReady(true)
  }
  const hydrateSupabaseSession = async (user: Parameters<typeof customerProfileFromUser>[0]) => {
    const sessionProfile = customerProfileFromUser(user)
    let authenticated = sessionProfile
    let backendWarning = ""
    try {
      const result = await apiRequest<{ profile: AccountProfile }>("/auth/me")
      authenticated = result.profile
    } catch (error) {
      if (sessionProfile.role === "ADMIN" || sessionProfile.role === "STAFF") {
        await signOut()
        setAuthRole("GUEST")
        setAuthMode("login")
        setNotice("Administrative access could not be verified by the backend.")
        return
      }
      backendWarning =
        error instanceof Error ? error.message : "Backend data is temporarily unavailable."
    }
    if (
      (
        (user.app_metadata.role === "ADMIN") !== (authenticated.role === "ADMIN") ||
        (user.app_metadata.role === "STAFF") !== (authenticated.role === "STAFF") ||
        ((authenticated.role === "ADMIN" || authenticated.role === "STAFF") && !authenticated.active)
      )
    ) {
      await signOut()
      setAuthRole("GUEST")
      setAuthMode("login")
      setNotice("Administrator access could not be verified by the backend.")
      return
    }
    try {
      await loadAuthenticatedData(authenticated)
    } catch (error) {
      applyAuthenticatedProfile(authenticated)
      backendWarning =
        error instanceof Error ? error.message : "Backend data is temporarily unavailable."
    }
    if (authenticated.role === "STAFF") {
      recordStaffLogin(authenticated)
    }
    setAuthMode(null)
    setNotice(
      backendWarning
        ? `Signed in securely. Some backend data is unavailable: ${backendWarning}`
        : `Welcome to EATS Ria, ${authenticated.fullName.split(" ")[0] || "Customer"}!`,
    )
  }
  useEffect(() => {
    let active = true
    if (import.meta.env.MODE === "development" && hasDevelopmentAdminSession()) {
      applyAuthenticatedProfile(developmentAdminProfile)
      setAuthReady(true)
    } else {
      void supabase.auth
        .getSession()
        .then(async ({ data }) => {
          if (!active || !data.session) return
          await hydrateSupabaseSession(data.session.user)
        })
        .finally(() => {
          if (active) setAuthReady(true)
        })
    }
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (
        event === "SIGNED_OUT" &&
        !(import.meta.env.MODE === "development" && hasDevelopmentAdminSession())
      ) {
        setAuthRole("GUEST")
        setGuestShopping(false)
        setAccountCartReady(false)
        setCheckout(false)
        setPageState("home")
        setCart([])
        setSelectedCartIds([])
        setBuyNowItems(null)
        sessionStorage.removeItem("eats-ria-guest-shopping")
        sessionStorage.removeItem("eats-ria-guest-cart")
        sessionStorage.removeItem("eats-ria-guest-selected-cart-items")
      }
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true)
        setAuthMode("login")
      }
      if (
        (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") &&
        session?.user &&
        !(import.meta.env.MODE === "development" && hasDevelopmentAdminSession())
      ) {
        window.setTimeout(() => {
          if (active) void hydrateSupabaseSession(session.user)
        }, 0)
      }
    })
    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [])
  useEffect(
    () => localStorage.setItem("eats-ria-products", JSON.stringify(safeCatalog)),
    [safeCatalog],
  )
  useEffect(() => localStorage.setItem("eats-ria-orders", JSON.stringify(safeOrders)), [safeOrders])
  useEffect(
    () => localStorage.setItem("eats-ria-categories", JSON.stringify(safeCategories)),
    [safeCategories],
  )
  useEffect(() => localStorage.setItem("eats-ria-profile", JSON.stringify(profile)), [profile])
  useEffect(
    () => localStorage.setItem("eats-ria-addresses", JSON.stringify(addresses)),
    [addresses],
  )
  useEffect(() => localStorage.setItem("eats-ria-payment", paymentPreference), [paymentPreference])
  useEffect(() => {
    // Remove stale public cart leftovers from earlier builds once.
    localStorage.removeItem("eats-ria-cart")
    localStorage.removeItem("eats-ria-selected-cart-items")
    localStorage.removeItem("eats-ria-guest-shopping")
    sessionStorage.removeItem("eats-ria-guest-shopping")
    sessionStorage.removeItem("eats-ria-guest-cart")
    sessionStorage.removeItem("eats-ria-guest-selected-cart-items")
  }, [])
  // Guest cart remains in memory only; no stale cart after reload / signout.
  useEffect(() => {
    void apiRequest<{
      catalog: Product[]
      categories: Record<string, boolean>
      ingredientAvailability?: IngredientAvailability
      flavorImages?: FlavorImages
    }>("/store")
      .then((data) => {
        if (data.catalog.length) setCatalog(data.catalog)
        if (Object.keys(data.categories).length) setEnabledCategories(data.categories)
        if (data.ingredientAvailability) setIngredientAvailability(data.ingredientAvailability)
        if (data.flavorImages) setFlavorImages(data.flavorImages)
      })
      .catch(() => undefined)
  }, [])
  useEffect(() => {
    if (!customerAuthenticated || !accountCartReady) return
    const timer = window.setTimeout(() => {
      void apiRequest("/account/cart", {
        method: "PUT",
        body: JSON.stringify({ cart }),
      }).catch(() => undefined)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [cart, customerAuthenticated, accountCartReady])
  useEffect(() => {
    if (!customerAuthenticated) return
    const timer = window.setTimeout(() => {
      void apiRequest("/account/addresses", {
        method: "PUT",
        body: JSON.stringify({ addresses }),
      }).catch(() => undefined)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [addresses, customerAuthenticated])
  useEffect(() => {
    if (!adminAuthenticated || developmentAdminPreview) return
    const timer = window.setTimeout(() => {
      void apiRequest("/admin/store", {
        method: "PUT",
        body: JSON.stringify({
          catalog: safeCatalog,
          categories: safeCategories,
        }),
      }).catch(() => undefined)
    }, 500)
    return () => window.clearTimeout(timer)
  }, [safeCatalog, safeCategories, adminAuthenticated, developmentAdminPreview])
  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 3000)
    return () => window.clearTimeout(timer)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(""), 2800)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const guardAdminRoute = () => {
      const requestedAdmin =
        /^#\/admin(?:\/|$)/.test(window.location.hash) ||
        /\/admin(?:\/|$)/.test(window.location.pathname)
      const requestedStaff =
        /^#\/staff(?:\/|$)/.test(window.location.hash) ||
        /\/staff(?:\/|$)/.test(window.location.pathname)
      if (authReady && requestedAdmin && authRole !== "ADMIN") {
        if (authRole === "GUEST") {
          setAuthMode("login")
          setNotice("Log in with an authorized administrator account.")
        } else {
          setNotice("Access Denied. Admin privileges are required.")
        }
        setPageState("home")
        const safePath = window.location.pathname.replace(/\/admin\/?$/, "/")
        window.history.replaceState(null, "", safePath + window.location.search)
      }
      if (authReady && requestedStaff && authRole !== "STAFF") {
        if (authRole === "GUEST") {
          setAuthMode("login")
          setNotice("Log in with an authorized staff account.")
        } else {
          setNotice("Access Denied. Staff privileges are required.")
        }
        setPageState("home")
        const safePath = window.location.pathname.replace(/\/staff\/?$/, "/")
        window.history.replaceState(null, "", safePath + window.location.search)
      }
    }
    guardAdminRoute()
    window.addEventListener("hashchange", guardAdminRoute)
    return () => window.removeEventListener("hashchange", guardAdminRoute)
  }, [authReady, authRole])
  useEffect(() => {
    const syncSharedData = (event: StorageEvent) => {
      if (!event.newValue) return
      try {
        if (event.key === "eats-ria-orders") {
          setOrders((current) => {
            const parsed: unknown = JSON.parse(event.newValue!)
            return Array.isArray(parsed) && JSON.stringify(current) !== event.newValue
              ? (parsed as Order[])
              : current
          })
        }
        if (event.key === "eats-ria-products") {
          setCatalog((current) => {
            const parsed: unknown = JSON.parse(event.newValue!)
            return Array.isArray(parsed) && JSON.stringify(current) !== event.newValue
              ? (parsed as Product[])
              : current
          })
        }
        if (event.key === "eats-ria-categories") {
          setEnabledCategories((current) => {
            const parsed: unknown = JSON.parse(event.newValue!)
            return parsed &&
              typeof parsed === "object" &&
              !Array.isArray(parsed) &&
              JSON.stringify(current) !== event.newValue
              ? (parsed as Record<string, boolean>)
              : current
          })
        }
      } catch {
        // Ignore malformed legacy storage events and keep the current valid state.
      }
    }
    window.addEventListener("storage", syncSharedData)
    return () => window.removeEventListener("storage", syncSharedData)
  }, [])
  const setPage = (p: Page) => {
    setPageState(p)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const openCheckoutAddressSettings = () => {
    setProfileSection("addresses")
    setReturnToCheckoutAfterAddressEdit(true)
    if (customerAuthenticated) {
      setCheckout(false)
      setPage("account")
      return
    }
    setPendingDestination("account")
    setPendingCheckout(false)
    setAuthMode("login")
  }
  const openProduct = (product: Product, cartItem?: CartItem) => {
    setSelected(product)
    setEditingCartItem(cartItem || null)
    setPage("product")
  }
  const recordStaffLogin = (staffProfile: AccountProfile) => {
    if (staffProfile.role !== "STAFF") return
    const key = "eats-ria-audit-login:staff"
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, "1")
    void apiRequest("/auth/audit-event", {
      method: "POST",
      body: JSON.stringify({ event: "LOGIN" }),
    }).catch(() => {})
  }
  const logoutSession = async () => {
    let logoutIssue = ""
    if (authRole === "STAFF") {
      try {
        await apiRequest("/auth/audit-event", {
          method: "POST",
          body: JSON.stringify({ event: "LOGOUT" }),
        })
      } catch (error) {
        logoutIssue =
          error instanceof Error
            ? `Sign-out audit could not be recorded: ${error.message}`
            : "Sign-out audit could not be recorded."
      }
      Object.keys(sessionStorage)
        .filter((key) => key.startsWith("eats-ria-audit-login:"))
        .forEach((key) => sessionStorage.removeItem(key))
    }
    try {
      await signOut()
    } catch (error) {
      logoutIssue = [
        logoutIssue,
        error instanceof Error ? `Sign-out failed: ${error.message}` : "Sign-out failed.",
      ]
        .filter(Boolean)
        .join(" ")
    }
    localStorage.removeItem("eats-ria-remember")
    setAuthRole("GUEST")
    setGuestShopping(false)
    setAccountCartReady(false)
    setPageState("home")
    setCart([])
    setSelectedCartIds([])
    setBuyNowItems(null)
    setCheckout(false)
    sessionStorage.removeItem("eats-ria-guest-shopping")
    sessionStorage.removeItem("eats-ria-guest-cart")
    sessionStorage.removeItem("eats-ria-guest-selected-cart-items")
    setNotice(logoutIssue || "You have been logged out.")
  }
  const openReceipt = async (order: Order) => {
    setReceiptOrder(order)
    try {
      const result = await apiRequest<{ orders: Order[] }>("/orders")
      const refreshed = result.orders.find(
        (candidate) =>
          candidate.id === order.id && (!order.userId || candidate.userId === order.userId),
      )
      if (!refreshed) return
      setOrders((current) =>
        current.map((candidate) =>
          candidate.id === refreshed.id &&
          (!refreshed.userId || candidate.userId === refreshed.userId)
            ? refreshed
            : candidate,
        ),
      )
      setReceiptOrder(refreshed)
    } catch {
      // Keep the persisted order details visible if the secure preview refresh fails.
    }
  }
  const cancelCustomerOrder = async (orderId: string) => {
    if (orders.some((order) => order.id === orderId && order.isHistorical)) {
      setNotice("Historical orders are read-only.")
      setCancelTarget(null)
      return
    }
    if (cancellingOrderId) return
    setCancellingOrderId(orderId)
    try {
      const result = await apiRequest<{ order: Order }>(
        `/orders/${encodeURIComponent(orderId)}/cancel`,
        { method: "PATCH" },
      )
      setOrders((current) =>
        current.map((order) => (order.id === result.order.id ? result.order : order)),
      )
      setCancelTarget(null)
      setNotice("Your order has been cancelled successfully.")
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Cancellation could not be saved.")
      try {
        const result = await apiRequest<{ orders: Order[] }>("/orders")
        setOrders((current) => [
          ...current.filter(
            (order) =>
              !result.orders.some(
                (persisted) => persisted.id === order.id && persisted.userId === order.userId,
              ),
          ),
          ...result.orders,
        ])
      } catch {
        // No optimistic change was made, so the last confirmed state is safe.
      }
    } finally {
      setCancellingOrderId(null)
    }
  }
  const updateCart = (target: CartItem, quantity: number) =>
    quantity < 1
      ? setCart((current) =>
          current.filter((item) => cartSignature(item) !== cartSignature(target)),
        )
      : setCart((current) =>
          current.map((item) =>
            cartSignature(item) === cartSignature(target) ? { ...item, quantity } : item,
          ),
        )
  const add = (
    p: Product,
    flavor = "Vanilla",
    size = "6 inch",
    quantity = 1,
    options: Partial<CartItem> = {},
  ) => {
    if (!canShop) {
      setNotice("Log in or choose Continue as Guest before adding to your cart.")
      setAuthMode("login")
      return
    }
    setCart((c) => {
      const candidate: CartItem = {
        ...p,
        quantity,
        flavor,
        size,
        ...options,
      }
      const found = c.find((item) => cartSignature(item) === cartSignature(candidate))
      return found
        ? c.map((i) =>
            cartSignature(i) === cartSignature(candidate)
              ? { ...i, quantity: i.quantity + quantity }
              : i,
          )
        : [...c, candidate]
    })
    setSelectedCartIds((current) => [...new Set([...current, p.id])])
    setCartPulse(true)
    setTimeout(() => setCartPulse(false), 650)
    setNotice(`${p.name} added to your cart`)
  }
  const buyProductWithAccess = (product: Product) => {
    if (!canShop) {
      setNotice("Log in or choose Continue as Guest before buying.")
      setAuthMode("login")
      return
    }
    openProduct(product)
  }
  const pages = {
    home: (
      <Home
        products={safeCatalog}
        setPage={setPage}
        viewProduct={(product) => {
          openProduct(product)
        }}
        addToCart={add}
        buyProduct={buyProductWithAccess}
        customerAuthenticated={customerAuthenticated}
        requireLogin={(destination) => {
          setPendingDestination(destination)
          setAuthMode("login")
        }}
      />
    ),
    about: <AboutPage setPage={setPage} />,
    gallery: <GalleryPage products={safeCatalog} />,
    menu: (
      <MenuPage
        products={safeCatalog}
        enabledCategories={safeCategories}
        viewProduct={(product) => {
          openProduct(product)
        }}
        addToCart={add}
        buyProduct={buyProductWithAccess}
      />
    ),
    customize: (
      <CustomizePage
        onAddCombo={() => {
          const product = safeCatalog.find((item) => item.available !== false)
          if (product) add(product)
          else setNotice("No available products can be added right now.")
        }}
      />
    ),
    product: selected ? (
      <ProductPage
        product={selected}
        ingredientAvailability={ingredientAvailability}
        flavorImages={flavorImages}
        referenceUploadToken={referenceUploadToken}
        cartItem={editingCartItem || undefined}
        viewAllReviews={() => setPage("reviews")}
        relatedProducts={safeCatalog
          .filter((product) => product.id !== selected.id && product.category === selected.category)
          .slice(0, 4)}
        selectRelated={(product) => openProduct(product)}
        close={() => {
          setSelected(null)
          setEditingCartItem(null)
          setPage(editingCartItem ? "cart" : "menu")
        }}
        add={add}
        buy={(item) => {
          if (!canShop) {
            setNotice("Log in or choose Continue as Guest before buying.")
            setAuthMode("login")
            return
          }
          setBuyNowItems([item])
          setSelected(null)
          setEditingCartItem(null)
          if (customerAuthenticated || guestShopping) setCheckout(true)
          else {
            setPendingCheckout(true)
            setAuthMode("login")
          }
        }}
        updateItem={(updated) => {
          if (!canShop) {
            setNotice("Log in or choose Continue as Guest before updating your cart.")
            setAuthMode("login")
            return
          }
          setCart((current) =>
            current.map((item) =>
              editingCartItem && cartSignature(item) === cartSignature(editingCartItem)
                ? updated
                : item,
            ),
          )
          setSelected(null)
          setEditingCartItem(null)
          setPage("cart")
          setNotice("Cart updated successfully.")
        }}
      />
    ) : (
      <MenuPage
        products={safeCatalog}
        enabledCategories={safeCategories}
        viewProduct={openProduct}
        addToCart={add}
        buyProduct={buyProductWithAccess}
      />
    ),
    reviews: selected ? (
      <ReviewsPage
        product={selected}
        backToReviews={() => {
          setSelected(null)
          setEditingCartItem(null)
          setPage("reviews")
        }}
      />
    ) : (
      <ReviewsDirectoryPage
        products={safeCatalog}
        viewReviews={(product) => {
          setSelected(product)
          setEditingCartItem(null)
          setPage("reviews")
        }}
      />
    ),
    track: (
      <TrackingPage
        orders={customerOrders}
        activeOrderId={activeOrderId}
        customerAuthenticated={customerAuthenticated}
        requestCancel={setCancelTarget}
        onActiveOrderHandled={() => setActiveOrderId(null)}
      />
    ),
    account: (
      <AccountPage
        setPage={setPage}
        orders={customerOrders}
        setActiveOrder={setActiveOrderId}
        requestCancel={setCancelTarget}
        section={profileSection}
        setSection={setProfileSection}
        onReturnToCheckout={
          returnToCheckoutAfterAddressEdit
            ? () => {
                setCheckout(true)
                setReturnToCheckoutAfterAddressEdit(false)
              }
            : undefined
        }
        profile={profile}
        setProfile={setProfile}
        addresses={addresses}
        setAddresses={setAddresses}
        paymentPreference={paymentPreference}
        setPaymentPreference={setPaymentPreference}
        notifications={notifications}
        setNotifications={setNotifications}
        logout={() => {
          logoutSession()
          setPage("home")
        }}
        viewReceipt={(order) => void openReceipt(order)}
      />
    ),
    cart: (
      <CartPage
        items={canShop ? cart : []}
        canShop={canShop}
        requestAccess={() => setAuthMode("login")}
        update={updateCart}
        remove={(target) => {
          setCart((current) =>
            current.filter((item) => cartSignature(item) !== cartSignature(target)),
          )
        }}
        setPage={setPage}
        checkout={() => {
          if (customerAuthenticated || guestShopping) setCheckout(true)
          else {
            setPendingCheckout(true)
            setAuthMode("login")
          }
        }}
        editItem={(item) => openProduct(item, item)}
        selectedIds={selectedCartIds}
        setSelectedIds={setSelectedCartIds}
      />
    ),
  }
  if (adminAuthenticated || staffAuthenticated) {
    return (
      <AdminDashboard
        workspaceRole={adminAuthenticated ? "ADMIN" : "STAFF"}
        profileName={profile.fullName}
        profileEmail={profile.email}
        profilePhoto={profile.photo}
        profileContact={profile.contact}
        onProfileUpdated={(updated) =>
          setProfile((current) => ({
            ...current,
            fullName: updated.fullName,
            email: updated.email,
            photo: updated.photo,
            contact: updated.contact,
          }))
        }
        onLogout={() => {
          void logoutSession()
          window.history.replaceState(null, "", window.location.pathname + window.location.search)
          setPage("home")
        }}
        orders={safeOrders}
        setOrders={setOrders}
        catalog={safeCatalog}
        setCatalog={setCatalog}
        enabledCategories={safeCategories}
        setEnabledCategories={setEnabledCategories}
        ingredientAvailability={ingredientAvailability}
        setIngredientAvailability={setIngredientAvailability}
        flavorImages={flavorImages}
        setFlavorImages={setFlavorImages}
        developmentPreview={developmentAdminPreview}
      />
    )
  }
  return (
    <div className={canShop ? "app-shell" : "app-shell eatsria-shopping-locked"}>
      {loading && (
        <div className="page-loader">
          <img src="/assets/2a73f.png" alt="EATS Ria" />
          <blockquote>“WHEN THE TIME IS RIGHT, I THE LORD, WILL MAKE IT HAPPEN”</blockquote>
          <span>ISAIAH 60:22</span>
          <i></i>
        </div>
      )}
      <Header
        page={page}
        setPage={(destination) => {
          if (destination === "reviews") {
            setSelected(null)
            setEditingCartItem(null)
          }
          setPage(destination)
        }}
        cartCount={canShop ? cart.reduce((s, i) => s + i.quantity, 0) : 0}
        openCart={() => {
          if (!canShop) {
            setAuthMode("login")
            setNotice("Log in or choose Continue as Guest before accessing your cart.")
            return
          }
          setPage("cart")
        }}
        openAuth={setAuthMode}
        cartPulse={cartPulse}
        customerAuthenticated={customerAuthenticated}
        profileName={profile.fullName}
        onOpenOrder={(notification) => {
          setActiveOrderId(notification.orderId)
          setPage("track")
        }}
        openProfileSection={(section) => {
          setProfileSection(section)
          setPage("account")
        }}
        logout={() => {
          logoutSession()
          setPage("home")
          setNotice("You have been logged out.")
        }}
      />
      {pages[page]}
      <Footer setPage={setPage} />
      {notice && (
        <div className="toast">
          <Icon name="check" />
          {notice}
        </div>
      )}
      {authMode && (
        <AuthModal
          mode={authMode}
          recoveryMode={passwordRecovery}
          finishRecovery={() => {
            window.history.replaceState(null, "", window.location.pathname)
          }}
          continueAsGuest={() => {
            if (returnToCheckoutAfterAddressEdit) {
              setAuthMode(null)
              setPendingDestination(null)
              setReturnToCheckoutAfterAddressEdit(false)
              setNotice("Sign in to save or edit an address in your account.")
              return
            }
            const resumeCheckout = pendingCheckout
            setGuestShopping(true)
            setCart([])
            setSelectedCartIds([])
            sessionStorage.removeItem("eats-ria-guest-shopping")
            sessionStorage.removeItem("eats-ria-guest-cart")
            sessionStorage.removeItem("eats-ria-guest-selected-cart-items")
            setAuthMode(null)
            setPendingCheckout(false)
            setPendingDestination(null)
            if (resumeCheckout) {
              if (!buyNowItems) setPage("cart")
              setCheckout(true)
              setNotice("Guest checkout is ready. Your cart and customizations are preserved.")
            } else {
              setPage("menu")
              setNotice(
                "Guest shopping is active. You can browse, customize, and check out without an account.",
              )
            }
          }}
          close={() => {
            setAuthMode(null)
            setPasswordRecovery(false)
            if (returnToCheckoutAfterAddressEdit && !customerAuthenticated) {
              setPendingDestination(null)
              setReturnToCheckoutAfterAddressEdit(false)
            }
          }}
          switchMode={setAuthMode}
          onSignup={async (payload) => {
            await signUp(payload)
          }}
          onLogin={async (email, password, remember, loginRole) => {
            const result = await signIn(email, password, loginRole)
            const clearAddressCheckoutReturn = () => {
              if (!returnToCheckoutAfterAddressEdit) return
              setCheckout(false)
              setReturnToCheckoutAfterAddressEdit(false)
              setPendingDestination(null)
            }
            if (remember) localStorage.setItem("eats-ria-remember", "true")
            else localStorage.removeItem("eats-ria-remember")
            if ("localPreview" in result && result.localPreview) {
              clearAddressCheckoutReturn()
              applyAuthenticatedProfile(result.profile)
              setAuthMode(null)
              window.location.hash = "/admin"
              setNotice("Local admin preview only. Protected backend operations are disabled.")
              return
            }
            let backendWarning = "backendWarning" in result ? result.backendWarning : ""
            try {
              await loadAuthenticatedData(result.profile)
            } catch (error) {
              applyAuthenticatedProfile(result.profile)
              backendWarning =
                error instanceof Error ? error.message : "Backend data is temporarily unavailable."
            }
            if (result.profile.role === "STAFF") {
              recordStaffLogin(result.profile)
            }
            setAuthMode(null)
            if (result.profile.role === "ADMIN") {
              clearAddressCheckoutReturn()
              window.location.hash = "/admin"
              setNotice(
                backendWarning
                  ? `Administrator login successful. Some backend data is unavailable: ${backendWarning}`
                  : "Administrator login successful.",
              )
              return
            }
            if (result.profile.role === "STAFF") {
              clearAddressCheckoutReturn()
              window.location.hash = "/staff"
              setNotice(
                backendWarning
                  ? `Staff login successful. Some backend data is unavailable: ${backendWarning}`
                  : "Staff login successful.",
              )
              return
            }
            window.history.replaceState(null, "", window.location.pathname + window.location.search)
            const openingAddressSettings = returnToCheckoutAfterAddressEdit && pendingDestination === "account"
            setPage(pendingDestination || "home")
            setPendingDestination(null)
            if (openingAddressSettings) setCheckout(false)
            if (pendingCheckout) {
              if (!buyNowItems) setPage("cart")
              setCheckout(true)
              setPendingCheckout(false)
            }
            setNotice("Welcome Back to EATS Ria!")
          }}
        />
      )}
      {checkout && (
        <Checkout
          items={checkoutItems}
          profile={profile}
          openAddressSettings={openCheckoutAddressSettings}
          defaultAddress={addresses.find((address) => address.isDefault) ?? addresses[0]}
          preferredPayment={paymentPreference}
          guest={!customerAuthenticated}
          guestSubmissionEnabled={
            customerAuthenticated || import.meta.env.VITE_EATS_RIA_GUEST_CHECKOUT_TESTING === "true"
          }
          guestAccessToken={referenceUploadToken}
          close={() => {
            setCheckout(false)
            setBuyNowItems(null)
          }}
          complete={async (data) => {
            const nextNumber = `EATS-${String(
              safeOrders.reduce(
                (highest, order) => Math.max(highest, Number(order.id.split("-")[1]) || 0),
                0,
              ) + 1,
            ).padStart(4, "0")}`
            const orderDraft: Order = {
              id: nextNumber,
              ...data,
              date: new Date().toLocaleDateString(),
              items: checkoutItems,
              total:
                checkoutItems.reduce((sum, item) => sum + item.price * item.quantity, 0) +
                (data.orderType === "RUSH" ? 500 : 0),
              paymentStatus:
                data.paymentMethod === "COD/COP"
                  ? "COD/COP"
                  : data.paymentProofData
                    ? "FOR VERIFICATION"
                    : "PENDING",
              fulfillmentInfo: data.fulfillmentInfo || data.address,
              status:
                data.paymentMethod === "COD/COP"
                  ? "PENDING ADMIN CONFIRMATION"
                  : "PENDING PAYMENT VERIFICATION",
            }
            const endpoint = customerAuthenticated ? "/orders" : "/guest/orders"
            const result = await apiRequest<{
              order: Order
              guestAccessToken?: string
            }>(endpoint, {
              method: "POST",
              body: JSON.stringify(orderDraft),
            })
            const newOrder = result.order
            setReferenceUploadToken(`${crypto.randomUUID()}${crypto.randomUUID()}`)
            if (!customerAuthenticated && result.guestAccessToken) {
              sessionStorage.setItem(
                `eats-ria-guest-order:${newOrder.id.toUpperCase()}`,
                result.guestAccessToken,
              )
            }
            setOrders((current) => [newOrder, ...current])
            setProfile((current) => ({
              ...current,
              fullName: data.customerName,
              email: data.email,
              contact: data.contact,
            }))
            setActiveOrderId(newOrder.id)
            setReceiptOrder(newOrder)
            setCheckout(false)
            if (!buyNowItems)
              setCart((current) => current.filter((item) => !selectedCartIds.includes(item.id)))
            setBuyNowItems(null)
            setSelectedCartIds([])
            setNotice(`Order placed successfully. Your order number is ${newOrder.id}`)
            setPage("track")
          }}
        />
      )}
      {authReady && customerAuthenticated && <Chatbot products={safeCatalog} />}
      {receiptOrder && (
        <ReceiptModal
          order={safeOrders.find((order) => order.id === receiptOrder.id) || receiptOrder}
          close={() => setReceiptOrder(null)}
        />
      )}
      {cancelTarget && (
        <div className="overlay">
          <div className="confirmation-modal">
            <span>
              <Icon name="bag" />
            </span>
            <h2>Are you sure you want to cancel this order?</h2>
            <p>The order will remain in your history for reference.</p>
            <div>
              <Button
                disabled={cancellingOrderId === cancelTarget}
                onClick={() => void cancelCustomerOrder(cancelTarget)}
              >
                {cancellingOrderId === cancelTarget ? "Cancelling…" : "Cancel order"}
              </Button>
              <Button variant="secondary" onClick={() => setCancelTarget(null)}>
                Keep order
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
