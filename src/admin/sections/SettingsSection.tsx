import { apiRequest } from "../../lib/backend"

import { safeProductImage } from "../../utils/helpers"
import { Button, Icon } from "../../components/ui"

import type { AdminCtx } from "../useAdminDashboard"

export function SettingsSection({ d }: { d: AdminCtx }) {
  const {
    adminSettings,
    onLogout,
    selectSettingsPhoto,
    setAdminSettings,
    setSettingsError,
    setSettingsSaved,
    settingsError,
    settingsSaved,
  } = d

  return (
    <section className="admin-panel admin-settings-page">
      <div className="admin-panel-heading">
        <div>
          <span>System configuration</span>
          <h2>System Administration Settings</h2>
        </div>
      </div>
      <div className="system-admin-status-grid">
        <article><span>Access</span><strong>Administrator only</strong><small>Staff accounts cannot open this module</small></article>
        <article><span>AI Analytics</span><strong>Ollama integration</strong><small>Configured through server environment variables</small></article>
        <article><span>Audit Trail</span><strong>Order and account activity</strong><small>Database-backed operational records</small></article>
        <article><span>Integrations</span><strong>Supabase</strong><small>Authentication, database, and storage</small></article>
      </div>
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
        ["Payment Settings", ["gcash", "metrobank", "maribank"]],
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
    </section>
  )
}
