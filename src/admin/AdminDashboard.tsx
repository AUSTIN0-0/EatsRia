import { safeProductImage } from "../utils/helpers"
import { Button, Icon } from "../components/ui"

import { useAdminDashboard, type AdminDashboardProps } from "./useAdminDashboard"
import { DashboardSection } from "./sections/DashboardSection"
import { OrderStatusSection } from "./sections/OrderStatusSection"
import { OrdersSection } from "./sections/OrdersSection"
import { ProductsSection } from "./sections/ProductsSection"
import { CategoriesSection } from "./sections/CategoriesSection"
import { PaymentsSection } from "./sections/PaymentsSection"
import { PaymentSupportSection } from "./sections/PaymentSupportSection"
import { ReviewsSection } from "./sections/ReviewsSection"
import { CustomersSection } from "./sections/CustomersSection"
import { SettingsSection } from "./sections/SettingsSection"
import { WeeklyReportModal } from "./modals/WeeklyReportModal"
import { AddProductModal } from "./modals/AddProductModal"
import { AddOrderModal } from "./modals/AddOrderModal"
import { DeleteOrderModal } from "./modals/DeleteOrderModal"
import { CustomerDetailModal } from "./modals/CustomerDetailModal"
import { PaymentReceiptModal } from "./modals/PaymentReceiptModal"
import { ReviewDetailModal } from "./modals/ReviewDetailModal"
import { DeleteReviewModal } from "./modals/DeleteReviewModal"
import { DeleteCustomerModal } from "./modals/DeleteCustomerModal"
import { StaffAccountSection } from "./sections/StaffAccountSection"
import { OrderNotifications } from "../components/OrderNotifications"

