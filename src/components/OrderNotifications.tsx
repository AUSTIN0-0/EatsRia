import { useCallback, useEffect, useRef, useState } from "react"

import type { OrderNotification } from "../types"
import { apiRequest } from "../lib/backend"
import { Icon } from "./ui"

type NotificationResponse = {
  items: OrderNotification[]
  unreadCount: number
}

export function OrderNotifications({
  onOpenOrder,
}: {
  onOpenOrder: (notification: OrderNotification) => void
}) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<OrderNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [openingOrderId, setOpeningOrderId] = useState("")
  const [error, setError] = useState("")
  const rootRef = useRef<HTMLDivElement>(null)

  const loadNotifications = useCallback(async () => {
    try {
      const result = await apiRequest<NotificationResponse>("/notifications")
      setItems(Array.isArray(result.items) ? result.items : [])
      setUnreadCount(Number.isFinite(result.unreadCount) ? result.unreadCount : 0)
      setError("")
      return true
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Order notifications could not be loaded.",
      )
      return false
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadNotifications()
    const interval = window.setInterval(() => void loadNotifications(), 15000)
    return () => window.clearInterval(interval)
  }, [loadNotifications])

  useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", closeOnOutsideClick)
    return () => document.removeEventListener("mousedown", closeOnOutsideClick)
  }, [])

  const openNotification = async (notification: OrderNotification) => {
    if (openingOrderId) return
    setOpeningOrderId(notification.orderId)
    try {
      await apiRequest("/notifications/read", {
        method: "POST",
        body: JSON.stringify({
          orderId: notification.orderId,
          ...(notification.userId ? { userId: notification.userId } : {}),
        }),
      })
      if (await loadNotifications()) setOpen(false)
    } catch (readError) {
      setError(
        readError instanceof Error
          ? readError.message
          : "The notification could not be marked as read.",
      )
    } finally {
      setOpeningOrderId("")
      onOpenOrder(notification)
    }
  }

  return (
    <div className="order-notifications" ref={rootRef}>
      <button
        type="button"
        className={`order-notifications-trigger${unreadCount ? " has-unread" : ""}`}
        aria-label={`Order notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        title="Order messages and notifications"
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="message" />
        {unreadCount > 0 && (
          <span className="order-notifications-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
      {open && (
        <section className="order-notifications-panel" aria-label="Order notifications">
          <header>
            <strong>Order notifications</strong>
            {unreadCount > 0 && <span>{unreadCount} unread</span>}
          </header>
          {error && <p className="order-notifications-error" role="alert">{error}</p>}
          {loading && items.length === 0 ? (
            <p className="order-notifications-empty">Loading notifications…</p>
          ) : items.length === 0 ? (
            <p className="order-notifications-empty">
              {error ? "Notifications are temporarily unavailable." : "You’re all caught up."}
            </p>
          ) : (
            <div className="order-notifications-list">
              {items.map((item) => (
                <button
                  type="button"
                  className="order-notification-item"
                  key={`${item.orderId}:${item.createdAt}`}
                  disabled={Boolean(openingOrderId)}
                  onClick={() => void openNotification(item)}
                >
                  <div className="order-notification-heading">
                    <strong>{item.subject || `Order ${item.orderId}`}</strong>
                    <span>{item.orderId}</span>
                  </div>
                  <p>{item.text || "Order update"}</p>
                  <div className="order-notification-meta">
                    <small>{item.senderName || item.senderRole}</small>
                    <time>
                      {new Date(item.createdAt).toLocaleString([], {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </time>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
