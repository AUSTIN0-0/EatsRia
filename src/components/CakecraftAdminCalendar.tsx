import { useState } from "react"
import { Order } from "../types"

export function CakecraftAdminCalendar({
  orders,
  openOrder,
}: {
  orders: Order[]
  openOrder: (id: string) => void
}) {
  const [month, setMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const isoDate = (y: number, m: number, d: number) =>
    String(y) + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0")
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const firstDayOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const relevantOrders = orders.filter((order) =>
    /^\d{4}-\d{2}-\d{2}$/.test(order.preferredDate || ""),
  )
  const monthOrders = relevantOrders.filter((order) =>
    order.preferredDate.startsWith(isoDate(year, monthIndex, 1).slice(0, 7)),
  )
  const activeDate = selectedDate?.startsWith(isoDate(year, monthIndex, 1).slice(0, 7))
    ? selectedDate
    : null
  const dayOrders = activeDate
    ? monthOrders.filter((order) => order.preferredDate === activeDate)
    : []
  const cells = Array.from(
    { length: Math.ceil((firstDayOffset + daysInMonth) / 7) * 7 },
    (_, i) => {
      const day = i - firstDayOffset + 1
      return day >= 1 && day <= daysInMonth ? day : null
    },
  )
  return (
    <section className="admin-panel cakecraft-admin-calendar">
      <div className="admin-panel-heading">
        <div>
          <span>Orders by preferred date</span>
          <h2>Production calendar</h2>
        </div>
        <div className="cakecraft-calendar-controls">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => {
              setMonth(new Date(year, monthIndex - 1, 1))
              setSelectedDate(null)
            }}
          >
            ‹
          </button>
          <strong>{month.toLocaleDateString("en-PH", { month: "long", year: "numeric" })}</strong>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => {
              setMonth(new Date(year, monthIndex + 1, 1))
              setSelectedDate(null)
            }}
          >
            ›
          </button>
        </div>
      </div>
      <p className="cakecraft-calendar-hint">
        Shows customer-requested fulfillment dates from existing orders. Tap a date to inspect the
        schedule.
      </p>
      <div className="cakecraft-calendar-grid" role="group" aria-label="Order dates calendar">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
          <span className="cakecraft-calendar-weekday" key={name}>
            {name}
          </span>
        ))}
        {cells.map((day, index) => {
          if (day === null)
            return <span className="cakecraft-calendar-empty" key={"empty-" + index} />
          const date = isoDate(year, monthIndex, day)
          const scheduled = monthOrders.filter((order) => order.preferredDate === date)
          return (
            <button
              type="button"
              key={date}
              className={
                "cakecraft-calendar-day " +
                (scheduled.length ? "has-orders " : "") +
                (activeDate === date ? "selected" : "")
              }
              aria-pressed={activeDate === date}
              aria-label={
                date + (scheduled.length ? ", " + scheduled.length + " orders" : ", no orders")
              }
              onClick={() => setSelectedDate(date)}
            >
              <strong>{day}</strong>
              {scheduled.length > 0 && (
                <small>
                  {scheduled.length} order{scheduled.length !== 1 ? "s" : ""}
                </small>
              )}
            </button>
          )
        })}
      </div>
      <div className="cakecraft-calendar-selected">
        {activeDate ? (
          <>
            <strong>
              {new Date(activeDate + "T12:00:00").toLocaleDateString("en-PH", {
                weekday: "long",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </strong>
            {dayOrders.length === 0 ? (
              <span>No orders scheduled for this date.</span>
            ) : (
              <div className="cakecraft-calendar-order-list">
                {dayOrders.map((order) => (
                  <button key={order.id} type="button" onClick={() => openOrder(order.id)}>
                    <b>{order.id}</b>
                    <span>
                      {order.customerName} · {order.preferredTime || "Time not set"}
                    </span>
                    <small>{order.status}</small>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <span>
            Select a date to see order numbers and customer schedules. {monthOrders.length} order
            {monthOrders.length !== 1 ? "s" : ""} this month.
          </span>
        )}
      </div>
    </section>
  )
}
