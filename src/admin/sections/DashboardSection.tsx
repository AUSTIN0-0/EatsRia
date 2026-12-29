import { useState } from "react"

import { apiRequest } from "../../lib/backend"
import { Icon } from "../../components/ui"
import type { AdminCtx } from "../useAdminDashboard"

export function DashboardSection({ d }: { d: AdminCtx }) {
  const [aiQuestion, setAiQuestion] = useState("")
  const [aiAnswer, setAiAnswer] = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState("")
  const [chatOpen, setChatOpen] = useState(false)
  const [chatSuggestionsOpen, setChatSuggestionsOpen] = useState(true)
  const [chatMessages, setChatMessages] = useState<
    { role: "user" | "assistant"; text: string }[]
  >([])

  const {
    analyticsAverageOrderValue,
    analyticsBestProduct,
    analyticsCancelledCount,
    analyticsCategorySales,
    analyticsCompletedCount,
    analyticsCustomerCount,
    analyticsPaymentDistribution,
    analyticsPendingCount,
    analyticsProductSales,
    analyticsRange,
    analyticsSales,
    analyticsStatusDistribution,
    analyticsStart,
    analyticsEnd,
    salesTrend,
    setAnalyticsRange,
    setAnalyticsStart,
    setAnalyticsEnd,
  } = d

  const maxTrend = Math.max(1, ...salesTrend.map((item) => item.total))
  const maxProductSales = Math.max(1, ...analyticsProductSales.slice(0, 8).map((item) => item.sales))
  const statusTotal = Math.max(1, analyticsStatusDistribution.reduce((sum, [, count]) => sum + count, 0))
  const statusColors = ["#6f9b73", "#d4a24a", "#b44d62"]
  let statusCursor = 0
  const statusGradient = analyticsStatusDistribution.map(([, count], index) => {
    const start = statusCursor
    statusCursor += (count / statusTotal) * 100
    return `${statusColors[index]} ${start}% ${statusCursor}%`
  }).join(", ")

  const generateInsights = async (question = aiQuestion) => {
    const cleanQuestion = question.trim()
    if (!cleanQuestion) return
    setChatSuggestionsOpen(false)
    setChatMessages((current) => [...current, { role: "user", text: cleanQuestion }])
    setAiLoading(true)
    setAiError("")
    setAiAnswer("")
    try {
      const result = await apiRequest<{ answer: string }>("/admin/ai/analytics", {
        method: "POST",
        body: JSON.stringify({
          question: cleanQuestion,
          data: {
            range: analyticsRange,
            totalSales: analyticsSales,
            totalOrders: analyticsPendingCount + analyticsCompletedCount + analyticsCancelledCount,
            completedOrders: analyticsCompletedCount,
            pendingOrders: analyticsPendingCount,
            cancelledOrders: analyticsCancelledCount,
            customerCount: analyticsCustomerCount,
            averageOrderValue: analyticsAverageOrderValue,
            bestProduct: analyticsBestProduct,
            salesTrend,
            productSales: analyticsProductSales.slice(0, 10).map((item) => ({
              name: item.name,
              quantity: item.quantity,
              sales: item.sales,
            })),
            categorySales: analyticsCategorySales,
            statusDistribution: analyticsStatusDistribution,
            paymentDistribution: analyticsPaymentDistribution,
          },
        }),
      })
      setAiAnswer(result.answer)
      setChatMessages((current) => [
        ...current,
        { role: "assistant", text: result.answer },
      ])
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "AI insights are temporarily unavailable."
      setAiError(message)
      setChatMessages((current) => [
        ...current,
        { role: "assistant", text: message },
      ])
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="business-analytics">
      <section className="analytics-filter-bar" aria-label="Analytics date range">
        <div className="analytics-range-buttons">
          {([
            ["today", "Today"],
            ["week", "This Week"],
            ["month", "This Month"],
            ["year", "This Year"],
            ["custom", "Custom"],
          ] as const).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={analyticsRange === value ? "active" : ""}
              onClick={() => setAnalyticsRange(value)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const rows = [
                ["Metric", "Value"],
                ["Total Sales", analyticsSales],
                ["Total Orders", analyticsPendingCount + analyticsCompletedCount + analyticsCancelledCount],
                ["Completed Orders", analyticsCompletedCount],
                ["Pending Orders", analyticsPendingCount],
                ["Cancelled Orders", analyticsCancelledCount],
                ["Total Customers", analyticsCustomerCount],
                ["Average Order Value", analyticsAverageOrderValue],
                ["Best-Selling Product", analyticsBestProduct?.name || ""],
              ]
              const csv = rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\n")
              const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
              const link = document.createElement("a")
              link.href = url
              link.download = "eats-ria-business-report.csv"
              link.click()
              URL.revokeObjectURL(url)
            }}
          >
            Export CSV
          </button>
          <button type="button" onClick={() => window.print()}>Print Report</button>
        </div>
        {analyticsRange === "custom" && (
          <div className="analytics-custom-range">
            <label>Start<input type="date" value={analyticsStart} onChange={(event) => setAnalyticsStart(event.target.value)} /></label>
            <label>End<input type="date" value={analyticsEnd || ""} onChange={(event) => setAnalyticsEnd(event.target.value)} /></label>
          </div>
        )}
      </section>
      <section className="admin-summary analytics-summary">
        {[
          ["Total Sales", `₱${analyticsSales.toLocaleString()}`, "Completed orders"],
          ["Total Orders", String(analyticsPendingCount + analyticsCompletedCount + analyticsCancelledCount), "All statuses"],
          ["Completed Orders", String(analyticsCompletedCount), "Sales included"],
          ["Pending Orders", String(analyticsPendingCount), "Not yet completed"],
          ["Cancelled Orders", String(analyticsCancelledCount), "Removed from sales"],
          ["Total Customers", String(analyticsCustomerCount), "Unique ordering customers"],
          ["Average Order Value", `₱${Math.round(analyticsAverageOrderValue).toLocaleString()}`, "Per completed order"],
          ["Best-Selling Product", analyticsBestProduct?.name || "No sales", analyticsBestProduct ? `${analyticsBestProduct.quantity} units sold` : "No completed sales"],
        ].map(([label, value, detail]) => (
          <article key={label}><span>{label}</span><strong>{value}</strong><small>{detail}</small></article>
        ))}
      </section>

      <div className="analytics-chart-grid">
        <section className="admin-panel analytics-chart-panel analytics-line-panel">
          <div className="admin-panel-heading"><div><span>Sales over time</span><h2>{analyticsRange === "year" ? "Monthly" : "Daily"} sales trend</h2></div></div>
          <div className="analytics-line-chart">
            {salesTrend.map((item, index) => (
              <div className="analytics-line-point" key={`${item.label}-${index}`}>
                <i style={{ height: `${Math.max(3, (item.total / maxTrend) * 100)}%` }} title={`₱${item.total.toLocaleString()}`} />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="admin-panel analytics-chart-panel">
          <div className="admin-panel-heading"><div><span>Product performance</span><h2>Best-selling products</h2></div></div>
          <div className="analytics-horizontal-bars">
            {analyticsProductSales.slice(0, 8).map((item) => (
              <div key={item.name}>
                <div><span>{item.name}</span><strong>₱{item.sales.toLocaleString()}</strong></div>
                <i><b style={{ width: `${(item.sales / maxProductSales) * 100}%` }} /></i>
              </div>
            ))}
            {analyticsProductSales.every((item) => item.sales === 0) && <p className="admin-empty-copy">No product sales in this range.</p>}
          </div>
        </section>

        <section className="admin-panel analytics-chart-panel">
          <div className="admin-panel-heading"><div><span>Order status</span><h2>Distribution</h2></div></div>
          <div className="analytics-doughnut-layout">
            <div className="analytics-doughnut" style={{ background: `conic-gradient(${statusGradient})` }}><span>{analyticsPendingCount + analyticsCompletedCount + analyticsCancelledCount}<small>orders</small></span></div>
            <div className="analytics-legend">
              {analyticsStatusDistribution.map(([label, count], index) => (
                <div key={label}><i style={{ background: statusColors[index] }} /><span>{label}</span><strong>{count}</strong></div>
              ))}
            </div>
          </div>
        </section>

        <section className="admin-panel analytics-chart-panel">
          <div className="admin-panel-heading"><div><span>Category performance</span><h2>Sales contribution</h2></div></div>
          <div className="analytics-horizontal-bars">
            {analyticsCategorySales.slice(0, 8).map((item) => (
              <div key={item.category}>
                <div><span>{item.category}</span><strong>₱{item.sales.toLocaleString()}</strong></div>
                <i><b style={{ width: `${Math.max(3, (item.sales / Math.max(1, analyticsCategorySales[0]?.sales || 1)) * 100)}%` }} /></i>
              </div>
            ))}
            {analyticsCategorySales.every((item) => item.sales === 0) && <p className="admin-empty-copy">No category sales in this range.</p>}
          </div>
        </section>

        <section className="admin-panel analytics-chart-panel analytics-payments">
          <div className="admin-panel-heading"><div><span>Payment methods</span><h2>Order distribution</h2></div></div>
          <div className="analytics-payment-bars">
            {analyticsPaymentDistribution.map((item) => {
              const total = Math.max(1, analyticsPaymentDistribution.reduce((sum, entry) => sum + entry.count, 0))
              return (
                <div key={item.method}>
                  <div><span>{item.method}</span><strong>{item.count}</strong></div>
                  <i><b style={{ width: `${(item.count / total) * 100}%` }} /></i>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <div className="chat-wrap admin-analytics-chat">
        {chatOpen && (
          <div className="chat-panel">
            <div className="chat-head">
              <span><Icon name="chart" /></span>
              <div>
                <strong>Business AI</strong>
                <small>{aiLoading ? "Analyzing sales data..." : "Sales analytics assistant"}</small>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Close Business AI">
                <Icon name="close" />
              </button>
            </div>
            <div className="chat-messages">
              {chatMessages.length === 0 && (
                <p className="bot">
                  Hi! Ask about aggregate sales, product, category, or payment trends. This uses Gemini Free; don't include customer names, contact details, or order IDs.
                </p>
              )}
              {chatMessages.map((message, index) => (
                <div key={`${message.role}-${index}`}>
                  <p className={message.role === "user" ? "user" : "bot"}>
                    {message.text}
                  </p>
                </div>
              ))}
              {aiLoading && <p className="bot ai-chat-loading" role="status">Analyzing database-derived analytics...</p>}
            </div>
            {chatSuggestionsOpen && chatMessages.length === 0 && (
              <div className="chat-options">
                {[
                  "Why did sales increase or decrease?",
                  "Which products generate the most sales?",
                  "What are the busiest ordering periods?",
                  "Which products have declining demand?",
                ].map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => {
                      setAiQuestion(question)
                      void generateInsights(question)
                    }}
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}
            <form
              className="chat-input"
              onSubmit={(event) => {
                event.preventDefault()
                const question = aiQuestion
                setAiQuestion("")
                void generateInsights(question)
              }}
            >
              <button
                className="chat-menu-button"
                type="button"
                onClick={() => setChatSuggestionsOpen((current) => !current)}
                aria-label={`${chatSuggestionsOpen ? "Hide" : "Show"} suggested questions`}
              >
                <Icon name="menu" />
              </button>
              <input
                value={aiQuestion}
                onChange={(event) => setAiQuestion(event.target.value)}
                placeholder="Ask about sales analytics..."
              />
              <button
                type="submit"
                disabled={aiLoading || !aiQuestion.trim()}
              >
                Send
              </button>
            </form>
          </div>
        )}
        <button
          className="chat-button"
          type="button"
          onClick={() => setChatOpen((current) => !current)}
          aria-label={`${chatOpen ? "Close" : "Open"} Business AI`}
        >
          <span className="riabot-mark">
            <Icon name={chatOpen ? "close" : "chart"} />
          </span>
          <span><strong>Business AI</strong></span>
        </button>
      </div>
    </div>
  )
}
