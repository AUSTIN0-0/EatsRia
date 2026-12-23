import { isValidContact, safeProductImage, sanitizeContact } from "../../utils/helpers"

import type { AdminCtx } from "../useAdminDashboard"

export function CustomersSection({ d }: { d: AdminCtx }) {
  const {
    customerRecords,
    navigateAdmin,
    orders,
    setDeleteCustomerTarget,
    setOrderSearch,
    setOrders,
    setSelectedCustomer,
  } = d

  return (
    <section className="admin-panel customer-management">
      <div className="admin-panel-heading">
        <div>
          <span>Registered customer records</span>
          <h2>Customer Management</h2>
        </div>
      </div>
      {customerRecords.map((customer) => {
        const customerOrders = orders.filter(
          (item) => (item.email || "").toLowerCase() === (customer.email || "").toLowerCase(),
        )
        return (
          <article key={customer.email}>
            <button
              className="customer-avatar"
              onClick={() => setSelectedCustomer(customer)}
              aria-label={`View ${customer.fullName}`}
            >
              {customer.photo ? (
                <img src={safeProductImage(customer.photo)} alt="" />
              ) : (
                customer.fullName
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()
              )}
            </button>
            <div>
              <button className="customer-name-link" onClick={() => setSelectedCustomer(customer)}>
                {customer.fullName}
              </button>
              <small>
                {customer.email || "Guest order"} · {customer.contact || "No contact number"}
              </small>
              <small>
                {customerOrders.filter((item) => item.status === "COMPLETED").length} completed ·{" "}
                {customerOrders.filter((item) => item.status === "CANCELLED").length} cancelled
              </small>
            </div>
            <b>{customerOrders.length} orders</b>
            <div className="customer-admin-actions">
              <button
                onClick={() => {
                  setSelectedCustomer(customer)
                }}
              >
                Details
              </button>
              <button
                onClick={() => {
                  setOrderSearch(customer.email)
                  navigateAdmin("Orders")
                }}
              >
                Orders
              </button>
              <button
                onClick={() => {
                  const name = window.prompt("Customer name", customer.fullName)
                  const contact = window.prompt("Contact number", customer.contact)
                  const safeContact = sanitizeContact(contact || "")
                  if (name && isValidContact(safeContact))
                    setOrders((current) =>
                      current.map((item) =>
                        item.email === customer.email
                          ? {
                              ...item,
                              customerName: name,
                              contact: safeContact,
                            }
                          : item,
                      ),
                    )
                }}
              >
                Edit
              </button>
              <button onClick={() => setDeleteCustomerTarget(customer.email)}>Delete</button>
            </div>
          </article>
        )
      })}
    </section>
  )
}