export function AdminDashboard(props: AdminDashboardProps) {
  const d = useAdminDashboard(props)
  const {
    adminGroups,
    adminNotice,
    adminOrderError,
    adminSections,
    adminSettings,
    backendUnavailable,
    developmentPreview,
    mobileSidebarOpen,
    navigateAdmin,
    onLogout,
    openNavGroups,
    profileMenuOpen,
    section,
    setMobileSidebarOpen,
    setOpenNavGroups,
    setProfileMenuOpen,
    setSidebarCollapsed,
    sidebarCollapsed,
    workspaceRole,
    profileName,
    profileEmail,
    profilePhoto,
  } = d
  const accountDisplayName =
    workspaceRole === "ADMIN" &&
    (!profileName.trim() || profileName.trim().toLowerCase() === "customer")
      ? "Administrator"
      : profileName.trim() || "Staff account"

  return (
    <div className={`admin-interface ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      {mobileSidebarOpen && (
        <button
          className="admin-sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside className={`admin-sidebar ${mobileSidebarOpen ? "mobile-open" : ""}`}>
        <div className="admin-sidebar-top">
          <div className="admin-brand">
            <img src={String(adminSettings.websiteLogo || "/assets/2a73f.png")} alt="EATS Ria" />
            <div>
              <strong>EATS Ria</strong>
              <span>{workspaceRole === "STAFF" ? "Staff workspace" : "Admin workspace"}</span>
            </div>
          </div>
          <button
            className="admin-menu-toggle"
            aria-label={
              mobileSidebarOpen
                ? "Close sidebar"
                : sidebarCollapsed
                  ? "Expand sidebar"
                  : "Collapse sidebar"
            }
            onClick={() =>
              window.matchMedia("(max-width: 760px)").matches
                ? setMobileSidebarOpen(false)
                : setSidebarCollapsed((current) => !current)
            }
          >
            <Icon name={mobileSidebarOpen ? "close" : "menu"} />
          </button>
        </div>
        <nav>
          {adminGroups.map(([group, items], groupIndex) => (
            <div className="admin-nav-group" key={`${group || "module"}-${groupIndex}`}>
              {group && <div className="admin-nav-heading" aria-hidden="true"><span>{group}</span></div>}
              <div className="admin-nav-items open">
                {items.map(([label, icon]) => (
                  <button
                    className={section === label ? "active" : ""}
                    key={label}
                    title={label}
                    aria-label={label}
                    onClick={() => {
                      navigateAdmin(label)
                      setMobileSidebarOpen(false)
                    }}
                  >
                    <Icon name={icon} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <button className="admin-logout" onClick={onLogout}>
          <Icon name="arrow" /> Log out
        </button>
      </aside>
      <main className="admin-main">
        <header className="admin-header">
          <div className="admin-header-title">
            <button
              className="admin-mobile-menu-trigger"
              aria-label="Open sidebar"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <div>
              <h1>{section}</h1>
            </div>
          </div>
          <div className="admin-profile-wrap">
            {!developmentPreview && (
              <OrderNotifications
                onOpenOrder={(notification) => {
                  d.navigateAdmin("Orders")
                  d.setSelectedOrderId(notification.orderId)
                  d.setOrderDraft(
                    props.orders.find((order) => order.id === notification.orderId) || null,
                  )
                  d.setVerifiedDepositInput("")
                  d.setAdminOrderError("")
                  d.setProfileMenuOpen(false)
                }}
              />
            )}
            <button
              className="admin-profile"
              aria-label="Open administrator profile menu"
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((current) => !current)}
            >
              {(workspaceRole === "STAFF" ? profilePhoto : adminSettings.adminPhoto) ? (
                <img
                  src={safeProductImage(
                    String(workspaceRole === "STAFF" ? profilePhoto : adminSettings.adminPhoto),
                  )}
                  alt=""
                />
              ) : (
                <span>
                  {accountDisplayName
                    .split(/\s+/)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
              )}
            </button>
            {profileMenuOpen && (
              <div className="admin-profile-menu">
                <div className="admin-profile-details">
                  <strong>{accountDisplayName}</strong>
                  <span>{workspaceRole === "STAFF" ? "Staff account" : "Administrator account"}</span>
                  {profileEmail && <small>{profileEmail}</small>}
                </div>
                {workspaceRole === "ADMIN" ? (
                  <>
                    <button
                      onClick={() => {
                        navigateAdmin("Settings")
                        setProfileMenuOpen(false)
                      }}
                    >
                      Profile
                    </button>
                    <button
                      onClick={() => {
                        navigateAdmin("Settings")
                        setProfileMenuOpen(false)
                      }}
                    >
                      Settings
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      navigateAdmin("Account Settings")
                      setProfileMenuOpen(false)
                    }}
                  >
                    Account Settings
                  </button>
                )}
                <button onClick={onLogout}>Logout</button>
              </div>
            )}
          </div>
        </header>
        {backendUnavailable && (
          <div className="admin-backend-warning" role="status">
            <Icon name="sparkle" />
            <span>
              <strong>
                {developmentPreview ? "Local admin preview." : "Backend connection unavailable."}
              </strong>{" "}
              {backendUnavailable}
            </span>
          </div>
        )}
        {adminOrderError && section !== "Orders" && (
          <div className="admin-backend-warning" role="alert">
            <Icon name="sparkle" />
            <span>
              <strong>Order update not saved.</strong> {adminOrderError}
            </span>
          </div>
        )}
        {section === "Business and Sales Analytics" || section === "Dashboard" || section === "Sales & Analytics" ? (
          <DashboardSection d={d} />
        ) : section === "Order Status" ? (
          <OrderStatusSection d={d} />
        ) : section === "Orders" ? (
          <OrdersSection d={d} />
        ) : section === "Products" ? (
          <ProductsSection d={d} />
        ) : section === "Categories" ? (
          <CategoriesSection d={d} />
        ) : section === "Payments" ? (
          <PaymentsSection d={d} />
        ) : section === "Payment Support" && workspaceRole === "ADMIN" ? (
          <PaymentSupportSection d={d} />
        ) : section === "Reviews" ? (
          <ReviewsSection d={d} />
        ) : section === "Customer Management" || section === "Customers" ? (
          <CustomersSection d={d} />
        ) : section === "System Administrator" || section === "Settings" ? (
          <SettingsSection d={d} />
        ) : section === "Account Settings" && workspaceRole === "STAFF" ? (
          <StaffAccountSection d={d} />
        ) : (
          <section className="admin-panel admin-section-placeholder">
            <span>
              <Icon name={adminSections.find(([label]) => label === section)?.[1] || "sparkle"} />
            </span>
            <h2>{section}</h2>
            <p>Manage EATS Ria {section.toLowerCase()} from this dedicated admin workspace.</p>
            <Button>Add or update {section.toLowerCase()}</Button>
          </section>
        )}
      </main>
      {adminNotice && (
        <div className="toast">
          <Icon name="check" />
          {adminNotice}
        </div>
      )}
      <WeeklyReportModal d={d} />
      <AddProductModal d={d} />
      <AddOrderModal d={d} />
      <DeleteOrderModal d={d} />
      <CustomerDetailModal d={d} />
      <PaymentReceiptModal d={d} />
      <ReviewDetailModal d={d} />
      <DeleteReviewModal d={d} />
      <DeleteCustomerModal d={d} />
    </div>
  )
}
