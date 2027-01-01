export type Page =
  | "home"
  | "about"
  | "gallery"
  | "menu"
  | "customize"
  | "track"
  | "account"
  | "cart"
  | "product"
  | "reviews"

export type Product = {
  id: number
  name: string
  category: string
  description: string
  price: number
  image: string
  media?: (ProductMedia | null)[]
  tag?: string
  available?: boolean
  flavors?: string[]
  stock?: number
}

export type ProductMedia = {
  url: string
  path: string
  kind: "image" | "video"
}

// STEP25: one public product-choice image per flavor, shared across all cakes.
export type FlavorImages = Record<string, string>

export type IngredientAvailability = {
  flavors: Record<string, boolean>
  frostings: Record<string, boolean>
}

export type CartItem = Product & {
  quantity: number
  flavor: string
  size: string
  frosting?: string
  design?: string
  message?: string
  instructions?: string
  theme?: string
  colors?: string
  personalizedFor?: string
  cupcakeDesign?: string
  referenceName?: string
  referenceImagePath?: string
  customizationFee?: number
}

export type OrderStatus =
  | "PENDING PAYMENT VERIFICATION"
  | "PENDING ADMIN CONFIRMATION"
  | "ORDER CONFIRMED"
  | "PREPARING"
  | "READY FOR PICKUP / DELIVERY"
  | "OUT FOR DELIVERY"
  | "COMPLETED"
  | "CANCELLED"

export type OnlinePaymentMethod = "GCash" | "Metrobank" | "Maribank"

export type PaymentStatus =
  | "PENDING"
  | "FOR VERIFICATION"
  | "DOWNPAYMENT VERIFIED"
  | "PAID"
  | "FAILED"
  | "REFUNDED"
  | "COD/COP"

export type OrderActivity = {
  id: string
  senderRole: "ADMIN" | "STAFF" | "CUSTOMER" | "SYSTEM"
  senderName: string
  text: string
  subject?: string
  courierTrackingUrl?: string
  createdAt: string
  notificationRoles?: Array<"ADMIN" | "STAFF" | "CUSTOMER">
}

export type OrderNotification = {
  orderId: string
  userId?: string
  customerName: string
  senderRole: OrderActivity["senderRole"]
  senderName: string
  subject: string
  text: string
  createdAt: string
}

export type OrderRefundRequest = {
  status: "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED"
  amount: number
  reason: string
  requestedAt: string
  requestedByName: string
  decidedAt?: string
  decidedByName?: string
  decisionReason?: string
  refundedAt?: string
  refundedByName?: string
}

export type Order = {
  id: string
  userId?: string
  isGuest?: boolean
  // Historical archive rows are immutable; protect admin and customer actions.
  isHistorical?: boolean
  customerName: string
  contact: string
  email: string
  address: string
  date: string
  preferredDate: string
  preferredTime: string
  items: CartItem[]
  total: number
  orderType?: "REGULAR" | "RUSH"
  rushFee?: number
  paymentMethod: "GCash" | "Metrobank" | "Maribank" | "COD/COP"
  paymentStatus: PaymentStatus
  requiredDownpayment?: number
  verifiedDownpayment?: number
  overpayment?: number
  balancePaymentMethod?: OnlinePaymentMethod
  remainingBalance?: number
  balancePaymentStatus?: "NOT_REQUIRED" | "DUE" | "FOR VERIFICATION" | "PAID"
  balancePaymentAmount?: number
  verifiedBalancePayment?: number
  balancePaymentProofPath?: string
  balancePaymentProofName?: string
  balancePaymentSubmittedAt?: string
  balancePaymentVerifiedAt?: string
  codCollectedAt?: string
  codCollectedByName?: string
  messages?: OrderActivity[]
  refundRequest?: OrderRefundRequest
  approvedAt?: string
  proofName?: string
  paymentProofPath?: string
  paymentProofUrl?: string
  checkoutRequestId?: string
  createdAt?: string
  fulfillment: "Delivery" | "Personal Pickup"
  courier: "Grab" | "inDrive" | "Lalamove" | "JoyRide" | "EATS Ria Delivery" | "Not applicable"
  fulfillmentInfo: string
  status: OrderStatus
  notes: string
  celebrantName?: string
  celebrantAge?: string
}

export type CheckoutData = Pick<
  Order,
  | "customerName"
  | "contact"
  | "email"
  | "address"
  | "preferredDate"
  | "preferredTime"
  | "paymentMethod"
  | "fulfillment"
  | "fulfillmentInfo"
  | "courier"
  | "notes"
  | "proofName"
> & {
  deliveryCity: string
  orderType: "REGULAR" | "RUSH"
  paymentProofData: string
  checkoutRequestId: string
  guestAccessToken: string
  celebrantName?: string
  celebrantAge?: string
}

export type ProfileSection = "profile" | "orders" | "addresses" | "payments" | "settings"

export type AuthRole = "ADMIN" | "STAFF" | "CUSTOMER" | "GUEST"

export type CustomerProfile = {
  photo: string
  fullName: string
  email: string
  contact: string
}

export type SavedAddress = {
  id: number
  fullName: string
  contact: string
  house: string
  street: string
  barangay: string
  city: string
  province: string
  postalCode: string
  notes: string
  isDefault: boolean
}

export type Review = {
  id: string
  productId: number
  userId?: string
  orderId?: string
  displayName: string
  rating: number
  text: string
  photo?: string
  status?: "PUBLISHED" | "HIDDEN"
  createdAt: string
  updatedAt?: string
  customerName?: string
  customerPhoto?: string
  customerEmail?: string
  productName?: string
  productImage?: string
}

export type IconName =
  | "search"
  | "bag"
  | "user"
  | "menu"
  | "close"
  | "arrow"
  | "sparkle"
  | "heart"
  | "cake"
  | "truck"
  | "check"
  | "chat"
  | "message"
  | "minus"
  | "plus"
  | "upload"
  | "chart"
  | "star"
  | "facebook"
  | "instagram"
  | "phone"
