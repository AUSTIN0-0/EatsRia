import { useState, useEffect } from "react"
import { setRecoveredPassword, sendPasswordReset, signInWithGoogle } from "../lib/backend"
import { Button, Icon } from "./ui"
import { contactErrorMessage, isValidContact, sanitizeContact } from "../utils/helpers"

export function AuthModal({
  mode,
  close,
  switchMode,
  onLogin,
  onSignup,
  recoveryMode,
  finishRecovery,
  continueAsGuest,
}: {
  mode: "login" | "signup"
  close: () => void
  switchMode: (mode: "login" | "signup") => void
  onLogin: (email: string, password: string, remember: boolean) => Promise<void>
  onSignup: (payload: Record<string, unknown>) => Promise<void>
  recoveryMode: boolean
  finishRecovery: () => void
  continueAsGuest: () => void
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [fullName, setFullName] = useState("")
  const [contact, setContact] = useState("")
  const [contactTouched, setContactTouched] = useState(false)
  const [signupAddress, setSignupAddress] = useState("")
  const [terms, setTerms] = useState(false)
  const [authError, setAuthError] = useState("")
  const [authMessage, setAuthMessage] = useState("")
  const [authView, setAuthView] = useState<"form" | "forgot" | "reset" | "reset-success">("form")
  const [legalView, setLegalView] = useState<"terms" | "privacy" | null>(null)
  const isLogin = mode === "login"
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  useEffect(() => {
    if (recoveryMode) setAuthView("reset")
  }, [recoveryMode])
  if (authView !== "form") {
    return (
      <div
        className="overlay auth-overlay"
        onMouseDown={(event) => event.currentTarget === event.target && close()}
      >
        <div className="auth-modal forgot-modal">
          <button className="modal-close" onClick={close}>
            <Icon name="close" />
          </button>
          <div className="auth-visual">
            <img src="/assets/35564.png" alt="EATS Ria cakes" />
            <img className="auth-logo" src="/assets/2a73f.png" alt="EATS Ria" />
            <div>
              <span>Account recovery</span>
              <h2>A sweet return starts here.</h2>
            </div>
          </div>
          <form
            className="auth-form"
            onSubmit={async (event) => {
              event.preventDefault()
              setAuthError("")
              if (authView === "reset") {
                if (password.length < 8) {
                  setAuthError("Password must contain at least 8 characters.")
                  return
                }
                if (password !== confirmPassword) {
                  setAuthError("Passwords do not match.")
                  return
                }
                try {
                  await setRecoveredPassword(password)
                  setAuthView("reset-success")
                  finishRecovery()
                } catch (error) {
                  setAuthError(
                    error instanceof Error ? error.message : "Your password could not be updated.",
                  )
                }
                return
              }
              if (!validEmail) {
                setAuthError("Please enter a valid email address.")
                return
              }
              try {
                await sendPasswordReset(email)
                setAuthView("reset-success")
              } catch (error) {
                setAuthError(
                  error instanceof Error ? error.message : "The reset email could not be sent.",
                )
              }
            }}
          >
            <span className="eyebrow">Forgot Password</span>
            <h2>
              {authView === "reset-success"
                ? recoveryMode
                  ? "Password updated"
                  : "Check your email"
                : authView === "reset"
                  ? "Choose a new password"
                  : "Reset your password"}
            </h2>
            {authView === "reset-success" ? (
              <>
                <p className="auth-success">
                  {recoveryMode
                    ? "Your new password is ready. You can now log in securely."
                    : "The backend accepted the request. Check your inbox and spam folder for the secure reset link."}
                </p>
                <Button
                  onClick={() => {
                    setAuthView("form")
                    switchMode("login")
                  }}
                >
                  Back to Login
                </Button>
              </>
            ) : authView === "reset" ? (
              <>
                <label>
                  New password
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                  />
                </label>
                <label>
                  Confirm new password
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                  />
                </label>
                <Button type="submit">Update Password</Button>
              </>
            ) : (
              <>
                <label>
                  Email Address
                  <input
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@email.com"
                  />
                </label>
                <Button type="submit">Send Reset Link</Button>
              </>
            )}
            {authError && <p className="auth-error">{authError}</p>}
            {authView === "forgot" && (
              <button className="back-login" type="button" onClick={() => setAuthView("form")}>
                Back to Login
              </button>
            )}
          </form>
        </div>
      </div>
    )
  }
  return (
    <div
      className="overlay auth-overlay"
      onMouseDown={(e) => e.currentTarget === e.target && close()}
    >
      <div className="auth-modal">
        <button className="modal-close" onClick={close} aria-label="Close">
          <Icon name="close" />
        </button>
        <div className="auth-visual">
          <img src="/assets/35564.png" alt="EATS Ria cake collection" />
          <img className="auth-logo" src="/assets/2a73f.png" alt="EATS Ria" />
          <div>
            <span>Made with love</span>
            <h2>Sweet moments begin here.</h2>
          </div>
        </div>
        <form
          className="auth-form"
          onSubmit={async (event) => {
            event.preventDefault()
            setAuthError("")
            setAuthMessage("")
            if (!validEmail) {
              setAuthError("Please enter a valid email address.")
              return
            }
            if (!password) {
              setAuthError("Please enter your password.")
              return
            }
            if (!isLogin) {
              if (!isValidContact(contact)) {
                setContactTouched(true)
                setAuthError(contactErrorMessage)
                return
              }
              if (!signupAddress.trim()) {
                setAuthError("Please enter your complete delivery address.")
                return
              }
              if (password !== confirmPassword) {
                setAuthError("Passwords do not match.")
                return
              }
              if (password.length < 8) {
                setAuthError("Password must contain at least 8 characters.")
                return
              }
              if (!terms) {
                setAuthError("Please agree to the Terms and Conditions.")
                return
              }
              try {
                await onSignup({
                  email,
                  password,
                  fullName,
                  contact,
                  address: signupAddress,
                  termsAccepted: terms,
                })
                setAuthMessage("Account created successfully. Please verify your email before logging in.")
                switchMode("login")
              } catch (error) {
                setAuthError(
                  error instanceof Error ? error.message : "Your account could not be created.",
                )
              }
              return
            }
            try {
              await onLogin(email, password, remember)
            } catch (error) {
              setAuthError(
                error instanceof Error ? error.message : "Email or password is incorrect.",
              )
            }
          }}
        >
          <span className="eyebrow">{isLogin ? "Welcome back" : "Join EATS Ria"}</span>
          <h2>{isLogin ? "Log in to your account" : "Create your account"}</h2>
          <p>
            {isLogin
              ? "Track orders and make your next celebration easier."
              : "Save your details and keep every sweet order in one place."}
          </p>
          {!isLogin && (
            <label>
              Full name
              <input
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Your full name"
              />
            </label>
          )}
          <label>
            Email address
            <input
              required
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                setAuthError("")
              }}
              placeholder="Enter email"
            />
          </label>
          {!isLogin && (
            <label>
              Contact number
              <input
                className={contactTouched && !isValidContact(contact) ? "input-invalid" : ""}
                required
                inputMode="numeric"
                maxLength={11}
                value={contact}
                onBlur={() => setContactTouched(true)}
                onChange={(event) => {
                  const nextContact = sanitizeContact(event.target.value)
                  setContact(nextContact)
                  if (isValidContact(nextContact)) {
                    setContactTouched(false)
                    if (authError === contactErrorMessage) setAuthError("")
                  }
                }}
                placeholder="09XXXXXXXXX"
              />
              {(contactTouched || contact.length > 0) && !isValidContact(contact) && (
                <small className="contact-field-error">{contactErrorMessage}</small>
              )}
            </label>
          )}
          {!isLogin && (
            <fieldset className="signup-address">
              <legend>Complete Delivery Address</legend>
              <label>
                House/building, street, barangay, city, and delivery details
                <textarea
                  required
                  rows={3}
                  value={signupAddress}
                  onChange={(event) => setSignupAddress(event.target.value)}
                  placeholder="House or building number, street, barangay, city, landmark, and other necessary details"
                />
              </label>
            </fieldset>
          )}
          <label>
            Password
            <span className="password-field">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  setAuthError("")
                }}
                placeholder="Enter your password"
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)}>
                {showPassword ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          {!isLogin && (
            <label>
              Confirm password
              <input
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                type={showPassword ? "text" : "password"}
                placeholder="Confirm your password"
              />
            </label>
          )}
          {!isLogin && (
            <div className="terms-check">
              <input
                type="checkbox"
                checked={terms}
                onChange={(event) => setTerms(event.target.checked)}
              />
              <span>
                I agree to the EATS Ria{" "}
                <button type="button" onClick={() => setLegalView("terms")}>
                  Terms and Conditions
                </button>{" "}
                and{" "}
                <button type="button" onClick={() => setLegalView("privacy")}>
                  Privacy Policy
                </button>
                .
              </span>
            </div>
          )}
          {isLogin && (
            <div className="auth-options">
              <label>
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                />{" "}
                Remember me
              </label>
              <button
                type="button"
                onClick={() => {
                  setAuthView("forgot")
                  setAuthError("")
                }}
              >
                Forgot password?
              </button>
            </div>
          )}
          <Button type="submit">
            {isLogin ? "Log in" : "Create account"} <Icon name="arrow" />
          </Button>
          <button className="guest-login" type="button" onClick={continueAsGuest}>
            Continue as Guest
          </button>
          {isLogin && (
            <button
              className="google-login"
              type="button"
              onClick={() =>
                void signInWithGoogle().catch((error) =>
                  setAuthError(
                    error instanceof Error ? error.message : "Google login is unavailable.",
                  ),
                )
              }
            >
              Continue with Google
            </button>
          )}
          {authError && <p className="auth-error">{authError}</p>}
          {authMessage && <p className="auth-success">{authMessage}</p>}
          {legalView && (
            <div className="legal-panel">
              <button type="button" onClick={() => setLegalView(null)}>
                <Icon name="close" />
              </button>
              <h3>{legalView === "terms" ? "Terms and Conditions" : "Privacy Policy"}</h3>
              <p>
                {legalView === "terms"
                  ? "Orders are made to customer specifications. Lead times, payment verification, cancellation eligibility, and courier responsibilities apply to every confirmed order."
                  : "EATS Ria stores only the customer information needed to manage accounts, orders, payments, delivery, and customer support. Information is not displayed to unrelated customers."}
              </p>
            </div>
          )}
          <div className="auth-switch">
            {isLogin ? "Don’t have an account?" : "Already have an account?"}
            <button type="button" onClick={() => switchMode(isLogin ? "signup" : "login")}>
              {isLogin ? "Sign up" : "Log in"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
