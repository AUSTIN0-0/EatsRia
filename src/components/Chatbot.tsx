import { useState } from "react"
import { apiRequest } from "../lib/backend"
import { Product } from "../types"
import { Icon } from "./ui"

type ChatMessage = { question: string; answer: string }

const privateDetailsPattern =
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|(?:\+?63|0)9(?:[\s().-]*\d){9}\b|\b\d{10,13}\b|\b(?:EATS|ORD|ORDER|TXN|RCPT)[-_#]?\s*[A-Z0-9-]{3,}\b/i
const privateRequestPattern =
  /\b(?:my|our|this|that)\s+(?:order|account|payment|address|profile)\b|\b(?:track|tracking|cancel|refund|order status|payment status|delivery status)\b/i
const privateDataReply =
  "I can’t look up or change private orders, accounts, or payments in chat. Please use Order Tracking or your Account page, or contact EATS Ria directly. Don’t share personal or payment details here."

export function Chatbot({
  embedded = false,
  products = [],
}: {
  embedded?: boolean
  products?: Product[]
}) {
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState("")
  const [suggestionsOpen, setSuggestionsOpen] = useState(true)
  const [geminiEnabled, setGeminiEnabled] = useState(false)
  const [showGeminiInfo, setShowGeminiInfo] = useState(false)
  const [sending, setSending] = useState(false)
  const replies: Record<string, string> = {
    "What cake is best for a birthday?":
      "Our Menu has birthday, minimalist, character, number, and other celebration cakes. Tell me the style or flavor you like and I can point you to the closest category.",
    "Can I customize a cake?":
      "Yes. Open a product to choose its available size, flavor, frosting, design, message, colors, theme, and reference details. Final availability and complex quotations still need EATS Ria confirmation.",
    "What payment methods are available?":
      "Checkout currently lists GCash, Metrobank, MariBank, and COD/COP where applicable. Payment and booking are not confirmed until EATS Ria verifies the required payment or proof.",
    "How does delivery work?":
      "You can choose pickup, EATS Ria Delivery, or a supported third-party courier. Coverage, schedule, and any fee must be confirmed for the specific order.",
    "How can I track my order?":
      "Signed-in customers can open Order Tracking and use their EATS Ria order number. I cannot access private order details in chat.",
    "What cakes fit a ₱1,500 budget?": "I can find cakes priced at ₱1,500 or below in the menu.",
    "What cakes are suitable for kids?":
      "I can suggest birthday or character cakes for children from our menu.",
    "How early should I order?":
      "Regular orders require at least 7 days. Rush orders require at least 3 days and add a ₱500 fee. Final charges are validated by the EATS Ria server.",
    "Do you have cakes for a debut?":
      "For an 18th birthday or debut, browse elegant, number, floral or personalized cake styles in the Menu. Share your color palette, theme, servings and preferred date. Complex debut designs require EATS Ria confirmation and quotation.",
    "Can I order a wedding cake?":
      "Wedding cakes can require a custom design and quotation. Tell EATS Ria the wedding date, number of guests, preferred tiers, flavors, venue and design references. Do not consider a date booked until EATS Ria confirms it.",
    "What cakes suit an anniversary?":
      "For anniversaries, consider minimalist, floral, heart-themed or personalized cakes. Browse the Menu and tell EATS Ria your preferred message, flavor and budget.",
    "Do you have cakes for christening or baptism?":
      "For baptism or christening, ask about pastel, simple, floral or themed designs. Availability and custom decorations must be confirmed by EATS Ria.",
    "Can you make a graduation cake?":
      "Graduation cakes can include school-color themes, graduation caps, names and congratulatory messages. Browse the listed products and ask EATS Ria about custom availability and pricing.",
    "Do you offer cakes for corporate events?":
      "For company events, provide the expected servings, event date, logo or branding request, flavors and budget. Branded designs and bulk orders need a direct quotation.",
    "Can I request a gender reveal cake?":
      "For gender reveal or baby shower cakes, share a design reference, size and event date. Confirm any special internal color or filling request directly with EATS Ria before paying.",
  }
  const includesAny = (text: string, terms: string[]) => terms.some((term) => text.includes(term))
  const responseFor = (message: string): string | null => {
    const text = message.toLocaleLowerCase()
    const budgetMatch = text.match(/(?:₱|php\s*)?([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(k)?/i)
    const budgetMention =
      /budget|below|under|less than|pababa|mababa|afford|pasok|1500|1,500|presyo/i.test(text)
    const budget =
      budgetMatch && budgetMention
        ? Number(budgetMatch[1].replace(/,/g, "")) * (budgetMatch[2] ? 1000 : 1)
        : budgetMention
          ? 1500
          : null
    const kidsMention = /kids|kid|bata|pambata|children|child|character|cartoon/i.test(text)
    if (budget !== null || kidsMention) {
      const candidateProducts = products.filter(
        (p) => p.available !== false && Number.isFinite(p.price) && p.price > 0,
      )
      const matched = candidateProducts
        .filter(
          (p) =>
            (budget === null || p.price <= budget) &&
            (!kidsMention ||
              /birthday|character|cartoon|kids|child|celebration/i.test(
                `${p.name} ${p.category} ${p.description || ""}`,
              )),
        )
        .sort((a, b) => a.price - b.price)
        .slice(0, 4)
      if (matched.length)
        return `Here are cakes in our current menu: ${matched.map((p) => `${p.name} (₱${p.price.toLocaleString()})`).join("; ")}. Open Menu to view available sizes, designs, and options.`
      return "I couldn't find a matching listed cake at that budget or category. You can browse the Menu or ask EATS Ria for a custom quote."
    }
    const eventWords = [
      {
        words: ["debut", "18th", "eighteen", "eighteenth"],
        question: "Do you have cakes for a debut?",
      },
      {
        words: ["wedding", "kasal", "bride", "groom", "bridal"],
        question: "Can I order a wedding cake?",
      },
      { words: ["anniversary", "monthsary"], question: "What cakes suit an anniversary?" },
      {
        words: ["baptism", "christening", "binyag"],
        question: "Do you have cakes for christening or baptism?",
      },
      {
        words: ["graduation", "graduate", "grad cake"],
        question: "Can you make a graduation cake?",
      },
      {
        words: ["corporate", "company event", "company cake", "office party"],
        question: "Do you offer cakes for corporate events?",
      },
      { words: ["gender reveal", "baby shower"], question: "Can I request a gender reveal cake?" },
    ]
    const eventQuestion = eventWords.find(({ words }) => includesAny(text, words))?.question
    if (eventQuestion) {
      const related = products
        .filter((p) => p.available !== false && p.price > 0)
        .filter((p) =>
          includesAny(
            (p.name + " " + p.category + " " + (p.description || "")).toLowerCase(),
            eventQuestion.includes("debut")
              ? ["debut", "number", "birthday"]
              : eventQuestion.includes("wedding")
                ? ["wedding", "floral", "minimalist"]
                : ["birthday", "celebration", "custom", "minimalist", "floral"],
          ),
        )
        .sort((a, b) => a.price - b.price)
        .slice(0, 3)
      return (
        replies[eventQuestion] +
        (related.length
          ? " You might explore: " +
            related.map((p) => p.name + " (from ₱" + p.price.toLocaleString() + ")").join("; ") +
            ". Prices are catalog starting prices."
          : " Open Menu to explore the current listed cakes.")
      )
    }
    const exact = replies[message]
    if (exact) return exact
    if (includesAny(text, ["hello", "hi ", "hi!", "hey", "kumusta", "kamusta", "magandang"]))
      return "Hello! I’m the EATS Ria shopping assistant. I can help with products, customization, ordering, payment, pickup, delivery, and general order guidance."
    if (
      includesAny(text, [
        "rush",
        "advance",
        "one week",
        "7 days",
        "3 days",
        "ilang araw",
        "ilang days",
      ])
    )
      return replies["How early should I order?"]
    if (includesAny(text, ["thank", "salamat"]))
      return "You’re welcome! If you share the occasion or product you have in mind, I can help with the next step."
    if (includesAny(text, ["track", "status", "nasaan", "order ko"]))
      return replies["How can I track my order?"]
    if (includesAny(text, ["cancel", "change order", "palitan", "baguhin"]))
      return "Order changes and cancellation depend on the current status and preparation stage. Open Purchases or Order Tracking for available actions, or call 09177135623 for help. I cannot change a private order from chat."
    if (includesAny(text, ["confirm", "booked", "verified", "verification"]))
      return "Online orders are confirmed after Staff/Admin verifies the submitted payment. Any remaining balance appears in Order Tracking and must be paid before dispatch; submitting proof alone does not mean payment is verified. COD/COP orders need Admin approval."
    if (
      includesAny(text, ["deliver", "delivery", "pickup", "pick up", "saan", "coverage", "courier"])
    )
      return replies["How does delivery work?"]
    if (includesAny(text, ["downpayment", "down payment", "10%", "reservation", "reserve"]))
      return "Online checkout requests a non-refundable 10% downpayment. Staff verifies the amount paid; any unpaid balance appears in Order Tracking and must be paid before dispatch. COD/COP has no advance payment but needs Admin approval."
    if (includesAny(text, ["pay", "payment", "gcash", "metrobank", "maribank", "cod", "cop"]))
      return replies["What payment methods are available?"]
    if (includesAny(text, ["guest", "without account", "walang account"]))
      return "Guest browsing and cart building are available. Secure guest order submission is still pending isolated backend testing, so production checkout currently asks you to sign in or create an account."
    if (
      includesAny(text, [
        "custom",
        "personal",
        "message",
        "dedication",
        "topper",
        "design",
        "theme",
      ])
    )
      return replies["Can I customize a cake?"]
    if (includesAny(text, ["cupcake", "cup cake"]))
      return "Cupcake options are available in the Menu. Open a cupcake product to review available flavors and add design or topper details; special requests still need confirmation."
    if (includesAny(text, ["size", "inch", "flavor", "flavour", "frosting"]))
      return "Available sizes, flavors, and frosting choices are shown on each product page. Options vary by item, so open the exact cake or pastry before adding it to your cart."
    if (includesAny(text, ["price", "presyo", "how much", "magkano", "quote", "quotation"]))
      return "Current starting prices and priced options are shown in the Menu and product configurator. Custom or complex designs may require a confirmed quotation, so I won’t guess a final price here."
    if (includesAny(text, ["allergen", "allergy", "ingredient", "nuts", "egg", "dairy"]))
      return "Please add allergy or ingredient concerns to the order notes and confirm them directly with EATS Ria before paying. I cannot guarantee an allergen-free kitchen or ingredient suitability."
    if (includesAny(text, ["order", "checkout", "cart", "how to", "paano"]))
      return "Choose a product from the Menu, select its available options, add it to your cart, review the details, then continue to checkout. Production order submission currently requires a customer account."
    if (includesAny(text, ["facebook", "instagram", "social"]))
      return "You can reach EATS Ria through the official Facebook and Instagram links in the footer, or call 09177135623."
    if (includesAny(text, ["contact", "phone", "number", "owner", "human", "tao", "kausap"]))
      return "For a question that needs the business owner, call 09177135623 or use the official Facebook and Instagram links in the footer."
    return null
  }
  const sendMessage = async (message: string) => {
    const question = message.trim()
    if (!question || sending) return
    setDraft("")
    setSuggestionsOpen(false)
    const localAnswer = responseFor(question)
    if (localAnswer) {
      setMessages((current) => [...current, { question, answer: localAnswer }])
      return
    }
    if (privateDetailsPattern.test(question) || privateRequestPattern.test(question)) {
      setMessages((current) => [...current, { question, answer: privateDataReply }])
      return
    }
    if (!geminiEnabled) {
      setMessages((current) => [
        ...current,
        {
          question,
          answer: "Enable Gemini replies below if you want an AI answer to this public menu or FAQ question.",
        },
      ])
      return
    }

    setSending(true)
    setMessages((current) => [...current, { question, answer: "Thinking..." }])
    try {
      const result = await apiRequest<{ answer: string }>("/ai/customer-chat", {
        method: "POST",
        body: JSON.stringify({
          message: question,
          products: products.slice(0, 20).map((product) => ({
            name: product.name,
            category: product.category,
            price: product.price,
            available: product.available !== false,
          })),
        }),
      })
      setMessages((current) =>
        current.map((item, index) =>
          index === current.length - 1 ? { ...item, answer: result.answer } : item,
        ),
      )
    } catch (error) {
      const answer = error instanceof Error
        ? error.message
        : "AI replies are temporarily unavailable. Please try again later."
      setMessages((current) =>
        current.map((item, index) =>
          index === current.length - 1 ? { ...item, answer } : item,
        ),
      )
    } finally {
      setSending(false)
    }
  }
  return (
    <div className={`chat-wrap ${embedded ? "chat-embedded" : ""}`}>
      {open && (
        <div className="chat-panel">
          <div className="chat-head">
            <span>
              <Icon name="sparkle" />
            </span>
            <div>
              <strong>EATS Ria</strong>
              <small>Menu help with optional Gemini answers</small>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close EATS Ria">
              <Icon name="close" />
            </button>
          </div>
          <div className="chat-messages" aria-live="polite">
            <p className="bot">
              Hi! I’m EATS Ria. Need help choosing a cake or placing your order?
            </p>
            {messages.map(({ question, answer }, i) => (
              <div key={i}>
                <p className="user">{question}</p>
                <p className="bot">{answer}</p>
              </div>
            ))}
          </div>
          {suggestionsOpen && (
            <div className="chat-options">
              {Object.keys(replies).map((x) => (
                <button key={x} onClick={() => void sendMessage(x)} disabled={sending}>
                  {x}
                </button>
              ))}
            </div>
          )}
          <form
            className="chat-input"
            onSubmit={(event) => {
              event.preventDefault()
              void sendMessage(draft)
            }}
          >
            <button
              className="chat-menu-button"
              type="button"
              onClick={() => setSuggestionsOpen((current) => !current)}
              aria-label={`${suggestionsOpen ? "Hide" : "Show"} suggested questions`}
              aria-expanded={suggestionsOpen}
            >
              <Icon name="menu" />
            </button>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask EATS Ria a question..."
              maxLength={500}
              disabled={sending}
            />
            <button
              className="chat-ai-toggle"
              type="button"
              onClick={() => {
                const nextEnabled = !geminiEnabled
                setGeminiEnabled(nextEnabled)
                setShowGeminiInfo(nextEnabled)
              }}
              aria-label={geminiEnabled ? "Disable Gemini replies" : "Enable Gemini replies"}
              aria-pressed={geminiEnabled}
              title={geminiEnabled ? "Turn Gemini replies off" : "Enable optional Gemini replies"}
              disabled={sending}
            >
              <Icon name="sparkle" />
              <span>{geminiEnabled ? "AI on" : "AI off"}</span>
            </button>
            <button
              className="chat-ai-info"
              type="button"
              onClick={() => setShowGeminiInfo((current) => !current)}
              aria-label="About Gemini Free data use"
              aria-expanded={showGeminiInfo}
              aria-controls="chat-ai-info-popup"
              title="About Gemini Free data use"
            >
              ?
            </button>
            <button type="submit" disabled={sending}>Send</button>
          </form>
          {showGeminiInfo && (
            <div className="chat-ai-disclosure" id="chat-ai-info-popup" role="note">
              <p>
                Gemini Free sends your question and limited public menu details to Google. Google
                may use free-tier content to improve services and may involve human review. Don’t
                share personal, payment, or order details; this bot can’t access private account
                or order information.
              </p>
              <button
                type="button"
                onClick={() => setShowGeminiInfo(false)}
                aria-label="Close Gemini data-use information"
              >
                <Icon name="close" />
              </button>
            </div>
          )}
        </div>
      )}
      <button
        className="chat-button"
        onClick={() => setOpen(!open)}
        aria-label={`${open ? "Close" : "Open"} EATS Ria cake assistant`}
      >
        <span className="riabot-mark">
          <Icon name={open ? "close" : "cake"} />
        </span>
        <span>
          <strong>EATS Ria</strong>
        </span>
      </button>
    </div>
  )
}
