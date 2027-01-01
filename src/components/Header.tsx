import { useState, useRef, useEffect } from "react"
import { Page, ProfileSection } from "../types"
import type { OrderNotification } from "../types"
import { Icon } from "./ui"
import { OrderNotifications } from "./OrderNotifications"

export function Header({
  page,
  setPage,
  cartCount,
  openCart,
  openAuth,
  cartPulse,
  customerAuthenticated,
  profileName,
  openProfileSection,
  onOpenOrder,
  logout,
}: {
  page: Page
  setPage: (p: Page) => void
  cartCount: number
  openCart: () => void
  openAuth: (mode: "login" | "signup") => void
  cartPulse: boolean
  customerAuthenticated: boolean
  profileName: string
  openProfileSection: (section: ProfileSection) => void
  onOpenOrder: (notification: OrderNotification) => void
  logout: () => void
}) {
  const [mobile, setMobile] = useState(false)
  const [profileMenu, setProfileMenu] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const closeProfileMenu = (event: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node))
        setProfileMenu(false)
    }
    document.addEventListener("mousedown", closeProfileMenu)
    return () => document.removeEventListener("mousedown", closeProfileMenu)
  }, [])
  const links: [string, Page][] = [
    ["Home", "home"],
    ["About", "about"],
    ["Gallery", "gallery"],
    ["Menu", "menu"],
    ["Reviews", "reviews"],
    ["Contact", "home"],
  ]
  const followLink = (label: string, id: Page) => {
    setPage(id)
    if (label === "Contact" || label === "Gallery") {
      window.setTimeout(
        () =>
          document
            .getElementById(label === "Contact" ? "contact" : "gallery")
            ?.scrollIntoView({ behavior: "smooth" }),
        100,
      )
    }
  }
  return (
    <>
      <header className="site-header">
        <button className="logo-button" onClick={() => setPage("home")} aria-label="EATS Ria home">
          <img src="/assets/2a73f.png" alt="EATS Ria" />
        </button>
        <nav className="desktop-nav">
          {links.map(([label, id]) => (
            <button
              className={page === id && label !== "Contact" ? "active" : ""}
              key={label}
              onClick={() => {
                followLink(label, id)
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          {customerAuthenticated && <OrderNotifications onOpenOrder={onOpenOrder} />}
          <div className="profile-button-wrap" ref={profileMenuRef}>
            <button
              className="cake-profile-button"
              onClick={() =>
                customerAuthenticated ? setProfileMenu((current) => !current) : openAuth("login")
              }
              aria-label="Open profile menu"
            >
              {customerAuthenticated ? (
                (profileName.trim()[0] || "C").toUpperCase()
              ) : (
                <Icon name="user" />
              )}
            </button>
            {customerAuthenticated && profileMenu && (
              <div className="profile-menu">
                <button
                  onClick={() => {
                    openProfileSection("profile")
                    setProfileMenu(false)
                  }}
                >
                  My Profile
                </button>
                <button
                  onClick={() => {
                    openProfileSection("orders")
                    setProfileMenu(false)
                  }}
                >
                  Purchases
                </button>
                <button
                  onClick={() => {
                    setPage("track")
                    setProfileMenu(false)
                  }}
                >
                  Track My Order
                </button>
                <button
                  onClick={() => {
                    openProfileSection("settings")
                    setProfileMenu(false)
                  }}
                >
                  Account Settings
                </button>
                <button
                  onClick={() => {
                    logout()
                    setProfileMenu(false)
                  }}
                >
                  Logout
                </button>
              </div>
            )}
          </div>
          {!customerAuthenticated && (
            <button className="auth-link login-link" onClick={() => openAuth("login")}>
              Log in
            </button>
          )}
          {!customerAuthenticated && (
            <button className="auth-link signup-link" onClick={() => openAuth("signup")}>
              Sign up
            </button>
          )}
          <button
            className={`cart-button ${cartPulse ? "cart-pulse" : ""}`}
            aria-label={`Cart with ${cartCount} items`}
            onClick={openCart}
          >
            <Icon name="bag" />
            {cartCount > 0 && <span>{cartCount}</span>}
          </button>
          <button
            className="mobile-toggle"
            onClick={() => setMobile(!mobile)}
            aria-label="Open menu"
          >
            <Icon name={mobile ? "close" : "menu"} />
          </button>
        </div>
      </header>
      {mobile && (
        <nav className="mobile-nav">
          {links.map(([label, id]) => (
            <button
              key={label}
              onClick={() => {
                followLink(label, id)
                setMobile(false)
              }}
            >
              {label}
            </button>
          ))}
          {!customerAuthenticated && (
            <button
              onClick={() => {
                openAuth("login")
                setMobile(false)
              }}
            >
              Log in
            </button>
          )}
          {!customerAuthenticated && (
            <button
              onClick={() => {
                openAuth("signup")
                setMobile(false)
              }}
            >
              Sign up
            </button>
          )}
          {customerAuthenticated && (
            <button
              onClick={() => {
                openProfileSection("profile")
                setMobile(false)
              }}
            >
              My account
            </button>
          )}
        </nav>
      )}
    </>
  )
}
