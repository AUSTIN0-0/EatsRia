import { useState, useEffect } from "react"
import { Page } from "../types"
import { Icon } from "./ui"

export function Footer({ setPage }: { setPage: (p: Page) => void }) {
  // CAKECRAFT_REAL_SITE_DTI_CLICK_PATCH_V7: separate photo preview, not a public registration verification service.
  const [dtiPhotoOpen, setDtiPhotoOpen] = useState(false)
  const [dtiPhotoReady, setDtiPhotoReady] = useState(false)
  useEffect(() => {
    if (!dtiPhotoOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDtiPhotoOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [dtiPhotoOpen])
  const openMenu = () => {
    setPage("menu")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  return (
    <footer className="footer" id="contact">
      <div className="footer-main">
        <div>
          <h3>Explore</h3>
          <button onClick={() => setPage("home")}>Home</button>
          <button onClick={() => setPage("menu")}>Menu</button>
          <button onClick={() => setPage("track")}>Track order</button>
        </div>
        <div>
          <h3>Order favorites</h3>
          {["Celebration cakes", "Bento cakes", "Character cakes", "Cupcake boxes"].map((label) => (
            <button key={label} onClick={openMenu}>
              {label}
            </button>
          ))}
        </div>
        <div>
          <h3>Follow Us on Socials</h3>
          <a className="footer-contact-link" href="tel:09177135623">
            <Icon name="phone" /> <span>09177135623</span>
          </a>
          <div className="footer-social-icons">
            <a href="https://www.facebook.com/share/19qkHU78e7/" target="_blank" rel="noreferrer">
              <Icon name="facebook" /> <span>Facebook</span>
            </a>
            <a
              href="https://www.instagram.com/eatsria?dlrf=MXcxNG1na2hvbGZiaA%3D%3D"
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="instagram" /> <span>Instagram</span>
            </a>
          </div>
        </div>
        <div className="privacy-badge-column cakecraft-dti-column">
          <h3>DTI Registered</h3>
          <div className="cakecraft-dti-card">
            <div className="cakecraft-dti-photo-slot">
              {!dtiPhotoReady && (
                <div className="cakecraft-dti-empty" aria-hidden="true">
                  <span className="cakecraft-photo-icon" aria-hidden="true">
                    📷
                  </span>
                  <span>DTI registration photo</span>
                  <small>Photo to follow</small>
                </div>
              )}
              <button
                type="button"
                className="cakecraft-dti-photo-trigger"
                disabled={!dtiPhotoReady}
                onClick={() => setDtiPhotoOpen(true)}
                title={dtiPhotoReady ? "Click to view full document" : "DTI image not uploaded yet"}
                aria-label="View DTI registration photo in full size"
              >
                <img
                  src="/assets/dti-registration.jpg"
                  alt="EATS Ria DTI business registration photo"
                  loading="lazy"
                  style={{ visibility: dtiPhotoReady ? "visible" : "hidden" }}
                  onLoad={() => setDtiPhotoReady(true)}
                  onError={() => setDtiPhotoReady(false)}
                />
              </button>
            </div>
            <small>
              {dtiPhotoReady ? "Click photo to enlarge" : "Business registration photo"}
            </small>
          </div>
        </div>
      </div>
      <div className="footer-brand">
        <button
          className="footer-logo"
          onClick={() => setPage("home")}
          aria-label="Go to EATS Ria home"
        >
          <img src="/assets/aab9e.png" alt="EATS Ria official logo" />
        </button>
        <p>Home-baked cakes and pastries, lovingly made for your sweetest moments.</p>
      </div>
      <div className="footer-bottom">
        <span>© 2025 EATS Ria. All rights reserved.</span>
        <span>GCash · Metrobank · COD/COP</span>
      </div>
      {dtiPhotoOpen && dtiPhotoReady && (
        <div
          className="cakecraft-dti-zoom"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDtiPhotoOpen(false)
          }}
        >
          <div
            className="cakecraft-dti-zoom-panel"
            role="dialog"
            aria-modal="true"
            aria-label="DTI registration image preview"
          >
            <button
              type="button"
              className="cakecraft-dti-zoom-close"
              onClick={() => setDtiPhotoOpen(false)}
              aria-label="Close DTI image preview"
              autoFocus
            >
              ×
            </button>
            <img
              src="/assets/dti-registration.jpg"
              alt="Full-size EATS Ria DTI registration document"
            />
          </div>
        </div>
      )}
    </footer>
  )
}
