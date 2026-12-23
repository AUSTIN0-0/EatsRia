import { useState, useEffect } from "react"
import { setRecoveredPassword, sendPasswordReset, signInWithGoogle } from "../lib/backend"
import { Button, Icon } from "./ui"
import { contactErrorMessage, isValidContact, sanitizeContact } from "../utils/helpers"

const cities = [
  "Pateros", "Taguig", "Pasig", "Makati", "Mandaluyong", "Pasay",
  "Parañaque", "Manila", "Quezon City", "San Juan", "Marikina",
  "Caloocan", "Malabon", "Valenzuela", "Las Piñas", "Muntinlupa",
] as const

const barangaysByCity: Record<string, string[]> = {
  Pateros: ["Aguho", "Martires Delia", "Poblacion", "San Pedro", "San Roque", "Santa Ana", "Santo Rosario-Kanluran", "Santo Rosario-Silangan", "Tabacalera", "Tandang Sora"],
  Taguig: ["Bagumbayan", "Bambang", "Calzada", "Central Bicutan", "Central Signal Village", "Fort Bonifacio", "Hagonoy", "Ibayo-Tipas", "Katuparan", "Lower Bicutan", "Maharlika Village", "New Lower Bicutan", "North Daang Hari", "North Signal Village", "Palingon", "Pinagsama", "San Miguel", "Santa Ana", "South Daang Hari", "South Signal Village", "Tuktukan", "Upper Bicutan", "Ususan", "Wawa", "Western Bicutan"],
  Pasig: ["Bagong Ilog", "Dela Paz", "Kapitolyo", "Manggahan", "Maybunga", "Oranbo", "Pinagbuhatan", "Pineda", "Rosario", "San Antonio", "San Joaquin", "Santolan", "Santa Lucia", "Ugong"],
  Makati: ["Bangkal", "Bel-Air", "Carmona", "Olympia", "Palanan", "Pio del Pilar", "Poblacion", "San Antonio", "San Isidro", "San Lorenzo", "Santa Cruz", "Tejeros", "Urdaneta", "Valenzuela"],
  Mandaluyong: ["Barangka Drive", "Barangka Ibaba", "Barangka Ilaya", "Buayang Bato", "Burol", "Hagdang Bato Libis", "Hulo", "Mauway", "Plainview", "Pleasant Hills", "San Jose", "Wack-Wack"],
  Pasay: ["Barangay 1", "Barangay 2", "Barangay 3", "Barangay 4", "Barangay 5", "Barangay 6", "Barangay 7", "Barangay 8", "Barangay 9", "Barangay 10", "Maricaban", "Malibay", "San Roque", "Santa Clara", "Santo Niño", "Sunvalley", "Tramo", "Villamor"],
  "Parañaque": ["Baclaran", "BF Homes", "Don Bosco", "La Huerta", "Merville", "Moonwalk", "San Antonio", "San Dionisio", "San Isidro", "San Martin de Porres", "Santo Niño", "Sun Valley", "Tambo", "Vitalez"],
  Manila: ["Binondo", "Ermita", "Intramuros", "Malate", "Paco", "Pandacan", "Port Area", "Quiapo", "Sampaloc", "San Andres", "San Miguel", "San Nicolas", "Santa Ana", "Santa Cruz", "Tondo"],
  "Quezon City": ["Alicia", "Bagong Pag-asa", "Batasan Hills", "Commonwealth", "Cubao", "Diliman", "Fairview", "Holy Spirit", "Kamuning", "Matandang Balara", "Project 6", "Project 8", "San Bartolome", "Sikatuna Village", "Tandang Sora", "Talipapa", "UP Campus", "UP Village"],
  "San Juan": ["Balong-Bato", "Batis", "Ermitano", "Greenhills", "Halo-halo", "Kabayanan", "Little Baguio", "Maytunas", "Pasadeña", "Pedro Cruz", "Progreso", "Rivera", "Salapan", "San Perfecto", "Santa Lucia", "West Crame"],
  Marikina: ["Concepcion Uno", "Concepcion Dos", "Fortune", "Industrial Valley", "Malanday", "Marikina Heights", "Nangka", "Parang", "San Roque", "Santa Elena", "Santo Niño", "Tañong", "Tumana"],
  Caloocan: ["Bagong Barrio", "Bagong Silang", "Camarin", "Deparo", "Kaunlaran", "Maypajo", "Sangandaan", "Tala", "Monumento", "Grace Park", "Bagumbong", "Amparo"],
  Malabon: ["Acacia", "Concepcion", "Dampalit", "Flores", "Hulong Duhat", "Muzon", "Panghulo", "Potrero", "San Agustin", "Santolan", "Tonsuya", "Tinajeros"],
  Valenzuela: ["Arkong Bato", "Bagbaguin", "Bignay", "Canumay East", "Canumay West", "Dalandanan", "Gen. T. de Leon", "Karuhatan", "Mabolo", "Malinta", "Mapulang Lupa", "Marulas", "Maysan", "Parada", "Paso de Blas", "Poblacion", "Pulo", "Punturin", "Tagalag", "Ugong"],
  "Las Piñas": ["Almanza Uno", "Almanza Dos", "BF International", "Daniel Fajardo", "Elias Aldana", "Ilaya", "Manuyo Uno", "Manuyo Dos", "Pamplona Uno", "Pamplona Dos", "Pulanglupa Uno", "Pulanglupa Dos", "Talon Uno", "Talon Dos", "Talon Tres", "Talon Kuatro", "Talon Cinco", "Zapote"],
  Muntinlupa: ["Alabang", "Ayala Alabang", "Bayanan", "Buli", "Cupang", "Poblacion", "Putatan", "Sucat", "Tunasan"],
}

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
  onLogin: (
    email: string,
    password: string,
    remember: boolean,
    loginRole: "CUSTOMER" | "STAFF" | "ADMIN",
  ) => Promise<void>
  onSignup: (payload: Record<string, unknown>) => Promise<void>
  recoveryMode: boolean
  finishRecovery: () => void
  continueAsGuest: () => void
}) {
  const [showPassword, setShowPassword] = useState(false)
  const [loginRole, setLoginRole] = useState<"CUSTOMER" | "STAFF" | "ADMIN">("CUSTOMER")
  const [showLoginSelection, setShowLoginSelection] = useState(true)
  const [remember, setRemember] = useState(false)
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [firstName, setFirstName] = useState("")
  const [middleInitial, setMiddleInitial] = useState("")
  const [lastName, setLastName] = useState("")
  const [contact, setContact] = useState("")
  const [contactTouched, setContactTouched] = useState(false)
  const [houseNumber, setHouseNumber] = useState("")
  const [buildingName, setBuildingName] = useState("")
  const [street, setStreet] = useState("")
  const [barangay, setBarangay] = useState("")
  const [city, setCity] = useState("")
  const [terms, setTerms] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [authError, setAuthError] = useState("")
  const [authMessage, setAuthMessage] = useState("")
  const [authView, setAuthView] = useState<"form" | "forgot" | "reset" | "reset-success">("form")
  const [legalView, setLegalView] = useState<"terms" | "privacy" | null>(null)
  const isLogin = mode === "login"
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  const validName = (value: string) => /^[A-Za-zÀ-ÿ'’-]+(?:[ -][A-Za-zÀ-ÿ'’-]+)*$/.test(value.trim())
  const validMiddleInitial = !middleInitial || /^[A-Za-z]\.?$/.test(middleInitial.trim())
  const passwordChecks = {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  }
  const passwordStrength = Object.values(passwordChecks).filter(Boolean).length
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
                if (!passwordChecks.length || !passwordChecks.uppercase || !passwordChecks.special) {
                  setAuthError("Password must contain at least 8 characters, one uppercase letter, and one special character.")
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
                <div className="password-strength" aria-live="polite">
                  <div className="password-strength-bars">
                    {[1, 2, 3].map((level) => (
                      <span key={level} className={passwordStrength >= level ? `active level-${passwordStrength}` : ""} />
                    ))}
                  </div>
                  <div className="password-strength-label">
                    {password ? ["Weak", "Fair", "Strong"][passwordStrength - 1] || "Weak" : "Password strength"}
                  </div>
                  <ul>
                    <li className={passwordChecks.length ? "met" : ""}>At least 8 characters</li>
                    <li className={passwordChecks.uppercase ? "met" : ""}>One uppercase letter</li>
                    <li className={passwordChecks.special ? "met" : ""}>One special character</li>
                  </ul>
                </div>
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
      <div className={`auth-modal ${!isLogin ? "signup-modal" : ""}`}>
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
            if (submitting) return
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
              if (!validName(firstName)) {
                setAuthError("Please enter a valid first name.")
                return
              }
              if (!validMiddleInitial) {
                setAuthError("Middle initial must be one letter with an optional period.")
                return
              }
              if (!validName(lastName)) {
                setAuthError("Please enter a valid last name.")
                return
              }
              if (!isValidContact(contact)) {
                setContactTouched(true)
                setAuthError(contactErrorMessage)
                return
              }
              if (!houseNumber.trim() || !street.trim() || !barangay || !city) {
                setAuthError("Complete the required house, street, barangay, and city fields.")
                return
              }
              if (password !== confirmPassword) {
                setAuthError("Passwords do not match.")
                return
              }
              if (!passwordChecks.length || !passwordChecks.uppercase || !passwordChecks.special) {
                setAuthError("Password must meet all strength requirements.")
                return
              }
              if (!terms) {
                setAuthError("Please agree to the Terms and Conditions.")
                return
              }
              setSubmitting(true)
              try {
                await onSignup({
                  email,
                  password,
                  firstName: firstName.trim(),
                  middleInitial: middleInitial.trim(),
                  lastName: lastName.trim(),
                  fullName: [firstName, middleInitial, lastName].filter(Boolean).join(" ").replace(/\s+/, " ").trim(),
                  contact,
                  houseNumber: houseNumber.trim(),
                  buildingName: buildingName.trim(),
                  street: street.trim(),
                  barangay,
                  city,
                  address: [houseNumber, buildingName, street, barangay, city].filter(Boolean).join(", "),
                  termsAccepted: terms,
                })
                setAuthMessage("Account created successfully. Please verify your email before logging in.")
                switchMode("login")
                setShowLoginSelection(false)
                setLoginRole("CUSTOMER")
              } catch (error) {
                setAuthError(
                  error instanceof Error ? error.message : "Your account could not be created.",
                )
              } finally {
                setSubmitting(false)
              }
              return
            }
            setSubmitting(true)
            try {
              await onLogin(email, password, remember, loginRole)
            } catch (error) {
              setAuthError(
                error instanceof Error ? error.message : "Email or password is incorrect.",
              )
            } finally {
              setSubmitting(false)
            }
          }}
        >
          {isLogin && showLoginSelection ? (
            <div className="access-selection">
              <span className="eyebrow">Welcome to EATS Ria</span>
              <h2>Choose how you would like to continue</h2>
              <p>Select the account type that matches your access.</p>
              <div className="access-option-grid">
                {([
                  {
                    role: "CUSTOMER",
                    title: "Customer Login",
                    description: "Shop cakes, customize orders, and track your purchases.",
                    icon: "user",
                  },
                  {
                    role: "ADMIN",
                    title: "Admin Login",
                    description: "Manage products, customers, payments, and store operations.",
                    icon: "chart",
                  },
                  {
                    role: "STAFF",
                    title: "Staff Login",
                    description: "Help process orders and manage assigned daily tasks.",
                    icon: "check",
                  },
                ] as const).map((option) => (
                  <button
                    className="access-option"
                    type="button"
                    key={option.role}
                    onClick={() => {
                      setLoginRole(option.role)
                      setShowLoginSelection(false)
                      setAuthError("")
                    }}
                  >
                    <span className="access-option-icon">
                      <Icon name={option.icon} />
                    </span>
                    <strong>{option.title}</strong>
                    <span>{option.description}</span>
                    <span className="access-option-arrow" aria-hidden="true">
                      <Icon name="arrow" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <span className="eyebrow">
                {isLogin
                  ? `${loginRole.charAt(0) + loginRole.slice(1).toLowerCase()} access`
                  : "Join EATS Ria"}
              </span>
              <h2>{isLogin ? "Log in to your account" : "Create your account"}</h2>
              <p>
                {isLogin
                  ? loginRole === "CUSTOMER"
                    ? "Track orders and make your next celebration easier."
                    : loginRole === "ADMIN"
                      ? "Sign in to manage the EATS Ria workspace."
                      : "Sign in to support store operations."
                  : "Save your details and keep every sweet order in one place."}
              </p>
              {isLogin && (
                <button
                  className="back-access-options"
                  type="button"
                  onClick={() => {
                    setShowLoginSelection(true)
                    setAuthError("")
                  }}
                >
                  <span aria-hidden="true">←</span> Back to access options
                </button>
              )}
          {!isLogin && (
            <fieldset className="signup-section">
              <legend>Personal Information</legend>
              <div className="signup-field-grid signup-personal-grid">
                <label>
                  First Name <span className="required-mark" aria-label="Required">*</span>
                  <input required value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="First name" />
                </label>
                <label>
                  Middle Initial <small>Optional</small>
                  <input value={middleInitial} maxLength={2} onChange={(event) => setMiddleInitial(event.target.value)} placeholder="M." />
                </label>
                <label>
                  Last Name <span className="required-mark" aria-label="Required">*</span>
                  <input required value={lastName} onChange={(event) => setLastName(event.target.value)} placeholder="Last name" />
                </label>
                <label className="signup-email-field">
                  Email Address <span className="required-mark" aria-label="Required">*</span>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setAuthError("")
                    }}
                    placeholder="name@example.com"
                  />
                  <small className="field-qualification">Use a valid, unique email address</small>
                </label>
                <label className="signup-contact-field">
                  Contact Number <span className="required-mark" aria-label="Required">*</span>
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
              </div>
            </fieldset>
          )}
          {isLogin && (
            <label>
              Email Address <span className="required-mark" aria-label="Required">*</span>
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
          )}
          {!isLogin && (
            <fieldset className="signup-section signup-address">
              <legend>Address Information</legend>
              <div className="signup-field-grid signup-address-grid">
                <label>
                  House Number <span className="required-mark" aria-label="Required">*</span>
                  <input required value={houseNumber} onChange={(event) => setHouseNumber(event.target.value)} placeholder="House number" />
                </label>
                <label>
                  Building Name or Number <small>Optional</small>
                  <input value={buildingName} onChange={(event) => setBuildingName(event.target.value)} placeholder="Building name or number" />
                </label>
                <label className="signup-street-field">
                  Street <span className="required-mark" aria-label="Required">*</span>
                  <input required value={street} onChange={(event) => setStreet(event.target.value)} placeholder="Street" />
                </label>
                <label>
                  City <span className="required-mark" aria-label="Required">*</span>
                  <select
                    required
                    value={city}
                    onChange={(event) => {
                      setCity(event.target.value)
                      setBarangay("")
                    }}
                  >
                    <option value="">Select city</option>
                    {cities.map((cityOption) => (
                      <option key={cityOption} value={cityOption}>{cityOption}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Barangay <span className="required-mark" aria-label="Required">*</span>
                  <select
                    required
                    value={barangay}
                    onChange={(event) => setBarangay(event.target.value)}
                    disabled={!city}
                  >
                    <option value="">Select barangay</option>
                    {(barangaysByCity[city] || []).map((barangayOption) => (
                      <option key={barangayOption} value={barangayOption}>{barangayOption}</option>
                    ))}
                  </select>
                </label>
              </div>
            </fieldset>
          )}
          {!isLogin ? (
            <fieldset className="signup-section signup-security">
              <legend>Account Security</legend>
              <div className="signup-field-grid">
                <label>
                  Password <span className="required-mark" aria-label="Required">*</span>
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
                <label>
                  Confirm Password <span className="required-mark" aria-label="Required">*</span>
                  <input
                    required
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    type={showPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                  />
                </label>
              </div>
              <div className="password-strength" aria-live="polite">
                <div className="password-strength-bars">
                  {[1, 2, 3].map((level) => (
                    <span key={level} className={passwordStrength >= level ? `active level-${passwordStrength}` : ""} />
                  ))}
                </div>
                <div className="password-strength-label">
                  {password ? ["Weak", "Fair", "Strong"][passwordStrength - 1] || "Weak" : "Password strength"}
                </div>
                <ul>
                  <li className={passwordChecks.length ? "met" : ""}>At least 8 characters</li>
                  <li className={passwordChecks.uppercase ? "met" : ""}>One uppercase letter</li>
                  <li className={passwordChecks.special ? "met" : ""}>One special character</li>
                </ul>
              </div>
            </fieldset>
          ) : (
            <label>
              Password <span className="required-mark" aria-label="Required">*</span>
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
          <Button type="submit" disabled={submitting}>
            {submitting ? "Please wait..." : isLogin ? "Log in" : "Create account"} <Icon name="arrow" />
          </Button>
          {isLogin && loginRole === "CUSTOMER" && (
            <button className="guest-login" type="button" onClick={continueAsGuest}>
              Continue as Guest
            </button>
          )}
          {isLogin && loginRole === "CUSTOMER" && (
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
            </>
          )}
          {(!isLogin || (!showLoginSelection && loginRole === "CUSTOMER")) && (
            <div className="auth-switch">
              {isLogin ? "Don’t have an account?" : "Already have an account?"}
              <button type="button" onClick={() => switchMode(isLogin ? "signup" : "login")}>
                {isLogin ? "Sign up" : "Log in"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
