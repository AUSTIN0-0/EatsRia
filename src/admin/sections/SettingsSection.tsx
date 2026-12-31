import { apiRequest } from "../../lib/backend"
import { paymentQrPublicUrl } from "../../lib/paymentQr"
import { useEffect, useState } from "react"

import { safeProductImage } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

const AUDIT_PAGE_SIZE = 5

export function SettingsSection({ d }: { d: AdminCtx }) {
  const {
    adminSettings,
    auditLoading,
    auditRecords,
    createStaffAccount,
    deleteStaffAccount,
    updateStaffAccount,
    onLogout,
    selectSettingsPhoto,
    setAdminSettings,
    setSettingsError,
    setSettingsSaved,
    settingsError,
    settingsSaved,
    setStaffStatus,
    staffAccounts,
    staffError,
    staffLoading,
  } = d
  const [staffDraft, setStaffDraft] = useState({
    fullName: "",
    email: "",
    contact: "",
    password: "",
  })
  const [statusUpdatingUserId, setStatusUpdatingUserId] = useState<string | null>(null)
  const [auditPage, setAuditPage] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<(typeof staffAccounts)[number] | null>(null)
  const [adminPassword, setAdminPassword] = useState("")
  const [deleteError, setDeleteError] = useState("")
  const [editTarget, setEditTarget] = useState<(typeof staffAccounts)[number] | null>(null)
  const [editDraft, setEditDraft] = useState({ fullName: "", contact: "", password: "" })
  const [editError, setEditError] = useState("")
  const [systemStatus, setSystemStatus] = useState({
    backend: "Checking",
    ollama: "Checked on request",
  })
  const [qrUploading, setQrUploading] = useState<string | null>(null)
  useEffect(() => {
    void apiRequest<{ status: string }>("/health")
      .then(() => setSystemStatus((current) => ({ ...current, backend: "Online" })))
      .catch(() => setSystemStatus((current) => ({ ...current, backend: "Unavailable" })))
  }, [])
  const [auditSearch, setAuditSearch] = useState("")
  const [auditEvent, setAuditEvent] = useState("ALL")
  const filteredAuditRecords = auditRecords.filter((record) => {
    const matchesEvent =
      auditEvent === "ALL" ||
      (auditEvent === "LOGIN" && ["LOGIN", "LOGOUT"].includes(record.event)) ||
      (auditEvent === "STAFF_ACCOUNT" &&
        (record.event.startsWith("STAFF_ACCOUNT") || record.event === "STAFF_PROFILE_UPDATED"))
    const text = `${record.fullName || ""} ${record.email || ""} ${record.targetEmail || ""} ${record.event || ""}`.toLowerCase()
    return matchesEvent && text.includes(auditSearch.trim().toLowerCase())
  })
  const auditPageCount = Math.ceil(filteredAuditRecords.length / AUDIT_PAGE_SIZE)
  const currentAuditPage = Math.min(auditPage, Math.max(0, auditPageCount - 1))
  const auditStartIndex = currentAuditPage * AUDIT_PAGE_SIZE
  const visibleAuditRecords = filteredAuditRecords.slice(
    auditStartIndex,
    auditStartIndex + AUDIT_PAGE_SIZE,
  )
  const paymentQrMethods = [
    { key: "gcash", label: "GCash" },
    { key: "metrobank", label: "Metrobank" },
    { key: "maribank", label: "MariBank" },
  ] as const
  const uploadPaymentQr = async (
    method: (typeof paymentQrMethods)[number]["key"],
    file?: File,
  ) => {
    if (!file) return
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setSettingsError("QR images must be JPG, PNG, or WebP.")
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setSettingsError("QR images must be 2 MB or smaller.")
      return
    }

    setSettingsError("")
    setSettingsSaved(false)
    setQrUploading(method)
    try {
      const form = new FormData()
      form.append("file", file)
      const result = await apiRequest<{ path: string; warning?: string }>(
        `/admin/store/payment-qr/${method}`,
        { method: "POST", body: form },
      )
      setAdminSettings((current) => ({
        ...current,
        [`${method}QrPath`]: result.path,
      }))
      setSettingsSaved(true)
      if (result.warning) setSettingsError(result.warning)
    } catch (error) {
      setSettingsError(
        error instanceof Error ? error.message : "The payment QR image could not be uploaded.",
      )
    } finally {
      setQrUploading(null)
    }
  }
  const removePaymentQr = async (method: (typeof paymentQrMethods)[number]["key"]) => {
    setSettingsError("")
    setSettingsSaved(false)
    setQrUploading(method)
    try {
      const result = await apiRequest<{ success: boolean; warning?: string }>(
        `/admin/store/payment-qr/${method}`,
        { method: "DELETE" },
      )
      setAdminSettings((current) => ({
        ...current,
        [`${method}QrPath`]: "",
      }))
      setSettingsSaved(true)
      if (result.warning) setSettingsError(result.warning)
    } catch (error) {
      setSettingsError(
        error instanceof Error ? error.message : "The payment QR image could not be removed.",
      )
    } finally {
      setQrUploading(null)
    }
  }

  return (
    <section className="admin-panel admin-settings-page">
      <div className="admin-panel-heading">
        <div>
          <span>System configuration</span>
          <h2>System Administration Settings</h2>
        </div>
      </div>
      <fieldset className="system-monitoring">
        <legend>System Monitoring</legend>
        <div className="system-admin-status-grid">
          <article><span>Backend</span><strong>{systemStatus.backend}</strong><small>Supabase Edge Function</small></article>
          <article><span>Authentication</span><strong>Supabase</strong><small>Password and OAuth sessions</small></article>
          <article><span>AI Analytics</span><strong>{systemStatus.ollama}</strong><small>Ollama availability is checked on insight requests</small></article>
          <article><span>Audit Trail</span><strong>Staff activity</strong><small>Login, logout, and account changes</small></article>
        </div>
      </fieldset>
      <fieldset className="admin-staff-management">
        <legend>Staff Account Management</legend>
        <div className="admin-staff-form">
          <label>
            Full name
            <input
              value={staffDraft.fullName}
              onChange={(event) => setStaffDraft((current) => ({ ...current, fullName: event.target.value }))}
              placeholder="Staff full name"
            />
          </label>
          <label>
            Email address
            <input
              type="email"
              value={staffDraft.email}
              onChange={(event) => setStaffDraft((current) => ({ ...current, email: event.target.value }))}
              placeholder="staff@example.com"
            />
          </label>
          <label>
            Contact number
            <input
              inputMode="numeric"
              maxLength={11}
              value={staffDraft.contact}
              onChange={(event) => setStaffDraft((current) => ({
                ...current,
                contact: event.target.value.replace(/\D/g, "").slice(0, 11),
              }))}
              placeholder="09XXXXXXXXX"
            />
          </label>
          <label>
            Temporary password
            <input
              type="password"
              value={staffDraft.password}
              onChange={(event) => setStaffDraft((current) => ({ ...current, password: event.target.value }))}
              placeholder="Minimum 8 characters"
            />
          </label>
          <Button
            disabled={staffLoading}
            onClick={async () => {
              const created = await createStaffAccount(staffDraft)
              if (created) setStaffDraft({ fullName: "", email: "", contact: "", password: "" })
            }}
          >
            {staffLoading ? "Saving..." : "Create Staff Account"}
          </Button>
        </div>
        {staffError && <p className="auth-error" role="alert">{staffError}</p>}
        <div className="admin-staff-list">
          {staffAccounts.length === 0 && (
            <p className="admin-empty-copy">No staff accounts have been created.</p>
          )}
          {staffAccounts.map((staff) => (
            <article className="staff-profile-card" key={staff.userId}>
              <div className="staff-profile-avatar">
                {staff.photo ? (
                  <img src={safeProductImage(staff.photo)} alt={`${staff.fullName} profile`} />
                ) : (
                  <span>
                    {staff.fullName
                      .split(/\s+/)
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                )}
              </div>
              <div className="staff-profile-details">
                <strong>{staff.fullName}</strong>
                <span>{staff.email}</span>
                <small>{staff.contact || "No contact number"}</small>
              </div>
              <div className="staff-profile-footer">
                <b className={staff.active ? "staff-active" : "staff-disabled"}>
                  {staff.active ? "Active" : "Disabled"}
                </b>
                <div className="staff-card-actions">
                  <button
                    type="button"
                    disabled={statusUpdatingUserId !== null}
                    aria-busy={statusUpdatingUserId === staff.userId}
                    onClick={async () => {
                      setStatusUpdatingUserId(staff.userId)
                      try {
                        await setStaffStatus(staff.userId, !staff.active)
                      } finally {
                        setStatusUpdatingUserId(null)
                      }
                    }}
                  >
                    {statusUpdatingUserId === staff.userId
                      ? "Updating..."
                      : staff.active
                        ? "Disable"
                        : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditTarget(staff)
                      setEditDraft({
                        fullName: staff.fullName,
                        contact: staff.contact || "",
                        password: "",
                      })
                      setEditError("")
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="staff-delete-button"
                    type="button"
                    onClick={() => {
                      setDeleteTarget(staff)
                      setAdminPassword("")
                      setDeleteError("")
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </fieldset>
      <fieldset className="admin-audit-log">
        <legend>Staff Login Audit Trail</legend>
        <div className="audit-trail-filters">
          <input
            value={auditSearch}
            onChange={(event) => {
              setAuditSearch(event.target.value)
              setAuditPage(0)
            }}
            placeholder="Search staff or account"
          />
          <select
            value={auditEvent}
            onChange={(event) => {
              setAuditEvent(event.target.value)
              setAuditPage(0)
            }}
          >
            <option value="ALL">All events</option>
            <option value="LOGIN">Login and logout</option>
            <option value="STAFF_ACCOUNT">Staff account changes</option>
          </select>
        </div>
        {auditLoading && <p className="admin-empty-copy">Loading audit records...</p>}
        {!auditLoading && filteredAuditRecords.length === 0 && (
          <p className="admin-empty-copy">No login or staff account events have been recorded.</p>
        )}
        <div className="admin-audit-list">
          {visibleAuditRecords.map((record, index) => {
            const targetStaff = staffAccounts.find((staff) =>
              record.targetUserId
                ? staff.userId === record.targetUserId
                : staff.email.toLowerCase() ===
                  (record.targetEmail || record.email).toLowerCase(),
            )
            const targetStatus =
              record.targetStatus ||
              (record.event === "STAFF_ACCOUNT_DELETED"
                ? "DELETED"
                : record.event === "STAFF_ACCOUNT_ENABLED"
                  ? "ACTIVE"
                  : record.event === "STAFF_ACCOUNT_DISABLED"
                    ? "DISABLED"
                    : targetStaff
                      ? targetStaff.active
                        ? "ACTIVE"
                        : "DISABLED"
                      : undefined)
            return (
            <article key={`${record.timestamp}-${auditStartIndex + index}`}>
              <div>
                <strong>
                  {record.event === "LOGIN"
                    ? `${record.fullName || record.email} signed in`
                    : record.event === "LOGOUT"
                      ? `${record.fullName || record.email} signed out`
                      : record.event.split("_").join(" ").toLowerCase()}
                </strong>
                <span className="audit-target">
                  {record.targetName || record.targetEmail
                    ? `${record.targetName || "Staff account"}${record.targetEmail ? ` · ${record.targetEmail}` : ""}`
                    : record.fullName || record.email}
                  {targetStatus && (
                    <b className={`audit-account-status audit-account-status-${targetStatus.toLowerCase()}`}>
                      {targetStatus === "ACTIVE"
                        ? "Active"
                        : targetStatus === "DISABLED"
                          ? "Disabled"
                          : "Deleted"}
                    </b>
                  )}
                </span>
              </div>
              <b>{record.role}</b>
              <time>
                {record.timestamp
                  ? new Date(record.timestamp).toLocaleString()
                  : "Unknown time"}
              </time>
            </article>
          )})}
        </div>
        {auditPageCount > 1 && (
          <nav className="audit-trail-pagination" aria-label="Audit trail pages">
            <span aria-live="polite">
              Showing {auditStartIndex + 1}–
              {Math.min(auditStartIndex + AUDIT_PAGE_SIZE, filteredAuditRecords.length)} of{" "}
              {filteredAuditRecords.length}
            </span>
            <div>
              <Button
                variant="ghost"
                className="audit-page-button"
                disabled={currentAuditPage === 0}
                onClick={() => setAuditPage(currentAuditPage - 1)}
              >
                Previous
              </Button>
              <span>
                Page {currentAuditPage + 1} of {auditPageCount}
              </span>
              <Button
                variant="ghost"
                className="audit-page-button"
                disabled={currentAuditPage >= auditPageCount - 1}
                onClick={() => setAuditPage(currentAuditPage + 1)}
              >
                Next
              </Button>
            </div>
          </nav>
        )}
      </fieldset>
      <fieldset className="admin-photo-settings">
        <legend>Photos & Branding</legend>
        {(
          [
            ["adminPhoto", "Admin profile photo"],
            ["websiteLogo", "Website logo"],
            ["businessCoverPhoto", "Business cover photo"],
          ] as const
        ).map(([key, label]) => (
          <div className="admin-photo-field" key={key}>
            <div className="admin-photo-preview">
              {adminSettings[key] ? (
                <img src={safeProductImage(String(adminSettings[key]))} alt={`${label} preview`} />
              ) : (
                <Icon name={key === "websiteLogo" ? "cake" : "user"} />
              )}
            </div>
            <div>
              <strong>{label}</strong>
              <small>JPG, PNG, or WebP · up to 2 MB</small>
              <label className="admin-photo-upload">
                {adminSettings[key] ? "Change Photo" : "Upload Photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => selectSettingsPhoto(key, event.target.files?.[0])}
                />
              </label>
              {adminSettings[key] && (
                <button
                  className="admin-photo-remove"
                  onClick={() =>
                    setAdminSettings((current) => ({
                      ...current,
                      [key]: "",
                    }))
                  }
                >
                  Remove Photo
                </button>
              )}
            </div>
          </div>
        ))}
      </fieldset>
      {[
        ["Business Information", ["businessName", "contact", "email", "address", "description"]],
        ["Delivery Settings", ["couriers", "deliveryNotes"]],
        ["Order Settings", ["cancellation", "processing"]],
        ["Account Settings", ["adminName", "adminEmail"]],
      ].map(([title, keys]) => (
        <fieldset key={title as string}>
          <legend>{title as string}</legend>
          {(keys as string[]).map((key) => (
            <label key={key}>
              {key.replace(/([A-Z])/g, " $1")}
              <input
                type="text"
                value={String((adminSettings as Record<string, string | boolean>)[key] ?? "")}
                onChange={(event) =>
                  setAdminSettings((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
              />
            </label>
          ))}
        </fieldset>
      ))}
      <fieldset className="admin-payment-settings">
        <legend>Payment Settings · QR Ph</legend>
        <div className="admin-payment-details-grid">
          {(["gcash", "metrobank", "maribank"] as const).map((key) => (
            <label key={key}>
              {key.replace(/([A-Z])/g, " $1")}
              <input
                type="text"
                value={String(adminSettings[key] ?? "")}
                onChange={(event) =>
                  setAdminSettings((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
              />
            </label>
          ))}
        </div>
        <div className="admin-payment-qr-grid">
          {paymentQrMethods.map(({ key, label }) => {
            const qrPath = String(adminSettings[`${key}QrPath`] || "")
            const busy = qrUploading === key
            return (
              <article className="admin-payment-qr-card" key={key}>
                <div className="admin-payment-qr-preview">
                  {qrPath ? (
                    <img src={paymentQrPublicUrl(qrPath)} alt={`${label} QR Ph preview`} />
                  ) : (
                    <span>No QR image</span>
                  )}
                </div>
                <div className="admin-payment-qr-controls">
                  <strong>{label} QR Ph</strong>
                  <small>JPG, PNG, or WebP · up to 2 MB</small>
                  <label className="admin-photo-upload">
                    {busy ? "Uploading…" : qrPath ? "Change QR Image" : "Upload QR Image"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={busy}
                      onChange={(event) => {
                        void uploadPaymentQr(key, event.target.files?.[0])
                        event.target.value = ""
                      }}
                    />
                  </label>
                  {qrPath && (
                    <button
                      type="button"
                      className="admin-photo-remove"
                      disabled={busy}
                      onClick={() => void removePaymentQr(key)}
                    >
                      Remove QR Image
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Notification Settings</legend>
        {[
          ["orderNotifications", "Order notifications"],
          ["paymentNotifications", "Payment notifications"],
          ["customerUpdates", "Customer order updates"],
          ["cod", "COD/COP availability"],
          ["paterosDelivery", "Pateros delivery availability"],
        ].map(([key, label]) => (
          <label className="admin-setting-check" key={key}>
            <input
              type="checkbox"
              checked={Boolean((adminSettings as Record<string, string | boolean>)[key])}
              onChange={(event) =>
                setAdminSettings((current) => ({
                  ...current,
                  [key]: event.target.checked,
                }))
              }
            />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="admin-settings-actions">
        <Button
          onClick={async () => {
            setSettingsError("")
            try {
              await apiRequest("/admin/store", {
                method: "PUT",
                body: JSON.stringify({ business: adminSettings }),
              })
              localStorage.setItem("eats-ria-admin-settings", JSON.stringify(adminSettings))
              setSettingsSaved(true)
            } catch (error) {
              setSettingsError(
                error instanceof Error ? error.message : "Settings could not be saved to storage.",
              )
            }
          }}
        >
          Save Changes
        </Button>
        <Button variant="ghost" onClick={onLogout}>
          Logout
        </Button>
      </div>
      {settingsSaved && <p className="settings-success">Settings updated successfully.</p>}
      {settingsError && <p className="settings-error">{settingsError}</p>}
      {editTarget && (
        <div
          className="overlay staff-delete-overlay"
          onMouseDown={(event) => event.currentTarget === event.target && setEditTarget(null)}
        >
          <div className="confirmation-modal staff-delete-modal" role="dialog" aria-modal="true">
            <span><Icon name="user" /></span>
            <h2>Edit staff account</h2>
            <p>Update the profile or set a new temporary password.</p>
            <label>
              Full name
              <input
                value={editDraft.fullName}
                onChange={(event) => setEditDraft((current) => ({ ...current, fullName: event.target.value }))}
              />
            </label>
            <label>
              Contact number
              <input
                inputMode="numeric"
                maxLength={11}
                value={editDraft.contact}
                onChange={(event) => setEditDraft((current) => ({
                  ...current,
                  contact: event.target.value.replace(/\D/g, "").slice(0, 11),
                }))}
              />
            </label>
            <label>
              New password <small>Optional</small>
              <input
                type="password"
                value={editDraft.password}
                onChange={(event) => setEditDraft((current) => ({ ...current, password: event.target.value }))}
                placeholder="Leave blank to keep current password"
              />
            </label>
            {editError && <p className="auth-error" role="alert">{editError}</p>}
            <div>
              <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button
                disabled={staffLoading || !editDraft.fullName.trim()}
                onClick={async () => {
                  setEditError("")
                  try {
                    await updateStaffAccount(
                      editTarget.userId,
                      editDraft.fullName,
                      editDraft.contact,
                      editDraft.password,
                    )
                    setEditTarget(null)
                  } catch (error) {
                    setEditError(error instanceof Error ? error.message : "Staff update failed.")
                  }
                }}
              >
                {staffLoading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {deleteTarget && (
        <div
          className="overlay staff-delete-overlay"
          onMouseDown={(event) => event.currentTarget === event.target && setDeleteTarget(null)}
        >
          <div className="confirmation-modal staff-delete-modal" role="dialog" aria-modal="true">
            <span><Icon name="user" /></span>
            <h2>Delete staff account?</h2>
            <p>
              This permanently removes <strong>{deleteTarget.fullName}</strong> and revokes
              their staff access.
            </p>
            <label>
              Administrator password
              <input
                type="password"
                value={adminPassword}
                onChange={(event) => {
                  setAdminPassword(event.target.value)
                  setDeleteError("")
                }}
                placeholder="Enter your admin password"
                autoComplete="current-password"
              />
            </label>
            {deleteError && <p className="auth-error" role="alert">{deleteError}</p>}
            <div>
              <Button
                variant="ghost"
                onClick={() => setDeleteTarget(null)}
                disabled={staffLoading}
              >
                Cancel
              </Button>
              <Button
                disabled={staffLoading || !adminPassword}
                onClick={async () => {
                  setDeleteError("")
                  try {
                    await deleteStaffAccount(deleteTarget.userId, adminPassword)
                    setDeleteTarget(null)
                    setAdminPassword("")
                  } catch (error) {
                    setDeleteError(
                      error instanceof Error
                        ? error.message
                        : "The staff account could not be deleted.",
                    )
                  }
                }}
              >
                {staffLoading ? "Deleting..." : "Delete Account"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
