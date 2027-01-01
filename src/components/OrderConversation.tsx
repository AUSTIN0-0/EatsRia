import { useEffect, useRef, useState } from "react"

import { Button } from "./ui"
import { apiRequest } from "../lib/backend"
import type { Order, OrderActivity } from "../types"

type OrderConversationProps = {
  order: Order
  viewerRole: "ADMIN" | "STAFF" | "CUSTOMER"
  guestToken?: string
  onOrderUpdate?: (order: Order) => void
}

export function OrderConversation({
  order,
  viewerRole,
  guestToken = "",
  onOrderUpdate,
}: OrderConversationProps) {
  const [messages, setMessages] = useState<OrderActivity[]>([])
  const [threadSubject, setThreadSubject] = useState("")
  const [draftSubject, setDraftSubject] = useState("")
  const [text, setText] = useState("")
  const [courierTrackingUrl, setCourierTrackingUrl] = useState("")
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const onOrderUpdateRef = useRef(onOrderUpdate)
  onOrderUpdateRef.current = onOrderUpdate

  const operationsViewer = viewerRole !== "CUSTOMER"
  const showCourierLinkField =
    operationsViewer && order.status === "OUT FOR DELIVERY"
  const guestViewer = viewerRole === "CUSTOMER" && Boolean(guestToken)
  const endpoint = operationsViewer
    ? `/admin/orders/${encodeURIComponent(order.userId || "")}/${encodeURIComponent(order.id)}/messages`
    : guestViewer
      ? `/guest/orders/${encodeURIComponent(order.id)}/messages`
      : `/orders/${encodeURIComponent(order.id)}/messages`
  const requestOptions = guestViewer
    ? { headers: { "X-Guest-Order-Token": guestToken } }
    : undefined

  useEffect(() => {
    let active = true
    let markedRead = false
    const loadMessages = async () => {
      try {
        const result = await apiRequest<{
          messages: OrderActivity[]
          subject?: string
          order?: Order
        }>(endpoint, requestOptions)
        if (!active) return
        setMessages(Array.isArray(result.messages) ? result.messages : [])
        setThreadSubject(result.subject || "")
        if (result.order) onOrderUpdateRef.current?.(result.order)
        if (!guestViewer && !markedRead) {
          await apiRequest("/notifications/read", {
            method: "POST",
            body: JSON.stringify({
              orderId: order.id,
              ...(operationsViewer && order.userId ? { userId: order.userId } : {}),
            }),
          })
          markedRead = true
        }
        setError("")
      } catch (loadError) {
        if (!active) return
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Order messages could not be loaded.",
        )
      } finally {
        if (active) setLoading(false)
      }
    }
    setLoading(true)
    void loadMessages()
    const interval = window.setInterval(() => void loadMessages(), 15000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [endpoint, guestToken])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ block: "end" })
  }, [messages.length])

  useEffect(() => {
    setCourierTrackingUrl("")
  }, [order.id, showCourierLinkField])

  const sendMessage = async () => {
    const courierLink = showCourierLinkField ? courierTrackingUrl.trim() : ""
    if (
      sending ||
      (!text.trim() && !courierLink) ||
      (!threadSubject && !draftSubject.trim())
    ) {
      return
    }
    setSending(true)
    setError("")
    try {
      const sent = await apiRequest<{ subject?: string }>(endpoint, {
        method: "POST",
        body: JSON.stringify({
          subject: threadSubject || draftSubject.trim(),
          text: text.trim(),
          ...(courierLink ? { courierTrackingUrl: courierLink } : {}),
        }),
        ...(requestOptions || {}),
      })
      if (sent.subject) setThreadSubject(sent.subject)
      setDraftSubject("")
      setText("")
      setCourierTrackingUrl("")
      const result = await apiRequest<{
        messages: OrderActivity[]
        subject?: string
        order?: Order
      }>(
        endpoint,
        requestOptions,
      )
      setMessages(Array.isArray(result.messages) ? result.messages : [])
      setThreadSubject(result.subject || "")
      if (result.order) onOrderUpdateRef.current?.(result.order)
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Your message could not be sent.",
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <section className="order-conversation" aria-label={`Messages for order ${order.id}`}>
      <div className="order-conversation-heading">
        <div>
          <strong>Order conversation</strong>
          <small>Sent messages and replies stay together in this thread.</small>
        </div>
        <span>{order.status}</span>
      </div>
      <div className="order-conversation-thread-subject">
        <span>Conversation subject</span>
        <strong>
          {threadSubject ||
            (messages.length
              ? "Add a subject when you reply."
              : "Add a subject to start this conversation.")}
        </strong>
      </div>
      <div className="order-conversation-history-heading">
        <strong>Conversation history</strong>
        <span>{messages.length} {messages.length === 1 ? "entry" : "entries"}</span>
      </div>
      <div className="order-conversation-messages" aria-live="polite">
        {messages.map((message) => (
          <article
            className={`order-message order-message-${message.senderRole.toLowerCase()}`}
            key={message.id}
          >
            <div>
              <div className="order-message-sender">
                <strong>{message.senderName || message.senderRole}</strong>
                <small>
                  {message.senderRole === "SYSTEM"
                    ? "Order update"
                    : message.senderRole === "CUSTOMER"
                      ? "Customer"
                      : message.senderRole === "ADMIN"
                        ? "Admin"
                        : "Staff"}
                </small>
              </div>
              <time>{new Date(message.createdAt).toLocaleString()}</time>
            </div>
            {message.text && <p>{message.text}</p>}
            {message.courierTrackingUrl && (
              <a href={message.courierTrackingUrl} target="_blank" rel="noreferrer">
                Open courier tracking
              </a>
            )}
          </article>
        ))}
        {!loading && messages.length === 0 && (
          <p className="order-conversation-empty">No messages yet.</p>
        )}
        {loading && messages.length === 0 && (
          <p className="order-conversation-empty">Loading messages…</p>
        )}
        <div ref={messagesEndRef} />
      </div>
      {error && <p className="order-conversation-error" role="alert">{error}</p>}
      <div className="order-conversation-composer">
        <strong className="order-conversation-compose-title">
          {operationsViewer
            ? threadSubject ? "Reply to customer" : "Message the customer"
            : threadSubject ? "Reply to staff" : "Message staff"}
        </strong>
        {!threadSubject && (
          <label>
            Subject
            <input
              className="order-message-input"
              type="text"
              maxLength={120}
              value={draftSubject}
              disabled={loading}
              onChange={(event) => setDraftSubject(event.target.value)}
              placeholder="Enter a subject for this conversation"
              required
            />
            <small>This subject will be shared by all replies in this order thread.</small>
          </label>
        )}
        <label>
          Message
          <textarea
            className="order-message-input"
            rows={4}
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={operationsViewer ? "Type a question or update here…" : "Type your reply here…"}
          />
        </label>
        {showCourierLinkField && (
          <label>
            Courier tracking/details link
            <input
              className="order-message-input"
              type="url"
              maxLength={2048}
              value={courierTrackingUrl}
              onChange={(event) => setCourierTrackingUrl(event.target.value)}
              placeholder="Paste the courier's HTTPS tracking/details link"
            />
            <small>
              Add a message or send the link by itself. Customers can open it from this conversation.
            </small>
          </label>
        )}
        <Button
          disabled={
            sending ||
            loading ||
            (!text.trim() &&
              !(showCourierLinkField && courierTrackingUrl.trim())) ||
            (!threadSubject && !draftSubject.trim())
          }
          onClick={() => void sendMessage()}
        >
          {sending ? "Sending…" : "Send message"}
        </Button>
      </div>
    </section>
  )
}
