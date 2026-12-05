import { CakecraftAdminCalendar } from "../../components/CakecraftAdminCalendar"

import type { AdminCtx } from "../useAdminDashboard"

export function DashboardSection({ d }: { d: AdminCtx }) {
  const {
    bestSellingCake,
    cancelledOrders,
    completedOrders,
    dailySales,
    maxCategoryQuantity,
    maxDailySales,
    navigateAdmin,
    orders,
    paymentSummary,
    pendingOrders,
    popularCategories,
    section,
    setOrderDraft,
    setSelectedOrderId,
    setWeeklyReportOpen,
    totalSales,
  } = d

  return (
    <>
      <section className="admin-summary">
        {[
          ["Total sales", `₱${totalSales.toLocaleString()}`, "From completed orders"],
          ["Total orders", String(orders.length), `${pendingOrders.length} currently active`],
          ["Cancelled orders", String(cancelledOrders.length), "Preserved for reference"],
          ["Completed orders", String(completedOrders.length), "Included in total sales"],
        ].map(([label, value, detail]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </section>
      <div
        className={
          "admin-dashboard-grid " +
          (section === "Sales & Analytics" ? "cakecraft-analytics-grid" : "")
        }
      >
        {section === "Dashboard" ? (
          <>
            <CakecraftAdminCalendar
              orders={orders}
              openOrder={(id) => {
                const found = orders.find((item) => item.id === id)
                if (!found) return
                setSelectedOrderId(found.id)
                setOrderDraft(found)
                navigateAdmin("Orders")
              }}
            />
            <section className="admin-panel cakecraft-admin-workbench">
              <div className="admin-panel-heading">
                <div>
                  <span>Day-to-day operations</span>
                  <h2>Order workbench</h2>
                </div>
              </div>
              <p>
                Use the calendar to plan cake preparation. These shortcuts use existing orders—no
                extra database fields.
              </p>
              <div className="cakecraft-workbench-stats">
                <div>
                  <strong>{pendingOrders.length}</strong>
                  <span>Active orders</span>
                </div>
                <div>
                  <strong>
                    {
                      orders.filter((order) => order.status === "PENDING PAYMENT VERIFICATION")
                        .length
                    }
                  </strong>
                  <span>Payment reviews</span>
                </div>
                <div>
                  <strong>
                    {
                      orders.filter((order) => order.status === "READY FOR PICKUP / DELIVERY")
                        .length
                    }
                  </strong>
                  <span>Ready for pickup / delivery</span>
                </div>
              </div>
              <div className="cakecraft-workbench-actions">
                <button type="button" onClick={() => navigateAdmin("Orders")}>
                  Manage orders →
                </button>
                <button type="button" onClick={() => navigateAdmin("Order Status")}>
                  Update status →
                </button>
                <button type="button" onClick={() => navigateAdmin("Products")}>
                  Check products →
                </button>
              </div>
              <small>
                Planning guide only: dates are customer preferences and do not guarantee confirmed
                bookings.
              </small>
            </section>
          </>
        ) : (
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div>
                <span>Weekly overview</span>
                <h2>Sales performance</h2>
              </div>
              <button onClick={() => setWeeklyReportOpen(true)}>View report</button>
            </div>
            <div className="admin-bars">
              {dailySales.map((day) => (
                <div key={day.label}>
                  <i
                    style={{
                      height: `${Math.max(4, (day.total / maxDailySales) * 100)}%`,
                    }}
                    title={`₱${day.total.toLocaleString()}`}
                  ></i>
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      <section className="admin-panel admin-orders">
        <div className="admin-panel-heading">
          <div>
            <span>Latest activity</span>
            <h2>Recent orders</h2>
          </div>
          <button onClick={() => navigateAdmin("Orders")}>Manage orders</button>
        </div>
        <div className="admin-order-table">
          <div className="admin-order-row admin-order-head">
            <span>Order</span>
            <span>Customer</span>
            <span>Product</span>
            <span>Status</span>
            <span>Total</span>
          </div>
          {orders.slice(0, 4).map((order) => (
            <button
              className="admin-order-row"
              key={order.id}
              onClick={() => {
                setSelectedOrderId(order.id)
                setOrderDraft(order)
                navigateAdmin("Orders")
              }}
            >
              <span>{order.id}</span>
              <span>{order.customerName}</span>
              <span>{order.items.map((item) => item.name).join(", ")}</span>
              <span>{order.status}</span>
              <span>₱{order.total.toLocaleString()}</span>
            </button>
          ))}
        </div>
      </section>
      {section === "Sales & Analytics" && (
        <section className="admin-panel popular-panel">
          <div className="admin-panel-heading">
            <div>
              <span>This month</span>
              <h2>Popular categories</h2>
            </div>
          </div>
          {popularCategories.length === 0 && (
            <p className="admin-empty-copy">
              Category analytics will update when customers place orders.
            </p>
          )}
          {popularCategories.map(({ category, quantity }) => (
            <div className="admin-metric" key={category}>
              <div>
                <span>{category}</span>
                <strong>{quantity} sold</strong>
              </div>
              <i>
                <b
                  style={{
                    width: `${(quantity / maxCategoryQuantity) * 100}%`,
                  }}
                ></b>
              </i>
            </div>
          ))}
          <div className="analytics-facts">
            <span>
              Best-selling cake
              <strong>
                {bestSellingCake?.quantity
                  ? `${bestSellingCake.name} · ${bestSellingCake.quantity}`
                  : "No orders yet"}
              </strong>
            </span>
            <span>
              Payment methods
              <strong>
                {paymentSummary.map((item) => `${item.method}: ${item.count}`).join(" · ")}
              </strong>
            </span>
          </div>
        </section>
      )}
    </>
  )
}
