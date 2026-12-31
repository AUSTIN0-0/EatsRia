import { bodyLimit } from "npm:hono/body-limit";
import type { Hono } from "npm:hono";
import {
  MAX_ORDER_MESSAGES,
  appendOrderActivity,
  createOrderActivity,
  orderConversationSubject,
} from "./order_workflow.ts";

const PREFIX = "/make-server-ace761ff";
const PAYMENT_PROOF_BUCKET = "payment-proofs";
const GUEST_TOKEN_PATTERN = /^[0-9a-f-]{72}$/i;
const ORDER_ID_PATTERN = /^EATS-[0-9A-F]{32}$/i;
const MAX_PAYMENT_PROOF_BYTES = 2 * 1024 * 1024;
const MAX_ORDER_MESSAGE_LENGTH = 2000;
const MAX_ORDER_SUBJECT_LENGTH = 120;

const orderWithoutMessages = (order: any) => {
  const { messages: _messages, ...safeOrder } = order || {};
  return safeOrder;
};

type RouteDependencies = {
  adminClient: () => any;
  get: (key: string) => Promise<any>;
  set: (key: string, value: any) => Promise<void>;
  sha256: (value: string) => Promise<string>;
  requireUser: (context: any) => Promise<any>;
  requireOperations: (context: any) => Promise<any>;
  requireAdmin: (context: any) => Promise<any>;
  parseImageData: (
    value: unknown,
    maxBytes: number,
  ) => {
    bytes: Uint8Array;
    contentType: string;
    extension: string;
  } | null;
};

