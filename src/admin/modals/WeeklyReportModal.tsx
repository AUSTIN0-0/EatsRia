import { Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function WeeklyReportModal({ d }: { d: AdminCtx }) {
  const {
    bestSellingCake,
    dailySales,
    paymentSummary,
    setWeeklyReportOpen,
    weeklyOrders,
    weeklyReportOpen,
  } = d

  return (
    <>
      {weeklyReportOpen && (
        <div className="overlay">
          <section className="weekly-report">
            <button className="modal-close" onClick={() => setWeeklyReportOpen(false)}>
              <Icon name="close" />
            </button>
            <span className="eyebrow">Actual system data</span>
            <h2>Weekly Overview Report</h2>
            <div className="weekly-report-stats">
              <article>
                <span>Weekly sales</span>
                <strong>
                  ₱{dailySales.reduce((sum, day) => sum + day.total, 0).toLocaleString()}
                </strong>
              </article>
              <article>
                <span>Weekly orders</span>
                <strong>{weeklyOrders.length}</strong>
              </article>
              <article>
                <span>Completed</span>
                <strong>
                  {weeklyOrders.filter((order) => order.status === "COMPLETED").length}
                </strong>
              </article>
              <article>
                <span>Cancelled</span>
                <strong>
                  {weeklyOrders.filter((order) => order.status === "CANCELLED").length}
                </strong>
              </article>
              <article>
                <span>Pending</span>
                <strong>
                  {
                    weeklyOrders.filter(
                      (order) => !["COMPLETED", "CANCELLED"].includes(order.status),
                    ).length
                  }
                </strong>
              </article>
            </div>
            <div className="weekly-report-table">
              <div>
                <strong>Date</strong>
                <strong>Completed Sales</strong>
              </div>
              {dailySales.map((day) => (
                <div key={day.label}>
                  <span>{day.label}</span>
                  <span>₱{day.total.toLocaleString()}</span>
                </div>
              ))}
            </div>
            <section>
              <h3>Top Product</h3>
              <p>
                {bestSellingCake?.quantity
                  ? `${bestSellingCake.name} · ${bestSellingCake.quantity} sold`
                  : "No completed product data yet."}
              </p>
              <h3>Payment Method Summary</h3>
              <p>{paymentSummary.map((item) => `${item.method}: ${item.count}`).join(" · ")}</p>
            </section>
          </section>
        </div>
      )}
    </>
  )
}
