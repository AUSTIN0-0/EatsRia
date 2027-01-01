export type OrderActivityRole = "ADMIN" | "STAFF" | "CUSTOMER" | "SYSTEM";
export type OrderNotificationRole = Exclude<OrderActivityRole, "SYSTEM">;

export type OrderActivity = {
  id: string;
  senderRole: OrderActivityRole;
  senderName: string;
  text: string;
  subject?: string;
  courierTrackingUrl?: string;
  createdAt: string;
  notificationRoles?: OrderNotificationRole[];
};

export const MAX_ORDER_MESSAGES = 100;

export const orderConversationSubject = (order: any) => {
  const messages = Array.isArray(order?.messages) ? order.messages : [];
  const subjectMessage = messages.find((message: any) =>
    typeof message?.subject === "string" && message.subject.trim()
  );
  return subjectMessage?.subject.trim() || "";
};

export const createOrderActivity = (
  senderRole: OrderActivityRole,
  senderName: string,
  text: string,
  courierTrackingUrl = "",
  subject = "",
  notificationRoles: OrderNotificationRole[] = [],
): OrderActivity => ({
  id: crypto.randomUUID(),
  senderRole,
  senderName,
  text,
  ...(subject ? { subject } : {}),
  ...(courierTrackingUrl ? { courierTrackingUrl } : {}),
  createdAt: new Date().toISOString(),
  ...(notificationRoles.length ? { notificationRoles } : {}),
});

export const appendOrderActivity = (order: any, activity: OrderActivity) => ({
  ...order,
  messages: [
    ...(Array.isArray(order.messages) ? order.messages : []),
    activity,
  ],
  updatedAt: activity.createdAt,
});

export const orderStatusNotification = (
  status: string,
  fulfillment: string,
) => {
  if (status === "PREPARING") return "Your order is now being baked and prepared.";
  if (status === "READY FOR PICKUP / DELIVERY") {
    return fulfillment === "Personal Pickup"
      ? "Your order is ready for pickup."
      : "Your order is ready for delivery.";
  }
  if (status === "OUT FOR DELIVERY") return "Your order is on the way.";
  if (status === "COMPLETED") {
    return fulfillment === "Personal Pickup"
      ? "Your order has been picked up."
      : "Your order has been delivered.";
  }
  if (status === "CANCELLED") return "Your order has been cancelled.";
  return null;
};