const parseBody = async (context: any) => {
  try {
    const value = await context.req.json();
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
};

const isOrderRecord = (order: any, orderId: string) =>
  order && String(order.id || "").toUpperCase() === orderId.toUpperCase();

export function registerKvOrderWorkflowRoutes(
  app: Hono,
  {
    adminClient,
    get,
    set,
    sha256,
    requireUser,
    requireOperations,
    requireAdmin,
    parseImageData,
  }: RouteDependencies,
) {
  app.use(`${PREFIX}/orders/*/balance-payment`, bodyLimit({
    maxSize: 3 * 1024 * 1024,
    onError: (context) =>
      context.json({ error: "Payment proof must be 2 MB or smaller." }, 413),
  }));
  app.use(`${PREFIX}/guest/orders/*/balance-payment`, bodyLimit({
    maxSize: 3 * 1024 * 1024,
    onError: (context) =>
      context.json({ error: "Payment proof must be 2 MB or smaller." }, 413),
  }));

  const readGuestOrder = async (orderId: string, guestTokenHash: string) =>
    await adminClient().rpc("eats_ria_get_kv_guest_order", {
      p_order_id: orderId,
      p_guest_token_hash: guestTokenHash,
    });

  const getGuestAccess = async (context: any) => {
    const guestToken = context.req.header("X-Guest-Order-Token") || "";
    const orderId = String(context.req.param("orderId") || "").toUpperCase();
    if (!GUEST_TOKEN_PATTERN.test(guestToken) || !ORDER_ID_PATTERN.test(orderId)) {
      return { response: context.json({ error: "Order not found." }, 404) };
    }
    const guestTokenHash = await sha256(guestToken);
    const result = await readGuestOrder(orderId, guestTokenHash);
    if (result.error) {
      console.error("Guest order workflow lookup failed.", result.error.code);
      return {
        response: context.json({
          error: "Order access is temporarily unavailable.",
        }, 503),
      };
    }
    if (!result.data || !isOrderRecord(result.data, orderId)) {
      return { response: context.json({ error: "Order not found." }, 404) };
    }
    const ownerId = String(result.data.userId || `guest-${guestTokenHash}`);
    const key = `order:${ownerId}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId)) {
      return { response: context.json({ error: "Order not found." }, 404) };
    }
    return { guestTokenHash, key, order };
  };

  const saveMessage = async (
    context: any,
    key: string,
    order: any,
    senderRole: "ADMIN" | "STAFF" | "CUSTOMER",
    senderName: string,
  ) => {
    const data = await parseBody(context);
    if (!data) return context.json({ error: "A valid message is required." }, 400);
    const allowed = new Set(["subject", "text", "courierTrackingUrl"]);
    if (Object.keys(data).some((field) => !allowed.has(field))) {
      return context.json({ error: "Unsupported message fields." }, 400);
    }
    const subjectProvided = Object.prototype.hasOwnProperty.call(data, "subject");
    if (subjectProvided && typeof data.subject !== "string") {
      return context.json({ error: "A valid conversation subject is required." }, 400);
    }
    const requestedSubject = typeof data.subject === "string"
      ? data.subject.trim()
      : "";
    if (subjectProvided && !requestedSubject) {
      return context.json({ error: "A conversation subject is required." }, 400);
    }
    if (requestedSubject.length > MAX_ORDER_SUBJECT_LENGTH) {
      return context.json({
        error: `Conversation subjects must be ${MAX_ORDER_SUBJECT_LENGTH} characters or fewer.`,
      }, 400);
    }
    const existingSubject = orderConversationSubject(order);
    if (existingSubject && requestedSubject && requestedSubject !== existingSubject) {
      return context.json({
        error: "Replies must keep the existing conversation subject.",
      }, 409);
    }
    const threadSubject = existingSubject || requestedSubject;
    const text = String(data.text || "").trim();
    const courierTrackingUrl = String(data.courierTrackingUrl || "").trim();
    if (!text && !courierTrackingUrl) {
      return context.json({ error: "Enter a message or courier tracking link." }, 400);
    }
    if (text.length > MAX_ORDER_MESSAGE_LENGTH) {
      return context.json({
        error: `Messages must be ${MAX_ORDER_MESSAGE_LENGTH} characters or fewer.`,
      }, 400);
    }
    if (courierTrackingUrl && senderRole === "CUSTOMER") {
      return context.json({
        error: "Only Staff or Admin can send a courier tracking link.",
      }, 403);
    }
    if (courierTrackingUrl) {
      try {
        const parsed = new URL(courierTrackingUrl);
        if (
          parsed.protocol !== "https:" ||
          courierTrackingUrl.length > 2048
        ) {
          throw new Error("Invalid tracking URL.");
        }
      } catch {
        return context.json({
          error: "Courier tracking links must be valid HTTPS URLs.",
        }, 400);
      }
    }
    const currentMessages = Array.isArray(order.messages) ? order.messages : [];
    if (currentMessages.length >= MAX_ORDER_MESSAGES) {
      return context.json({
        error: "This order message history is full. Contact an administrator.",
      }, 409);
    }
    const message = createOrderActivity(
      senderRole,
      senderName || (senderRole === "CUSTOMER" ? "Customer" : "Staff"),
      text,
      courierTrackingUrl,
      existingSubject ? "" : threadSubject,
    );
    const nextOrder = appendOrderActivity(order, message);
    await set(key, nextOrder);
    return context.json({ messages: nextOrder.messages, subject: threadSubject });
  };

  const submitBalancePayment = async (
    context: any,
    key: string,
    order: any,
    data: any,
  ) => {
    const allowed = new Set(["paymentProofData", "proofName"]);
    if (
      !data ||
      Object.keys(data).some((field) => !allowed.has(field)) ||
      !String(data.paymentProofData || "")
    ) {
      return context.json({ error: "A valid balance payment proof is required." }, 400);
    }
    if (
      (Array.isArray(order.messages) ? order.messages : []).length >=
        MAX_ORDER_MESSAGES
    ) {
      return context.json({
        error: "This order message history is full. Contact an administrator.",
      }, 409);
    }
    const remainingBalance = Number(
      order.remainingBalance ??
        Math.max(
          0,
          Number(order.total || 0) - Number(order.verifiedDownpayment || 0),
        ),
    );
    if (
      order.paymentMethod === "COD/COP" ||
      Number(order.verifiedDownpayment || 0) <= 0 ||
      remainingBalance <= 0 ||
      order.balancePaymentStatus === "PAID" ||
      order.balancePaymentStatus === "FOR VERIFICATION" ||
      ["PENDING", "APPROVED", "REFUNDED"].includes(
        String(order.refundRequest?.status || ""),
      ) ||
      ["CANCELLED", "COMPLETED"].includes(String(order.status || ""))
    ) {
      return context.json({
        error: "This order is not currently accepting a balance payment.",
      }, 409);
    }
    const proof = parseImageData(data.paymentProofData, MAX_PAYMENT_PROOF_BYTES);
    if (!proof) {
      return context.json({
        error: "Payment proof must be a valid JPG or PNG image up to 2 MB.",
      }, 400);
    }
    const ownerId = String(order.userId || "");
    const proofPath =
      `${ownerId}/${order.id}/balance-payment-proof.${proof.extension}`;
    const { error } = await adminClient()
      .storage
      .from(PAYMENT_PROOF_BUCKET)
      .upload(proofPath, proof.bytes, {
        contentType: proof.contentType,
        upsert: true,
      });
    if (error) {
      console.error("Balance payment proof upload failed.", error.message);
      return context.json({
        error: "The balance payment proof could not be saved.",
      }, 503);
    }
    const now = new Date().toISOString();
    const nextOrder = {
      ...order,
      balancePaymentProofPath: proofPath,
      balancePaymentProofName: String(data.proofName || "Balance payment proof")
        .replace(/[\u0000-\u001f]/g, "").slice(0, 255),
      balancePaymentAmount: remainingBalance,
      remainingBalance,
      balancePaymentStatus: "FOR VERIFICATION",
      balancePaymentSubmittedAt: now,
      updatedAt: now,
    };
    const withActivity = appendOrderActivity(
      nextOrder,
      createOrderActivity(
        "SYSTEM",
        "EATS Ria",
        `Balance payment proof submitted for ₱${remainingBalance.toLocaleString()}. Waiting for staff verification.`,
      ),
    );
    await set(key, withActivity);
    return context.json({ order: orderWithoutMessages(withActivity) });
  };

  app.get(`${PREFIX}/admin/orders/:userId/:orderId/messages`, async (context) => {
    const auth = await requireOperations(context);
    if ("response" in auth) return auth.response;
    const orderId = String(context.req.param("orderId") || "");
    const key = `order:${context.req.param("userId")}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId)) {
      return context.json({ error: "Order not found." }, 404);
    }
    return context.json({
      messages: Array.isArray(order.messages) ? order.messages : [],
      subject: orderConversationSubject(order),
    });
  });

  app.post(`${PREFIX}/admin/orders/:userId/:orderId/messages`, async (context) => {
    const auth = await requireOperations(context);
    if ("response" in auth) return auth.response;
    const orderId = String(context.req.param("orderId") || "");
    const key = `order:${context.req.param("userId")}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId)) {
      return context.json({ error: "Order not found." }, 404);
    }
    return await saveMessage(
      context,
      key,
      order,
      auth.profile.role,
      auth.profile.fullName,
    );
  });

  app.get(`${PREFIX}/orders/:orderId/messages`, async (context) => {
    const auth = await requireUser(context);
    if ("response" in auth) return auth.response;
    if (auth.profile.role !== "CUSTOMER") {
      return context.json({ error: "Customer account access is required." }, 403);
    }
    const orderId = String(context.req.param("orderId") || "");
    const key = `order:${auth.user.id}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId) || String(order.userId || "") !== auth.user.id) {
      return context.json({ error: "Order not found." }, 404);
    }
    return context.json({
      messages: Array.isArray(order.messages) ? order.messages : [],
      subject: orderConversationSubject(order),
      order: orderWithoutMessages(order),
    });
  });

  app.post(`${PREFIX}/orders/:orderId/messages`, async (context) => {
    const auth = await requireUser(context);
    if ("response" in auth) return auth.response;
    if (auth.profile.role !== "CUSTOMER") {
      return context.json({ error: "Customer account access is required." }, 403);
    }
    const orderId = String(context.req.param("orderId") || "");
    const key = `order:${auth.user.id}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId) || String(order.userId || "") !== auth.user.id) {
      return context.json({ error: "Order not found." }, 404);
    }
    return await saveMessage(
      context,
      key,
      order,
      "CUSTOMER",
      auth.profile.fullName,
    );
  });

  app.get(`${PREFIX}/guest/orders/:orderId/messages`, async (context) => {
    const access = await getGuestAccess(context);
    if ("response" in access) return access.response;
    return context.json({
      messages: Array.isArray(access.order.messages) ? access.order.messages : [],
      subject: orderConversationSubject(access.order),
      order: orderWithoutMessages(access.order),
    });
  });

  app.post(`${PREFIX}/guest/orders/:orderId/messages`, async (context) => {
    const access = await getGuestAccess(context);
    if ("response" in access) return access.response;
    return await saveMessage(
      context,
      access.key,
      access.order,
      "CUSTOMER",
      access.order.customerName,
    );
  });

  app.post(`${PREFIX}/orders/:orderId/balance-payment`, async (context) => {
    const auth = await requireUser(context);
    if ("response" in auth) return auth.response;
    if (auth.profile.role !== "CUSTOMER") {
      return context.json({ error: "Customer account access is required." }, 403);
    }
    const orderId = String(context.req.param("orderId") || "");
    const key = `order:${auth.user.id}:${orderId}`;
    const order = await get(key);
    if (!isOrderRecord(order, orderId) || String(order.userId || "") !== auth.user.id) {
      return context.json({ error: "Order not found." }, 404);
    }
    return await submitBalancePayment(context, key, order, await parseBody(context));
  });

  app.post(`${PREFIX}/guest/orders/:orderId/balance-payment`, async (context) => {
    const access = await getGuestAccess(context);
    if ("response" in access) return access.response;
    return await submitBalancePayment(
      context,
      access.key,
      access.order,
      await parseBody(context),
    );
  });

  app.post(
    `${PREFIX}/admin/orders/:userId/:orderId/verify-balance-payment`,
    async (context) => {
      const auth = await requireOperations(context);
      if ("response" in auth) return auth.response;
      const userId = String(context.req.param("userId") || "");
      const orderId = String(context.req.param("orderId") || "");
      const key = `order:${userId}:${orderId}`;
      const order = await get(key);
      if (
        !isOrderRecord(order, orderId) ||
        String(order.userId || "") !== userId
      ) {
        return context.json({ error: "Order not found." }, 404);
      }
      if (
        order.balancePaymentStatus !== "FOR VERIFICATION" ||
        !order.balancePaymentProofPath ||
        Number(order.balancePaymentAmount || 0) <= 0 ||
        Number(order.balancePaymentAmount) !== Number(order.remainingBalance || 0) ||
        ["PENDING", "APPROVED", "REFUNDED"].includes(
          String(order.refundRequest?.status || ""),
        )
      ) {
        return context.json({
          error: "This order has no valid balance payment awaiting verification.",
        }, 409);
      }
      const amount = Number(order.balancePaymentAmount);
      const now = new Date().toISOString();
      const currentMessages = Array.isArray(order.messages) ? order.messages : [];
      if (currentMessages.length >= MAX_ORDER_MESSAGES) {
        return context.json({
          error: "This order message history is full. Contact an administrator.",
        }, 409);
      }
      const nextOrder = appendOrderActivity(
        {
          ...order,
          balancePaymentStatus: "PAID",
          verifiedBalancePayment: amount,
          balancePaymentVerifiedAt: now,
          remainingBalance: 0,
          paymentStatus: "PAID",
        },
        createOrderActivity(
          "SYSTEM",
          "EATS Ria",
          `Staff verified the remaining payment of ₱${amount.toLocaleString()}. Your order is fully paid.`,
        ),
      );
      await set(key, nextOrder);
      return context.json({ order: orderWithoutMessages(nextOrder) });
    },
  );

  app.get(
    `${PREFIX}/admin/orders/:userId/:orderId/balance-payment-proof`,
    async (context) => {
      const auth = await requireOperations(context);
      if ("response" in auth) return auth.response;
      const userId = String(context.req.param("userId") || "");
      const orderId = String(context.req.param("orderId") || "");
      const order = await get(`order:${userId}:${orderId}`);
      if (
        !isOrderRecord(order, orderId) ||
        String(order.userId || "") !== userId
      ) {
        return context.json({ error: "Order not found." }, 404);
      }
      if (!order.balancePaymentProofPath) {
        return context.json({ error: "No balance payment receipt uploaded." }, 404);
      }
      const { data, error } = await adminClient()
        .storage
        .from(PAYMENT_PROOF_BUCKET)
        .createSignedUrl(String(order.balancePaymentProofPath), 5 * 60);
      if (error || !data?.signedUrl) {
        return context.json({
          error: "The balance payment receipt could not be opened.",
        }, 404);
      }
      return context.json({
        paymentProofUrl: data.signedUrl,
        expiresIn: 5 * 60,
      });
    },
  );

  app.post(
    `${PREFIX}/admin/orders/:userId/:orderId/refund-request`,
    async (context) => {
      const auth = await requireOperations(context);
      if ("response" in auth) return auth.response;
      if (auth.profile.role !== "STAFF") {
        return context.json({
          error: "Only Staff can submit a refund request for Admin approval.",
        }, 403);
      }
      const userId = String(context.req.param("userId") || "");
      const orderId = String(context.req.param("orderId") || "");
      const key = `order:${userId}:${orderId}`;
      const order = await get(key);
      if (
        !isOrderRecord(order, orderId) ||
        String(order.userId || "") !== userId
      ) {
        return context.json({ error: "Order not found." }, 404);
      }
      const data = await parseBody(context);
      if (
        !data ||
        Object.keys(data).some((field) => field !== "reason")
      ) {
        return context.json({ error: "A refund reason is required." }, 400);
      }
      const reason = String(data.reason || "").trim();
      if (!reason || reason.length > 500) {
        return context.json({
          error: "Enter a refund reason of 500 characters or fewer.",
        }, 400);
      }
      const previousStatus = String(order.refundRequest?.status || "");
      if (["PENDING", "APPROVED", "REFUNDED"].includes(previousStatus)) {
        return context.json({ error: "A refund request is already active." }, 409);
      }
      const total = Number(order.total || 0);
      const verifiedDownpayment = Math.max(0, Number(order.verifiedDownpayment || 0));
      const verifiedBalancePayment = Math.max(0, Number(order.verifiedBalancePayment || 0));
      const paidAmount = Math.min(
        total,
        verifiedDownpayment + verifiedBalancePayment ||
          (order.paymentStatus === "PAID" ? total : 0),
      );
      if (paidAmount <= 0 || order.paymentStatus === "REFUNDED") {
        return context.json({
          error: "There is no verified payment available to refund.",
        }, 409);
      }
      const currentMessages = Array.isArray(order.messages) ? order.messages : [];
      if (currentMessages.length >= MAX_ORDER_MESSAGES) {
        return context.json({
          error: "This order message history is full. Contact an administrator.",
        }, 409);
      }
      const now = new Date().toISOString();
      const nextOrder = appendOrderActivity(
        {
          ...order,
          refundRequest: {
            status: "PENDING",
            amount: paidAmount,
            reason,
            requestedAt: now,
            requestedByName: auth.profile.fullName,
          },
        },
        createOrderActivity(
          "SYSTEM",
          "EATS Ria",
          `A refund of ₱${paidAmount.toLocaleString()} was requested and is awaiting Admin approval.`,
        ),
      );
      await set(key, nextOrder);
      return context.json({ order: orderWithoutMessages(nextOrder) });
    },
  );

  app.post(
    `${PREFIX}/admin/orders/:userId/:orderId/refund-decision`,
    async (context) => {
      const auth = await requireAdmin(context);
      if ("response" in auth) return auth.response;
      const userId = String(context.req.param("userId") || "");
      const orderId = String(context.req.param("orderId") || "");
      const key = `order:${userId}:${orderId}`;
      const order = await get(key);
      if (
        !isOrderRecord(order, orderId) ||
        String(order.userId || "") !== userId
      ) {
        return context.json({ error: "Order not found." }, 404);
      }
      const data = await parseBody(context);
      const decision = String(data?.decision || "");
      const reason = String(data?.reason || "").trim();
      if (
        !data ||
        !["APPROVE", "REJECT"].includes(decision) ||
        Object.keys(data).some((field) =>
          !["decision", "reason"].includes(field)
        ) ||
        (decision === "REJECT" && (!reason || reason.length > 500)) ||
        (decision === "APPROVE" && reason.length > 500)
      ) {
        return context.json({
          error: "Select approve or reject and provide a valid reason when rejecting.",
        }, 400);
      }
      if (order.refundRequest?.status !== "PENDING") {
        return context.json({ error: "No refund request is awaiting approval." }, 409);
      }
      const currentMessages = Array.isArray(order.messages) ? order.messages : [];
      if (currentMessages.length >= MAX_ORDER_MESSAGES) {
        return context.json({
          error: "This order message history is full. Contact an administrator.",
        }, 409);
      }
      const approved = decision === "APPROVE";
      const now = new Date().toISOString();
      const nextOrder = appendOrderActivity(
        {
          ...order,
          refundRequest: {
            ...order.refundRequest,
            status: approved ? "APPROVED" : "REJECTED",
            decidedAt: now,
            decidedByName: auth.profile.fullName,
            decisionReason: reason,
          },
        },
        createOrderActivity(
          "SYSTEM",
          "EATS Ria",
          approved
            ? `Admin approved the ₱${Number(order.refundRequest.amount).toLocaleString()} refund. Staff will confirm when it has been sent.`
            : `Admin declined the refund request.${reason ? ` Reason: ${reason}` : ""}`,
        ),
      );
      await set(key, nextOrder);
      return context.json({ order: orderWithoutMessages(nextOrder) });
    },
  );

  app.post(
    `${PREFIX}/admin/orders/:userId/:orderId/refund-sent`,
    async (context) => {
      const auth = await requireOperations(context);
      if ("response" in auth) return auth.response;
      if (auth.profile.role !== "STAFF") {
        return context.json({
          error: "Only Staff can record that an approved refund was sent.",
        }, 403);
      }
      const userId = String(context.req.param("userId") || "");
      const orderId = String(context.req.param("orderId") || "");
      const key = `order:${userId}:${orderId}`;
      const order = await get(key);
      if (
        !isOrderRecord(order, orderId) ||
        String(order.userId || "") !== userId
      ) {
        return context.json({ error: "Order not found." }, 404);
      }
      if (order.refundRequest?.status !== "APPROVED") {
        return context.json({
          error: "An Admin-approved refund is required before marking it sent.",
        }, 409);
      }
      const currentMessages = Array.isArray(order.messages) ? order.messages : [];
      if (currentMessages.length >= MAX_ORDER_MESSAGES) {
        return context.json({
          error: "This order message history is full. Contact an administrator.",
        }, 409);
      }
      const now = new Date().toISOString();
      const nextOrder = appendOrderActivity(
        {
          ...order,
          status: ["COMPLETED", "CANCELLED"].includes(String(order.status || ""))
            ? order.status
            : "CANCELLED",
          paymentStatus: "REFUNDED",
          refundRequest: {
            ...order.refundRequest,
            status: "REFUNDED",
            refundedAt: now,
            refundedByName: auth.profile.fullName,
          },
        },
        createOrderActivity(
          "SYSTEM",
          "EATS Ria",
          `The approved refund of ₱${Number(order.refundRequest.amount).toLocaleString()} has been sent.`,
        ),
      );
      await set(key, nextOrder);
      return context.json({ order: orderWithoutMessages(nextOrder) });
    },
  );
}
