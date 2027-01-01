import { useState, useEffect } from "react"
import { type AccountProfile, apiRequest } from "../lib/backend"
import {
  CartItem,
  FlavorImages,
  IconName,
  IngredientAvailability,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
} from "../types"
import { contactErrorMessage, isValidContact, readStoredArray } from "../utils/helpers"

export type AdminDashboardProps = {
  onLogout: () => void
  onProfileUpdated?: (profile: { fullName: string; email: string; photo: string; contact: string }) => void
  workspaceRole?: "ADMIN" | "STAFF"
  profileName?: string
  profileEmail?: string
  profilePhoto?: string
  profileContact?: string
  orders: Order[]
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>
  catalog: Product[]
  setCatalog: React.Dispatch<React.SetStateAction<Product[]>>
  enabledCategories: Record<string, boolean>
  setEnabledCategories: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  ingredientAvailability: IngredientAvailability
  setIngredientAvailability: React.Dispatch<React.SetStateAction<IngredientAvailability>>
  flavorImages: FlavorImages
  setFlavorImages: React.Dispatch<React.SetStateAction<FlavorImages>>
  developmentPreview: boolean
}

export function useAdminDashboard({
  onLogout,
  onProfileUpdated,
  workspaceRole = "ADMIN",
  profileName = workspaceRole === "STAFF" ? "Staff Account" : "Admin Ria",
  profileEmail = "",
  profilePhoto = "",
  profileContact = "",
  orders,
  setOrders,
  catalog,
  setCatalog,
  enabledCategories,
  setEnabledCategories,
  ingredientAvailability,
  setIngredientAvailability,
  flavorImages,
  setFlavorImages,
  developmentPreview,
}: AdminDashboardProps) {
  const sectionRoutes: Record<string, string> = {
    dashboard: "Business and Sales Analytics",
    analytics: "Business and Sales Analytics",
    products: "Products",
    categories: "Categories",
    orders: "Orders",
    "order-status": "Order Status",
    customers: "Customer Management",
    "payment-support": "Payment Support",
    reviews: "Reviews",
    payments: "Payments",
    settings: "System Administrator",
    "account-settings": "Account Settings",
  }
  const routeForSection: Record<string, string> = Object.fromEntries(
    Object.entries(sectionRoutes).map(([route, label]) => [label, route]),
  )
  const sectionFromLocation = () => {
    const hashMatch = window.location.hash.match(/^#\/admin(?:\/([^/?#]+))?/)
    const pathMatch = window.location.pathname.match(/\/admin(?:\/([^/?#]+))?\/?$/)
    const route = hashMatch?.[1] || pathMatch?.[1] || "dashboard"
    const resolved = sectionRoutes[route] || "Dashboard"
    if (workspaceRole === "STAFF") {
      if (["Orders", "Order Status", "Payments", "Products", "Categories", "Account Settings"].includes(resolved)) {
        return resolved
      }
      return "Orders"
    }
    return resolved
  }
  const [section, setSection] = useState(sectionFromLocation)
  const [analyticsRange, setAnalyticsRange] = useState<"today" | "week" | "month" | "year" | "custom">("month")
  const [analyticsStart, setAnalyticsStart] = useState("")
  const [analyticsEnd, setAnalyticsEnd] = useState("")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [openNavGroups, setOpenNavGroups] = useState<Record<string, boolean>>({
    "BUSINESS ANALYTICS": true,
    OPERATIONS: true,
    "CUSTOMER MANAGEMENT": true,
    "SYSTEM ADMINISTRATION": true,
  })
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [orderSearch, setOrderSearch] = useState("")
  const [orderFilter, setOrderFilter] = useState("ALL")
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [orderDraft, setOrderDraft] = useState<Order | null>(null)
  const [weeklyReportOpen, setWeeklyReportOpen] = useState(false)
  const [addOrderOpen, setAddOrderOpen] = useState(false)
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<string | null>(null)
  const [deleteCustomerTarget, setDeleteCustomerTarget] = useState<string | null>(null)
  const [deletedCustomers, setDeletedCustomers] = useState<string[]>(() =>
    readStoredArray<string>("eats-ria-deleted-customers", []),
  )
  const [settingsSaved, setSettingsSaved] = useState(false)
  const [settingsError, setSettingsError] = useState("")
  const [staffAccounts, setStaffAccounts] = useState<AccountProfile[]>([])
  const [staffLoading, setStaffLoading] = useState(false)
  const [staffError, setStaffError] = useState("")
  const [auditRecords, setAuditRecords] = useState<
    {
      event: string
      email: string
      fullName: string
      role: string
      targetUserId?: string
      targetEmail?: string
      targetName?: string
      targetStatus?: "ACTIVE" | "DISABLED" | "DELETED"
      timestamp: string
    }[]
  >([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [customers, setCustomers] = useState<AccountProfile[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<AccountProfile | null>(null)
  const [manualOrderError, setManualOrderError] = useState("")
  const [manualOrderSaving, setManualOrderSaving] = useState(false)
  const [adminNotice, setAdminNotice] = useState("")
  const [adminOrderError, setAdminOrderError] = useState("")
  const [completingOrderId, setCompletingOrderId] = useState<string | null>(null)
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null)
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null)
  const [addProductOpen, setAddProductOpen] = useState(false)
  const [productSaving, setProductSaving] = useState(false)
  const [productError, setProductError] = useState("")
  const [ingredientDraft, setIngredientDraft] =
    useState<IngredientAvailability>(ingredientAvailability)
  const [ingredientSaving, setIngredientSaving] = useState(false)
  const [ingredientError, setIngredientError] = useState("")
  const [ingredientNotice, setIngredientNotice] = useState("")
  useEffect(() => setIngredientDraft(ingredientAvailability), [ingredientAvailability])
  // STEP25: admin-only image updates use the existing authenticated API request.
  // No browser-side service-role key, no direct Storage write permissions.
  const [flavorImageSaving, setFlavorImageSaving] = useState<string | null>(null)
  const [flavorImageError, setFlavorImageError] = useState("")
  const [flavorImageNotice, setFlavorImageNotice] = useState("")
  const uploadFlavorImage = async (flavorName: string, file: File) => {
    if (developmentPreview) {
      setFlavorImageError("Sign in with the real Testing admin account to upload images.")
      return
    }
    if (
      !["image/png", "image/jpeg"].includes(file.type) ||
      file.size < 1 ||
      file.size > 2 * 1024 * 1024
    ) {
      setFlavorImageError("Choose a JPG or PNG image up to 2 MB.")
      return
    }
    setFlavorImageSaving(flavorName)
    setFlavorImageError("")
    setFlavorImageNotice("")
    try {
      const imageData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error("Could not read the image."))
        reader.onerror = () => reject(new Error("Could not read the image."))
        reader.readAsDataURL(file)
      })
      const result = await apiRequest<{ flavorImages: FlavorImages }>(
        `/admin/flavor-images/${encodeURIComponent(flavorName)}`,
        { method: "PUT", body: JSON.stringify({ imageData }) },
      )
      setFlavorImages(result.flavorImages)
      setFlavorImageNotice(
        `${flavorName} image saved to Testing. Customers can see it after refresh.`,
      )
    } catch (error) {
      setFlavorImageError(error instanceof Error ? error.message : "Upload failed.")
    } finally {
      setFlavorImageSaving(null)
    }
  }
  const removeFlavorImage = async (flavorName: string) => {
    if (developmentPreview) {
      setFlavorImageError("Sign in with the real Testing admin account to remove images.")
      return
    }
    setFlavorImageSaving(flavorName)
    setFlavorImageError("")
    setFlavorImageNotice("")
    try {
      const result = await apiRequest<{ flavorImages: FlavorImages }>(
        `/admin/flavor-images/${encodeURIComponent(flavorName)}`,
        { method: "DELETE" },
      )
      setFlavorImages(result.flavorImages)
      setFlavorImageNotice(`${flavorName} image removed. Default picture restored.`)
    } catch (error) {
      setFlavorImageError(error instanceof Error ? error.message : "Image removal failed.")
    } finally {
      setFlavorImageSaving(null)
    }
  }
  const saveIngredientAvailability = async () => {
    if (developmentPreview) {
      setIngredientError("A verified Testing admin session is required to save options.")
      return
    }
    if (
      !Object.values(ingredientDraft.flavors).some(Boolean) ||
      !Object.values(ingredientDraft.frostings).some(Boolean)
    ) {
      setIngredientError("Keep at least one flavor and one frosting available.")
      return
    }
    setIngredientError("")
    setIngredientNotice("")
    setIngredientSaving(true)
    try {
      const result = await apiRequest<{ ingredientAvailability: IngredientAvailability }>(
        "/admin/options/availability",
        { method: "PUT", body: JSON.stringify(ingredientDraft) },
      )
      setIngredientAvailability(result.ingredientAvailability)
      setIngredientNotice(
        "Availability saved to Testing. Customers will see updated choices after refresh.",
      )
    } catch (error) {
      setIngredientError(error instanceof Error ? error.message : "Options could not be saved.")
    } finally {
      setIngredientSaving(false)
    }
  }
  const [backendUnavailable, setBackendUnavailable] = useState("")
  const [adminReviews, setAdminReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [reviewsError, setReviewsError] = useState("")
  const [reviewSearch, setReviewSearch] = useState("")
  const [reviewRating, setReviewRating] = useState("ALL")
  const [selectedAdminReview, setSelectedAdminReview] = useState<Review | null>(null)
  const [deleteReviewTarget, setDeleteReviewTarget] = useState<Review | null>(null)
  const [paymentReceiptOrder, setPaymentReceiptOrder] = useState<Order | null>(null)
  const [paymentReceiptUrl, setPaymentReceiptUrl] = useState("")
  const [paymentReceiptLoading, setPaymentReceiptLoading] = useState(false)
  const [paymentReceiptError, setPaymentReceiptError] = useState("")
  const [paymentReceiptExpiresAt, setPaymentReceiptExpiresAt] = useState<number | null>(null)
  const [productDraft, setProductDraft] = useState({
    name: "",
    category: "",
    newCategory: "",
    description: "",
    price: "",
    flavors: "",
    stock: "",
    image: "",
    available: true,
  })
  const [adminSettings, setAdminSettings] = useState(() => {
    const defaults = {
      businessName: "EATS Ria",
      contact: "09177135623",
      email: "hello@eatsria.ph",
      address: "Pateros, Metro Manila",
      description: "Home-based cakes and pastries, freshly baked with creamy frosting.",
      gcash: "09177135623",
      metrobank: "Account details pending — update before accepting transfers",
      maribank: "15147236084",
      gcashQrPath: "",
      metrobankQrPath: "",
      maribankQrPath: "",
      cod: true,
      paterosDelivery: true,
      couriers: "EATS Ria Delivery, Grab, inDrive, Lalamove, JoyRide",
      deliveryNotes: "Book your own courier; client shoulders the fee. Recommended vehicle: Car.",
      cancellation: "Allowed while ORDER CONFIRMED or PREPARING",
      processing: "Custom orders require 5–7 days.",
      adminName: "Admin Ria",
      adminEmail: "admin@eatsria.ph",
      orderNotifications: true,
      paymentNotifications: true,
      customerUpdates: true,
      adminPhoto: "",
      websiteLogo: "/assets/2a73f.png",
      businessCoverPhoto: "",
    }
    try {
      const saved = localStorage.getItem("eats-ria-admin-settings")
      if (!saved) return defaults
      const parsed: unknown = JSON.parse(saved)
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? { ...defaults, ...parsed }
        : defaults
    } catch {
      return defaults
    }
  })
  const navigateAdmin = (nextSection: string) => {
    setSection(nextSection)
    const route = routeForSection[nextSection] || "dashboard"
    const nextHash = route === "dashboard" ? "/admin" : `/admin/${route}`
    if (window.location.hash !== `#${nextHash}`) window.history.pushState(null, "", `#${nextHash}`)
  }
  useEffect(() => {
    const syncSection = () => setSection(sectionFromLocation())
    window.addEventListener("hashchange", syncSection)
    return () => window.removeEventListener("hashchange", syncSection)
  }, [])
  useEffect(
    () => localStorage.setItem("eats-ria-deleted-customers", JSON.stringify(deletedCustomers)),
    [deletedCustomers],
  )
  useEffect(() => {
    if (!settingsSaved) return
    const timer = window.setTimeout(() => setSettingsSaved(false), 2800)
    return () => window.clearTimeout(timer)
  }, [settingsSaved])
  useEffect(() => {
    if (developmentPreview || section !== "System Administrator") return
    setStaffLoading(true)
    setAuditLoading(true)
    void Promise.all([
      apiRequest<{ staff: AccountProfile[] }>("/admin/staff"),
      apiRequest<{ records: typeof auditRecords }>("/admin/audit-log"),
    ])
      .then(([staffResult, auditResult]) => {
        setStaffAccounts(staffResult.staff)
        setAuditRecords(auditResult.records)
        setStaffError("")
      })
      .catch((error) => {
        setStaffError(
          error instanceof Error ? error.message : "Staff administration could not be loaded.",
        )
      })
      .finally(() => {
        setStaffLoading(false)
        setAuditLoading(false)
      })
  }, [developmentPreview, section])
  const [manualOrder, setManualOrder] = useState({
    customerName: "",
    email: "",
    contact: "",
    productId: catalog[0]?.id || 1,
    category: catalog[0]?.category || "Birthday Cake",
    size: "6 inch",
    flavor: "Vanilla",
    frosting: "Creamy Frosting",
    design: "Standard",
    message: "",
    colors: "",
    theme: "",
    specialInstructions: "",
    referenceName: "",
    customizationFee: 0,
    quantity: 1,
    total: catalog[0]?.price || 0,
    fulfillment: "Delivery" as Order["fulfillment"],
    courier: "Grab" as Order["courier"],
    preferredDate: "",
    preferredTime: "",
    fulfillmentInfo: "",
    paymentMethod: "GCash" as Order["paymentMethod"],
    paymentStatus: "PENDING" as PaymentStatus,
    status: "PENDING PAYMENT VERIFICATION" as OrderStatus,
    notes: "",
  })
  const [manualItems, setManualItems] = useState<CartItem[]>([])
  const adminGroups: [string, [string, IconName][]][] = workspaceRole === "STAFF"
    ? [
        ["PRODUCT & CATEGORY MANAGEMENT", [
          ["Products", "cake"],
          ["Categories", "sparkle"],
        ]],
        ["ORDER & PAYMENT MANAGEMENT", [
          ["Orders", "bag"],
          ["Payments", "check"],
        ]],
        ["ACCOUNT", [
          ["Account Settings", "user"],
        ]],
      ]
    : [
        ["", [["Business and Sales Analytics", "chart"]]],
        ["", [["Customer Management", "user"]]],
      ["PAYMENT & CUSTOMER SUPPORT", [["Payment Support", "message"]]],
        ["", [["System Administrator", "user"]]],
      ]
  const adminSections = adminGroups.flatMap(([, items]) => items)
  useEffect(() => {
    if (developmentPreview) {
      setBackendUnavailable(
        "Protected backend operations are disabled until a verified Supabase administrator signs in.",
      )
      setReviewsLoading(false)
      return
    }
    if (workspaceRole === "ADMIN") {
      void apiRequest<{ customers: AccountProfile[] }>("/admin/customers")
        .then((result) =>
          setCustomers(result.customers.filter((customer) => customer.role === "CUSTOMER")),
        )
        .catch((error) =>
          setBackendUnavailable(
            error instanceof Error ? error.message : "The backend could not be reached.",
          ),
        )
    }
    void apiRequest<{ business: Record<string, string | boolean> }>("/store")
      .then((result) => {
        if (result.business && Object.keys(result.business).length) {
          setAdminSettings((current) => ({
            ...current,
            ...result.business,
          }))
        }
      })
      .catch((error) =>
        setBackendUnavailable(
          error instanceof Error ? error.message : "The backend could not be reached.",
        ),
      )
  }, [developmentPreview, workspaceRole])
  useEffect(() => {
    if (developmentPreview || section !== "Reviews") return
    const loadAdminReviews = () => {
      setReviewsLoading(true)
      void apiRequest<{ reviews: Review[] }>("/admin/reviews")
        .then((result) => {
          setAdminReviews(result.reviews)
          setReviewsError("")
        })
        .catch((error) =>
          setReviewsError(error instanceof Error ? error.message : "Reviews could not be loaded."),
        )
        .finally(() => setReviewsLoading(false))
    }
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === "eats-ria-reviews-updated") loadAdminReviews()
    }
    loadAdminReviews()
    window.addEventListener("focus", loadAdminReviews)
    window.addEventListener("storage", refreshFromStorage)
    return () => {
      window.removeEventListener("focus", loadAdminReviews)
      window.removeEventListener("storage", refreshFromStorage)
    }
  }, [developmentPreview, section])
  useEffect(() => {
    if (!adminNotice) return
    const timer = window.setTimeout(() => setAdminNotice(""), 2800)
    return () => window.clearTimeout(timer)
  }, [adminNotice])
  useEffect(() => {
    if (!paymentReceiptExpiresAt) return
    const timer = window.setTimeout(
      () => {
        setPaymentReceiptUrl("")
        setPaymentReceiptExpiresAt(null)
        setPaymentReceiptError(
          "The secure link expired. Generate a new link to view the payment receipt.",
        )
      },
      Math.max(0, paymentReceiptExpiresAt - Date.now()),
    )
    return () => window.clearTimeout(timer)
  }, [paymentReceiptExpiresAt])
  const completedOrders = orders.filter((order) => order.status === "COMPLETED")
  const cancelledOrders = orders.filter((order) => order.status === "CANCELLED")
  const pendingOrders = orders.filter((order) => !["COMPLETED", "CANCELLED"].includes(order.status))
  const totalSales = completedOrders.reduce((sum, order) => sum + order.total, 0)
  const orderDate = (order: Order) => {
    const raw = order.createdAt || order.date
    const parsed = new Date(raw)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }
  const now = new Date()
  now.setHours(23, 59, 59, 999)
  let analyticsStartDate: Date
  let analyticsEndDate = new Date(now)
  if (analyticsRange === "today") {
    analyticsStartDate = new Date(now)
    analyticsStartDate.setHours(0, 0, 0, 0)
  } else if (analyticsRange === "week") {
    analyticsStartDate = new Date(now)
    analyticsStartDate.setHours(0, 0, 0, 0)
    analyticsStartDate.setDate(analyticsStartDate.getDate() - 6)
  } else if (analyticsRange === "year") {
    analyticsStartDate = new Date(now.getFullYear(), 0, 1)
  } else if (analyticsRange === "custom" && analyticsStart && analyticsEnd) {
    analyticsStartDate = new Date(`${analyticsStart}T00:00:00`)
    analyticsEndDate = new Date(`${analyticsEnd}T23:59:59`)
  } else {
    analyticsStartDate = new Date(now.getFullYear(), now.getMonth(), 1)
  }
  const analyticsOrders = orders.filter((order) => {
    const date = orderDate(order)
    return date !== null && date >= analyticsStartDate && date <= analyticsEndDate
  })
  const analyticsCompleted = analyticsOrders.filter((order) => order.status === "COMPLETED")
  const analyticsCancelled = analyticsOrders.filter((order) => order.status === "CANCELLED")
  const analyticsPending = analyticsOrders.filter(
    (order) => !["COMPLETED", "CANCELLED"].includes(order.status),
  )
  const analyticsSales = analyticsCompleted.reduce((sum, order) => sum + order.total, 0)
  const averageOrderValue =
    analyticsCompleted.length > 0 ? analyticsSales / analyticsCompleted.length : 0
  const analyticsCustomerCount = new Set(
    analyticsOrders.map((order) => (order.email || "").toLowerCase() || order.userId || order.id),
  ).size
  const bucketCount =
    analyticsRange === "year"
      ? 12
      : Math.max(1, Math.min(31, Math.ceil(
          (analyticsEndDate.getTime() - analyticsStartDate.getTime()) / 86400000,
        ) + 1))
  const salesTrend = Array.from({ length: bucketCount }, (_, index) => {
    const bucketDate = new Date(analyticsStartDate)
    if (analyticsRange === "year") {
      bucketDate.setMonth(index, 1)
      bucketDate.setHours(0, 0, 0, 0)
      const total = analyticsCompleted
        .filter((order) => {
          const date = orderDate(order)
          return date !== null &&
            date.getFullYear() === bucketDate.getFullYear() &&
            date.getMonth() === bucketDate.getMonth()
        })
        .reduce((sum, order) => sum + order.total, 0)
      return { label: bucketDate.toLocaleDateString(undefined, { month: "short" }), total }
    }
    bucketDate.setDate(analyticsStartDate.getDate() + index)
    bucketDate.setHours(0, 0, 0, 0)
    const total = analyticsCompleted
      .filter((order) => {
        const date = orderDate(order)
        return date !== null && date.toDateString() === bucketDate.toDateString()
      })
      .reduce((sum, order) => sum + order.total, 0)
    return {
      label: bucketDate.toLocaleDateString(undefined,
        bucketCount <= 7 ? { weekday: "short" } : { month: "short", day: "numeric" }),
      total,
    }
  })
  const analyticsProductSales = catalog.map((product) => {
    const quantity = analyticsOrders
      .flatMap((order) => order.items)
      .filter((item) => item.id === product.id)
      .reduce((sum, item) => sum + item.quantity, 0)
    const sales = analyticsCompleted
      .flatMap((order) => order.items)
      .filter((item) => item.id === product.id)
      .reduce((sum, item) => sum + item.quantity * item.price, 0)
    return { name: product.name, quantity, sales, category: product.category }
  }).sort((a, b) => b.sales - a.sales)
  const analyticsBestProduct = analyticsProductSales.find((item) => item.quantity > 0) || null
  const analyticsCategorySales = [...new Set(catalog.map((product) => product.category))]
    .map((category) => ({
      category,
      quantity: analyticsOrders.flatMap((order) => order.items)
        .filter((item) => catalog.find((product) => product.id === item.id)?.category === category)
        .reduce((sum, item) => sum + item.quantity, 0),
      sales: analyticsCompleted.flatMap((order) => order.items)
        .filter((item) => catalog.find((product) => product.id === item.id)?.category === category)
        .reduce((sum, item) => sum + item.quantity * item.price, 0),
    }))
    .sort((a, b) => b.sales - a.sales)
  const analyticsStatusDistribution = [
    ["Completed", analyticsCompleted.length],
    ["Pending", analyticsPending.length],
    ["Cancelled", analyticsCancelled.length],
  ] as [string, number][]
  const analyticsPaymentDistribution = (["GCash", "Metrobank", "Maribank", "COD/COP"] as const)
    .map((method) => ({
      method,
      count: analyticsOrders.filter((order) => order.paymentMethod === method).length,
    }))
  const filteredOrders = orders.filter(
    (order) =>
      (orderFilter === "ALL" ||
        (orderFilter === "REFUND_REQUESTED"
          ? order.refundRequest?.status === "PENDING"
          : order.status === orderFilter)) &&
      `${order.id} ${order.customerName} ${order.items.map((item) => item.name).join(" ")}`
        .toLowerCase()
        .includes(orderSearch.toLowerCase()),
  )
  const confirmedSelectedOrder = orders.find((order) => order.id === selectedOrderId)
  const selectedOrder = orderDraft?.id === selectedOrderId ? orderDraft : confirmedSelectedOrder
  const viewPaymentReceipt = async (order: Order) => {
    if (order.isHistorical) {
      setPaymentReceiptOrder(order)
      setPaymentReceiptUrl("")
      setPaymentReceiptLoading(false)
      setPaymentReceiptError(
        "Historical receipts require a separately verified private-storage integration.",
      )
      return
    }
    setPaymentReceiptOrder(order)
    setPaymentReceiptUrl("")
    setPaymentReceiptError("")
    setPaymentReceiptLoading(false)
    setPaymentReceiptExpiresAt(null)
    if (!order.userId || !order.paymentProofPath) {
      setPaymentReceiptError("No payment receipt uploaded.")
      return
    }
    setPaymentReceiptLoading(true)
    try {
      const result = await apiRequest<{
        paymentProofUrl: string
        expiresIn: number
      }>(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}/payment-proof`,
      )
      if (!result.paymentProofUrl) {
        throw new Error("The payment receipt could not be opened.")
      }
      setPaymentReceiptUrl(result.paymentProofUrl)
      setPaymentReceiptExpiresAt(Date.now() + Math.max(1, result.expiresIn || 300) * 1000)
    } catch (error) {
      setPaymentReceiptError(
        error instanceof Error ? error.message : "The payment receipt could not be opened.",
      )
    } finally {
      setPaymentReceiptLoading(false)
    }
  }
  const closePaymentReceipt = () => {
    setPaymentReceiptOrder(null)
    setPaymentReceiptUrl("")
    setPaymentReceiptError("")
    setPaymentReceiptLoading(false)
    setPaymentReceiptExpiresAt(null)
  }
  const [verifiedDepositInput, setVerifiedDepositInput] = useState("")
  const isAwaitingApproval = (order: Order) =>
    order.status === "PENDING PAYMENT VERIFICATION" || order.status === "PENDING ADMIN CONFIRMATION"
  const confirmPendingOrder = async (order: Order) => {
    if (order.isHistorical) {
      setAdminOrderError("Historical orders are read-only.")
      return
    }
    if (!order.userId || !isAwaitingApproval(order) || updatingOrderId) return
    const amount = order.paymentMethod === "COD/COP" ? 0 : Number(verifiedDepositInput)
    if (
      order.paymentMethod !== "COD/COP" &&
      (!verifiedDepositInput.trim() ||
        !Number.isFinite(amount) ||
        amount < 0.01)
    ) {
      setAdminOrderError(
        "Enter the verified amount received (at least ₱0.01).",
      )
      return
    }
    setUpdatingOrderId(order.id)
    setAdminOrderError("")
    try {
      const result = await apiRequest<{ order: Order }>(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}/confirm`,
        { method: "POST", body: JSON.stringify({ verifiedDownpaymentAmount: amount }) },
      )
      setOrders((current) => current.map((entry) => (entry.id === order.id ? result.order : entry)))
      setOrderDraft(result.order)
      setAdminNotice(
        order.paymentMethod === "COD/COP"
          ? `Order ${order.id} approved.`
          : `Payment verified for order ${order.id}.`,
      )
      setVerifiedDepositInput("")
    } catch (error) {
      setAdminOrderError(error instanceof Error ? error.message : "Admin confirmation failed.")
    } finally {
      setUpdatingOrderId(null)
    }
  }
  const confirmCodCollection = async (order: Order) => {
    if (order.isHistorical) {
      setAdminOrderError("Historical orders are read-only.")
      return
    }
    if (!order.userId) {
      setAdminOrderError("The persisted order could not be identified.")
      return
    }
    if (updatingOrderId) return
    setUpdatingOrderId(order.id)
    setAdminOrderError("")
    try {
      const result = await apiRequest<{ order: Order }>(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}/confirm-cod-payment`,
        { method: "POST" },
      )
      setOrders((current) => current.map((entry) => (entry.id === order.id ? result.order : entry)))
      setOrderDraft(result.order)
      setAdminNotice(`COD/COP cash payment confirmed for order ${order.id}.`)
    } catch (error) {
      setAdminOrderError(
        error instanceof Error ? error.message : "COD/COP cash payment could not be confirmed.",
      )
    } finally {
      setUpdatingOrderId(null)
    }
  }
  const updateOrder = (id: string, changes: Partial<Order>) => {
    if (orders.some((order) => order.id === id && order.isHistorical)) return
    setOrderDraft((current) => {
      const base = current?.id === id ? current : orders.find((order) => order.id === id)
      return base ? { ...base, ...changes } : current
    })
  }
  const refreshAdminOrders = async () => {
    const result = await apiRequest<{ orders: Order[] }>("/orders")
    setOrders(result.orders)
    return result.orders
  }
  const persistOrderState = async (
    order: Order,
    changes: Pick<Partial<Order>, "status" | "paymentStatus">,
    successMessage: string,
  ) => {
    if (order.isHistorical) {
      setAdminOrderError("Historical orders are read-only.")
      return
    }
    if (!order.userId) {
      setAdminOrderError("The persisted order could not be identified.")
      return
    }
    if (updatingOrderId) return
    setUpdatingOrderId(order.id)
    setAdminOrderError("")
    try {
      const result = await apiRequest<{ order: Order }>(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify(changes),
        },
      )
      setOrders((current) => current.map((item) => (item.id === order.id ? result.order : item)))
      setOrderDraft((current) =>
        current?.id === order.id
          ? {
              ...current,
              status: result.order.status,
              paymentStatus: result.order.paymentStatus,
            }
          : current,
      )
      setAdminNotice(successMessage)
    } catch (error) {
      setAdminOrderError(
        error instanceof Error ? error.message : "The order update could not be saved.",
      )
      try {
        const refreshed = await refreshAdminOrders()
        setOrderDraft((current) =>
          current?.id === order.id
            ? refreshed.find((item) => item.id === order.id) || null
            : current,
        )
      } catch {
        setOrderDraft((current) =>
          current?.id === order.id ? orders.find((item) => item.id === order.id) || null : current,
        )
      }
    } finally {
      setUpdatingOrderId(null)
    }
  }
  const saveOrderEdits = async (order: Order) => {
    if (order.isHistorical) {
      setAdminOrderError("Historical orders are read-only.")
      return
    }
    if (!order.userId) {
      setAdminOrderError("The persisted order could not be identified.")
      return
    }
    if (
      !order.customerName.trim() ||
      !isValidContact(order.contact) ||
      !order.fulfillmentInfo.trim()
    ) {
      setAdminOrderError(
        !isValidContact(order.contact)
          ? contactErrorMessage
          : "Customer name and delivery or pickup information are required.",
      )
      return
    }
    if (updatingOrderId) return
    setUpdatingOrderId(order.id)
    setAdminOrderError("")
    const confirmed = orders.find((item) => item.id === order.id)
    try {
      const result = await apiRequest<{ order: Order }>(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            customerName: order.customerName,
            contact: order.contact,
            status: order.status,
            paymentMethod: order.paymentMethod,
            paymentStatus: order.paymentStatus,
            fulfillment: order.fulfillment,
            courier: order.courier,
            fulfillmentInfo: order.fulfillmentInfo,
            notes: order.notes,
          }),
        },
      )
      setOrders((current) => current.map((item) => (item.id === order.id ? result.order : item)))
      setOrderDraft(result.order)
      setAdminNotice(`Order ${order.id} changes were saved.`)
    } catch (error) {
      setAdminOrderError(
        error instanceof Error ? error.message : "The order changes could not be saved.",
      )
      setOrderDraft(confirmed || null)
      try {
        const refreshed = await refreshAdminOrders()
        setOrderDraft(refreshed.find((item) => item.id === order.id) || null)
      } catch {
        // The confirmed pre-edit order remains restored.
      }
    } finally {
      setUpdatingOrderId(null)
    }
  }
  const deleteAdminOrder = async () => {
    const order = orders.find((item) => item.id === deleteOrderTarget)
    if (order?.isHistorical) {
      setAdminOrderError("Historical orders cannot be deleted from this screen.")
      setDeleteOrderTarget(null)
      return
    }
    if (!order?.userId || deletingOrderId) {
      setAdminOrderError("The persisted order could not be identified.")
      return
    }
    setDeletingOrderId(order.id)
    setAdminOrderError("")
    try {
      await apiRequest(
        `/admin/orders/${encodeURIComponent(order.userId)}/${encodeURIComponent(order.id)}`,
        { method: "DELETE" },
      )
      setOrders((current) => current.filter((item) => item.id !== order.id))
      setSelectedOrderId(null)
      setOrderDraft(null)
      setDeleteOrderTarget(null)
      setAdminNotice(`Order ${order.id} was permanently deleted.`)
    } catch (error) {
      setAdminOrderError(error instanceof Error ? error.message : "The order could not be deleted.")
      try {
        await refreshAdminOrders()
      } catch {
        // The order remains visible from the last confirmed state.
      }
    } finally {
      setDeletingOrderId(null)
    }
  }
  const completeOrder = async (order: Order) => {
    if (order.isHistorical) {
      setAdminOrderError("Historical orders are read-only.")
      return
    }
    if (!order.userId) {
      setAdminOrderError("The persisted order could not be identified.")
      return
    }
    if (completingOrderId) return
    setCompletingOrderId(order.id)
    setAdminOrderError("")
    try {
      const result = await apiRequest<{ order: Order }>(
        `/admin/orders/${order.userId}/${order.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: "COMPLETED" }),
        },
      )
      setOrders((current) =>
        current.map((item) => (item.id === order.id ? { ...item, ...result.order } : item)),
      )
      setOrderDraft(null)
      setSelectedOrderId((current) => (current === order.id ? null : current))
      setAdminNotice(`Order ${order.id} marked as completed.`)
    } catch (error) {
      setAdminOrderError(
        error instanceof Error ? error.message : "The order could not be marked as completed.",
      )
    } finally {
      setCompletingOrderId(null)
    }
  }
  const deactivateCustomer = (email: string) => {
    const userId = orders.find(
      (order) => (order.email || "").toLowerCase() === email.toLowerCase(),
    )?.userId
    if (userId) {
      void apiRequest(`/admin/customers/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ active: false }),
      }).catch(() => undefined)
    }
    setDeletedCustomers((current) => [...new Set([...current, email])])
    setDeleteCustomerTarget(null)
  }
  const manualTotal = manualItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const addManualItem = () => {
    const product = catalog.find((item) => item.id === manualOrder.productId)
    if (!product || manualOrder.quantity < 1) return
    const item: CartItem = {
      ...product,
      quantity: manualOrder.quantity,
      flavor: manualOrder.flavor,
      size: manualOrder.size,
      frosting: manualOrder.frosting,
      design: manualOrder.design,
      message: manualOrder.message,
      instructions: manualOrder.specialInstructions,
    }
    setManualItems((current) => [...current, item])
    setManualOrderError("")
  }
  const selectSettingsPhoto = (
    key: "adminPhoto" | "websiteLogo" | "businessCoverPhoto",
    file?: File,
  ) => {
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setSettingsError("Please choose a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setSettingsError("Photos must be 2 MB or smaller.")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setAdminSettings((current) => ({
        ...current,
        [key]: String(reader.result),
      }))
      setSettingsError("")
    }
    reader.onerror = () => setSettingsError("The selected photo could not be read.")
    reader.readAsDataURL(file)
  }
  const createProduct = async () => {
    const category = productDraft.newCategory.trim() || productDraft.category
    const price = Number(productDraft.price)
    const stock = productDraft.stock === "" ? undefined : Number(productDraft.stock)
    if (
      !productDraft.name.trim() ||
      !category ||
      !productDraft.description.trim() ||
      productDraft.price === "" ||
      !Number.isFinite(price) ||
      price < 0 ||
      (stock !== undefined && (!Number.isInteger(stock) || stock < 0))
    ) {
      setProductError(
        "Complete all required fields with a valid non-negative price and stock quantity.",
      )
      return
    }
    const product: Product = {
      id: Math.max(0, ...catalog.map((item) => item.id)) + 1,
      name: productDraft.name.trim(),
      category,
      description: productDraft.description.trim(),
      price,
      image: productDraft.image || "/assets/shop/floral-cake.jpg",
      available: productDraft.available,
      flavors: productDraft.flavors
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean),
      stock,
    }
    const nextCatalog = [...catalog, product]
    try {
      setProductSaving(true)
      setProductError("")
      await apiRequest("/admin/store", {
        method: "PUT",
        body: JSON.stringify({
          catalog: nextCatalog,
          categories: { ...enabledCategories, [category]: true },
          ingredientAvailability,
        }),
      })
      setCatalog(nextCatalog)
      setEnabledCategories((current) => ({ ...current, [category]: true }))
      setProductDraft({
        name: "",
        category: "",
        newCategory: "",
        description: "",
        price: "",
        flavors: "",
        stock: "",
        image: "",
        available: true,
      })
      setAddProductOpen(false)
      setAdminNotice(`${product.name} was added successfully.`)
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "The product could not be saved.")
    } finally {
      setProductSaving(false)
    }
  }
  const saveCatalog = async (nextCatalog: Product[], successMessage: string) => {
    setProductSaving(true)
    setProductError("")
    try {
      await apiRequest("/admin/store", {
        method: "PUT",
        body: JSON.stringify({
          catalog: nextCatalog,
          categories: enabledCategories,
        }),
      })
      setCatalog(nextCatalog)
      setAdminNotice(successMessage)
      return true
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Catalog changes could not be saved."
      setProductError(message)
      setAdminNotice(message)
      return false
    } finally {
      setProductSaving(false)
    }
  }
  const saveCategories = async (nextCategories: Record<string, boolean>) => {
    setProductSaving(true)
    setProductError("")
    try {
      await apiRequest("/admin/store", {
        method: "PUT",
        body: JSON.stringify({ categories: nextCategories }),
      })
      setEnabledCategories(nextCategories)
      setAdminNotice("Category availability saved.")
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Category availability could not be saved."
      setProductError(message)
      setAdminNotice(message)
    } finally {
      setProductSaving(false)
    }
  }
  const createManualOrder = async () => {
    if (
      !manualOrder.customerName ||
      !isValidContact(manualOrder.contact) ||
      !manualOrder.preferredDate ||
      !manualOrder.preferredTime ||
      !manualOrder.fulfillmentInfo.trim() ||
      manualItems.length === 0
    ) {
      setManualOrderError(
        manualItems.length === 0
          ? "Add at least one product before creating the order."
          : !isValidContact(manualOrder.contact)
            ? contactErrorMessage
            : "Complete the customer, contact, schedule, and fulfillment fields.",
      )
      return
    }
    const order: Order = {
      id: "",
      customerName: manualOrder.customerName,
      email: "",
      contact: manualOrder.contact,
      address: "",
      date: new Date().toLocaleDateString(),
      preferredDate: manualOrder.preferredDate,
      preferredTime: manualOrder.preferredTime,
      items: manualItems,
      total: manualTotal,
      paymentMethod: manualOrder.paymentMethod,
      paymentStatus: manualOrder.paymentStatus,
      fulfillment: manualOrder.fulfillment,
      courier: manualOrder.fulfillment === "Delivery" ? manualOrder.courier : "Not applicable",
      fulfillmentInfo: manualOrder.fulfillmentInfo,
      status: manualOrder.status,
      notes: manualOrder.notes,
    }
    try {
      setManualOrderSaving(true)
      setManualOrderError("")
      const result = await apiRequest<{ order: Order }>("/orders", {
        method: "POST",
        body: JSON.stringify(order),
      })
      setOrders((current) => [result.order, ...current])
      setSelectedOrderId(result.order.id)
      setOrderDraft(result.order)
      setManualItems([])
      setAddOrderOpen(false)
      setAdminNotice(`Order ${result.order.id} was created successfully.`)
    } catch (error) {
      setManualOrderError(error instanceof Error ? error.message : "The order could not be saved.")
    } finally {
      setManualOrderSaving(false)
    }
  }
  const categoryNames = [...new Set(catalog.map((product) => product.category))]
  const popularCategories = categoryNames
    .map((category) => ({
      category,
      quantity: orders
        .flatMap((order) => order.items)
        .filter((item) => item.category === category)
        .reduce((sum, item) => sum + item.quantity, 0),
    }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 4)
  const maxCategoryQuantity = Math.max(1, ...popularCategories.map((item) => item.quantity))
  const dailySales = Array.from({ length: 7 }, (_, index) => {
    const day = new Date()
    day.setDate(day.getDate() - (6 - index))
    const total = completedOrders
      .filter((order) => new Date(order.date).toDateString() === day.toDateString())
      .reduce((sum, order) => sum + order.total, 0)
    return {
      label: day.toLocaleDateString(undefined, { weekday: "short" }),
      total,
    }
  })
  const maxDailySales = Math.max(1, ...dailySales.map((day) => day.total))
  const weekStart = new Date()
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(weekStart.getDate() - 6)
  const weeklyOrders = orders.filter((order) => {
    const orderDate = new Date(order.date)
    return !Number.isNaN(orderDate.getTime()) && orderDate >= weekStart
  })
  const bestSellingCake = catalog
    .map((product) => ({
      name: product.name,
      quantity: orders
        .flatMap((order) => order.items)
        .filter((item) => item.id === product.id)
        .reduce((sum, item) => sum + item.quantity, 0),
    }))
    .sort((a, b) => b.quantity - a.quantity)[0]
  const paymentSummary = (["GCash", "Metrobank", "Maribank", "COD/COP"] as const).map((method) => ({
    method,
    count: orders.filter((order) => order.paymentMethod === method).length,
  }))
  const orderCustomers: AccountProfile[] = [
    ...new Map(
      orders.map((order) => [
        (order.email || "").toLowerCase() || order.userId || order.id,
        {
          userId: order.userId || order.email,
          role: "CUSTOMER" as const,
          email: order.email,
          fullName: order.customerName,
          contact: order.contact,
          photo: "",
          active: true,
        },
      ]),
    ).values(),
  ]
  const customerRecords = [
    ...new Map(
      [...orderCustomers, ...customers]
        .filter((customer) => !deletedCustomers.includes(customer.email))
        .map((customer) => [(customer.email || "").toLowerCase(), customer]),
    ).values(),
  ]
  const filteredAdminReviews = adminReviews.filter((review) => {
    const query = reviewSearch.trim().toLowerCase()
    return (
      (reviewRating === "ALL" || review.rating === Number(reviewRating)) &&
      (!query ||
        `${review.customerName || review.displayName} ${review.customerEmail || ""} ${review.productName || ""} ${review.text}`
          .toLowerCase()
          .includes(query))
    )
  })
  const updateReviewStatus = async (review: Review, status: "PUBLISHED" | "HIDDEN") => {
    try {
      const result = await apiRequest<{ review: Review }>(
        `/admin/reviews/${review.productId}/${review.userId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      )
      setAdminReviews((current) =>
        current.map((item) => (item.id === review.id ? { ...item, ...result.review } : item)),
      )
      setAdminNotice(`Review marked as ${status.toLowerCase()}.`)
    } catch (error) {
      setReviewsError(error instanceof Error ? error.message : "The review could not be updated.")
    }
  }
  const deleteAdminReview = async (review: Review) => {
    try {
      await apiRequest(`/admin/reviews/${review.productId}/${review.userId}`, {
        method: "DELETE",
      })
      setAdminReviews((current) => current.filter((item) => item.id !== review.id))
      setDeleteReviewTarget(null)
      setSelectedAdminReview(null)
      setAdminNotice("Review deleted successfully.")
    } catch (error) {
      setReviewsError(error instanceof Error ? error.message : "The review could not be deleted.")
    }
  }

  const createStaffAccount = async (payload: {
    fullName: string
    email: string
    contact: string
    password: string
  }) => {
    setStaffLoading(true)
    setStaffError("")
    try {
      const result = await apiRequest<{ staff: AccountProfile }>("/admin/staff", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      setStaffAccounts((current) => [
        result.staff,
        ...current.filter((staff) => staff.userId !== result.staff.userId),
      ])
      setAdminNotice("Staff account created successfully.")
      return true
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Staff account could not be created.",
      )
      return false
    } finally {
      setStaffLoading(false)
    }
  }

  const setStaffStatus = async (userId: string, active: boolean) => {
    setStaffError("")
    try {
      const result = await apiRequest<{ staff: AccountProfile }>(
        `/admin/staff/${encodeURIComponent(userId)}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ active }),
        },
      )
      setStaffAccounts((current) =>
        current.map((staff) => staff.userId === userId ? result.staff : staff),
      )
      setAdminNotice(`Staff account ${active ? "enabled" : "disabled"}.`)
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Staff status could not be changed.",
      )
    } finally {
      setStaffLoading(false)
    }
  }

  const updateStaffAccount = async (
    userId: string,
    fullName: string,
    contact: string,
    password: string,
  ) => {
    setStaffLoading(true)
    setStaffError("")
    try {
      const result = await apiRequest<{ staff: AccountProfile }>(
        `/admin/staff/${encodeURIComponent(userId)}`,
        {
          method: "PATCH",
          body: JSON.stringify({ fullName, contact, password }),
        },
      )
      setStaffAccounts((current) =>
        current.map((staff) => staff.userId === userId ? result.staff : staff),
      )
      setAdminNotice("Staff profile updated successfully.")
    } catch (error) {
      setStaffError(
        error instanceof Error ? error.message : "Staff profile could not be updated.",
      )
      throw error
    } finally {
      setStaffLoading(false)
    }
  }

  const deleteStaffAccount = async (userId: string, adminPassword: string) => {
    setStaffLoading(true)
    setStaffError("")
    try {
      await apiRequest(`/admin/staff/${encodeURIComponent(userId)}`, {
        method: "DELETE",
        body: JSON.stringify({ adminPassword }),
      })
      setStaffAccounts((current) =>
        current.filter((staff) => staff.userId !== userId),
      )
      setAdminNotice("Staff account deleted successfully.")
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Staff account could not be deleted."
      setStaffError(message)
      throw new Error(message)
    } finally {
      setStaffLoading(false)
    }
  }

  return {
    workspaceRole,
    profileName,
    profileEmail,
    profilePhoto,
    profileContact,
    onProfileUpdated,
    addManualItem,
    addOrderOpen,
    addProductOpen,
    auditLoading,
    auditRecords,
    analyticsAverageOrderValue: averageOrderValue,
    analyticsBestProduct,
    analyticsCancelledCount: analyticsCancelled.length,
    analyticsCategorySales,
    analyticsCompletedCount: analyticsCompleted.length,
    analyticsCustomerCount,
    analyticsOrders,
    analyticsPaymentDistribution,
    analyticsPendingCount: analyticsPending.length,
    analyticsProductSales,
    analyticsRange,
    analyticsSales,
    analyticsStart,
    analyticsEnd,
    analyticsStatusDistribution,
    salesTrend,
    adminGroups,
    adminNotice,
    adminOrderError,
    adminSections,
    adminSettings,
    backendUnavailable,
    bestSellingCake,
    cancelledOrders,
    catalog,
    categoryNames,
    closePaymentReceipt,
    completeOrder,
    completedOrders,
    completingOrderId,
    confirmCodCollection,
    confirmPendingOrder,
    createManualOrder,
    createProduct,
    createStaffAccount,
    deleteStaffAccount,
    updateStaffAccount,
    customerRecords,
    dailySales,
    deactivateCustomer,
    deleteAdminOrder,
    deleteAdminReview,
    deleteCustomerTarget,
    deleteOrderTarget,
    deleteReviewTarget,
    deletingOrderId,
    developmentPreview,
    enabledCategories,
    filteredAdminReviews,
    filteredOrders,
    flavorImageError,
    flavorImageNotice,
    flavorImageSaving,
    flavorImages,
    ingredientDraft,
    ingredientError,
    ingredientNotice,
    ingredientSaving,
    isAwaitingApproval,
    manualItems,
    manualOrder,
    manualOrderError,
    manualOrderSaving,
    manualTotal,
    maxCategoryQuantity,
    maxDailySales,
    mobileSidebarOpen,
    navigateAdmin,
    onLogout,
    openNavGroups,
    orderFilter,
    orderSearch,
    orders,
    paymentReceiptError,
    paymentReceiptLoading,
    paymentReceiptOrder,
    paymentReceiptUrl,
    paymentSummary,
    pendingOrders,
    persistOrderState,
    popularCategories,
    productDraft,
    productError,
    productSaving,
    profileMenuOpen,
    removeFlavorImage,
    reviewRating,
    reviewSearch,
    reviewsError,
    reviewsLoading,
    saveIngredientAvailability,
    saveCatalog,
    saveCategories,
    saveOrderEdits,
    section,
    selectSettingsPhoto,
    selectedAdminReview,
    selectedCustomer,
    selectedOrder,
    selectedOrderId,
    setAddOrderOpen,
    setAddProductOpen,
    setAdminNotice,
    setAdminOrderError,
    setAdminSettings,
    setAuditRecords,
    setAnalyticsRange,
    setAnalyticsStart,
    setAnalyticsEnd,
    setCatalog,
    setDeleteCustomerTarget,
    setDeleteOrderTarget,
    setDeleteReviewTarget,
    setEnabledCategories,
    setIngredientDraft,
    setManualItems,
    setManualOrder,
    setMobileSidebarOpen,
    setOpenNavGroups,
    setOrderDraft,
    setOrderFilter,
    setOrderSearch,
    setOrders,
    setPaymentReceiptError,
    setPaymentReceiptExpiresAt,
    setPaymentReceiptUrl,
    setProductDraft,
    setProductError,
    setProfileMenuOpen,
    setReviewRating,
    setReviewSearch,
    setSelectedAdminReview,
    setSelectedCustomer,
    setSelectedOrderId,
    setSettingsError,
    setSettingsSaved,
    setSidebarCollapsed,
    setVerifiedDepositInput,
    setWeeklyReportOpen,
    settingsError,
    settingsSaved,
    staffAccounts,
    staffError,
    staffLoading,
    setStaffStatus,
    sidebarCollapsed,
    totalSales,
    updateOrder,
    updateReviewStatus,
    updatingOrderId,
    uploadFlavorImage,
    verifiedDepositInput,
    viewPaymentReceipt,
    weeklyOrders,
    weeklyReportOpen,
  }
}

export type AdminCtx = ReturnType<typeof useAdminDashboard>
