import { safeProductImage } from "../utils/helpers"
import { Button, Icon } from "../components/ui"

import { useAdminDashboard, type AdminDashboardProps } from "./useAdminDashboard"
import { DashboardSection } from "./sections/DashboardSection"
import { OrderStatusSection } from "./sections/OrderStatusSection"
import { OrdersSection } from "./sections/OrdersSection"
import { ProductsSection } from "./sections/ProductsSection"
import { CategoriesSection } from "./sections/CategoriesSection"
import { PaymentsSection } from "./sections/PaymentsSection"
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
  } = d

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
              <span>Admin workspace</span>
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
          {adminGroups.map(([group, items]) => (
            <div className="admin-nav-group" key={group}>
              <button
                className="admin-nav-heading"
                aria-expanded={openNavGroups[group]}
                title={group}
                onClick={() =>
                  setOpenNavGroups((current) => ({
                    ...current,
                    [group]: !current[group],
                  }))
                }
              >
                <span>{group}</span>
                <small className={openNavGroups[group] ? "expanded" : ""}>›</small>
              </button>
              <div
                className={`admin-nav-items ${
                  openNavGroups[group] || sidebarCollapsed ? "open" : ""
                }`}
              >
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
            <button
              className="admin-profile"
              aria-label="Open administrator profile menu"
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((current) => !current)}
            >
              {adminSettings.adminPhoto ? (
                <img src={safeProductImage(String(adminSettings.adminPhoto))} alt="" />
              ) : (
                <span>AR</span>
              )}
            </button>
            {profileMenuOpen && (
              <div className="admin-profile-menu">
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
        {section === "Dashboard" || section === "Sales & Analytics" ? (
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
        ) : section === "Reviews" ? (
          <ReviewsSection d={d} />
        ) : section === "Customers" ? (
          <CustomersSection d={d} />
        ) : section === "Settings" ? (
          <SettingsSection d={d} />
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
