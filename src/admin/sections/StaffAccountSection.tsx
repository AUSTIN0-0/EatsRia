import { useState } from "react"

import { apiRequest, changePassword } from "../../lib/backend"
import { safeProductImage, sanitizeContact } from "../../utils/helpers"
import { Button } from "../../components/ui"
import type { AdminCtx } from "../useAdminDashboard"

export function StaffAccountSection({ d }: { d: AdminCtx }) {
  const {
    profileName,
    profileEmail,
    profilePhoto,
    profileContact,
    onProfileUpdated,
  } = d
  const [fullName, setFullName] = useState(profileName)
  const [contact, setContact] = useState(profileContact)
  const [photo, setPhoto] = useState(profilePhoto)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [saved, setSaved] = useState("")
  const [saving, setSaving] = useState(false)

  const saveProfile = async () => {
    setError("")
    setSaved("")
    if (!fullName.trim()) {
      setError("Full name is required.")
      return
    }
    if (!/^\d{11}$/.test(contact)) {
      setError("Contact number must contain exactly 11 digits.")
      return
    }
    setSaving(true)
    try {
      const result = await apiRequest<{ profile: { fullName: string; email: string; photo?: string; contact: string } }>(
        "/account/profile",
        {
          method: "PUT",
          body: JSON.stringify({ fullName: fullName.trim(), contact, photo }),
        },
      )
      onProfileUpdated?.({
        fullName: result.profile.fullName,
        email: result.profile.email || profileEmail,
        photo: result.profile.photo || "",
        contact: result.profile.contact,
      })
      setSaved("Staff profile updated.")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Staff profile could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  const savePassword = async () => {
    setError("")
    setSaved("")
    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      setError("Enter matching passwords with at least 8 characters.")
      return
    }
    setSaving(true)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setSaved("Password changed successfully.")
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Password could not be changed.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="admin-panel staff-account-settings">
      <div className="admin-panel-heading">
        <div>
          <span>Staff identity</span>
          <h2>Account Settings</h2>
        </div>
      </div>
      <div className="admin-editor-grid">
        <div className="full">
          <div className="staff-account-avatar">
            {photo ? (
              <img src={safeProductImage(photo)} alt="Staff profile" />
            ) : (
              <span>
                {fullName
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </div>
          <label className="eatsria-flavor-upload">
            Change profile photo
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
                  setError("Choose a JPG, PNG, or WebP image.")
                  return
                }
                if (file.size > 2 * 1024 * 1024) {
                  setError("Profile photos must be 2 MB or smaller.")
                  return
                }
                const reader = new FileReader()
                reader.onload = () => setPhoto(String(reader.result))
                reader.readAsDataURL(file)
              }}
            />
          </label>
        </div>
        <label>
          Full name
          <input value={fullName} maxLength={120} onChange={(event) => setFullName(event.target.value)} />
        </label>
        <label>
          Contact number
          <input
            value={contact}
            inputMode="numeric"
            maxLength={11}
            onChange={(event) => setContact(sanitizeContact(event.target.value))}
          />
        </label>
        <label>
          Email
          <input value={profileEmail} readOnly />
        </label>
      </div>
      {error && <p className="admin-form-error">{error}</p>}
      {saved && <p className="settings-success">{saved}</p>}
      <div className="admin-settings-actions">
        <Button disabled={saving} onClick={() => void saveProfile()}>
          {saving ? "Saving…" : "Save profile"}
        </Button>
      </div>
      <hr />
      <div className="admin-panel-heading">
        <div>
          <span>Security</span>
          <h2>Change Password</h2>
        </div>
      </div>
      <div className="admin-editor-grid">
        <label>
          Current password
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        </label>
        <label>
          New password
          <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        </label>
        <label>
          Confirm new password
          <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        </label>
      </div>
      <div className="admin-settings-actions">
        <Button
          disabled={saving || !currentPassword || !newPassword || !confirmPassword}
          onClick={() => void savePassword()}
        >
          {saving ? "Saving…" : "Change password"}
        </Button>
      </div>
    </section>
  )
}
