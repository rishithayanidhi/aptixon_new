
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Clock3,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import {
  INFOTECH_LOGIN_HREF,
  INFOTECH_ROUTE,
  INFOTECH_USER_DASHBOARD_ROUTE,
  getLoginRedirectHref,
} from "@/lib/auth";
import { getApiUrl } from "@/lib/api-url";
import { getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";

interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: "USER" | "ADMIN";
}

interface CurrentUserResponse {
  success: boolean;
  code?: string;
  sessionExpiresAt?: string;
  user?: AuthUser;
}

const SESSION_IDLE_TIMEOUT_MS = 5 * 60 * 1000;
const SESSION_IDLE_WARNING_MS = 2 * 60 * 1000;
const SESSION_ACTIVITY_PING_INTERVAL_MS = 60 * 1000;

function formatSessionCountdown(seconds: number) {
  const remaining = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const secondsRemaining = remaining % 60;
  const pad = (value: number) => String(value).padStart(2, "0");

  return hours > 0
    ? `${pad(hours)}:${pad(minutes)}:${pad(secondsRemaining)}`
    : `${pad(minutes)}:${pad(secondsRemaining)}`;
}

const links = [
  ["Home", "/"],
  ["About Us", "/about"],
  ["Our Businesses", "/businesses"],
  ["Projects", "/projects"],
  ["Careers", "/careers"],
  ["Contact Us", "/contact"],
];

const businessLinks = [
  ["Aptixon Infotech", INFOTECH_ROUTE],
  ["Aptixon Sports", "/businesses/sports"],
  ["Aptixon EVENTRA", "/businesses/eventra"],
];

async function requestLogout() {
  const apiUrl = getApiUrl();

  const response = await fetch(`${apiUrl}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Logout failed. Please try again.");
  }
}

export function Navigation() {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [sessionExpiresAt, setSessionExpiresAt] = useState<string | null>(null);
  const [sessionSecondsRemaining, setSessionSecondsRemaining] = useState<
    number | null
  >(null);
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState<
    number | null
  >(null);
  const siteHeaderRef = useRef<HTMLElement>(null);
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const sessionErrorNotified = useRef(false);
  const sessionRedirecting = useRef(false);
  const staySignedInHandler = useRef<() => void>(() => {});

  const pathname = usePathname();

  // Authentication controls appear on Infotech and portal pages.
  const isInfotechPage =
    pathname === INFOTECH_ROUTE ||
    (pathname.startsWith(`${INFOTECH_ROUTE}/`) &&
      pathname !== INFOTECH_USER_DASHBOARD_ROUTE);
  const isAdminPortal = pathname === "/admin/kanban";
  const isEmployeePortal =
    pathname === INFOTECH_USER_DASHBOARD_ROUTE || pathname === "/employee";
  const isPortal = isAdminPortal || isEmployeePortal;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      if (pathname === "/login" || pathname === "/register") {
        if (active) {
          setAuthChecked(true);
          setUser(null);
          setSessionExpiresAt(null);
        }
        return;
      }

      setAuthChecked(false);
      setLogoutError("");

      try {
        const apiUrl = getApiUrl();

        const response = await fetch(`${apiUrl}/api/v1/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });
        const result = (await response.json()) as CurrentUserResponse;

        if (!response.ok) {
          if (active) {
            setUser(null);
            setSessionExpiresAt(null);
            if (response.status === 401) {
              sessionErrorNotified.current = false;
              if (result.code === "SESSION_EXPIRED") {
                sessionRedirecting.current = true;
                window.location.assign(getLoginRedirectHref(result.code));
              }
            } else if (!sessionErrorNotified.current) {
              sessionErrorNotified.current = true;
              showToast(
                "Unable to verify your session. Please try again.",
                "error",
              );
            }
          }
          return;
        }

        sessionErrorNotified.current = false;
        sessionRedirecting.current = false;
        const currentUser =
          result.success && result.user ? result.user : null;

        if (active) {
          setUser(currentUser);
          setSessionExpiresAt(
            currentUser && typeof result.sessionExpiresAt === "string"
              ? result.sessionExpiresAt
              : null,
          );
        }
      } catch (error) {
        console.error("Navigation session check failed:", error);

        if (active) {
          setUser(null);
          if (!sessionErrorNotified.current) {
            sessionErrorNotified.current = true;
            showToast(
              getUiErrorMessage(
                error,
                "Unable to verify your session. Please try again.",
              ),
              "error",
            );
          }
        }
      } finally {
        if (active) setAuthChecked(true);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [pathname, showToast]);

  useEffect(() => {
    if (!user || !sessionExpiresAt) {
      setSessionSecondsRemaining(null);
      setIdleSecondsRemaining(null);
      staySignedInHandler.current = () => {};
      return;
    }

    const expiresAt = Date.parse(sessionExpiresAt);
    if (!Number.isFinite(expiresAt)) {
      setSessionSecondsRemaining(null);
      setIdleSecondsRemaining(null);
      return;
    }

    let lastActivityAt = Date.now();
    let lastActivityPingAt = Date.now();

    function redirectToLogin() {
      if (sessionRedirecting.current) {
        return;
      }

      sessionRedirecting.current = true;
      window.location.assign(getLoginRedirectHref("SESSION_EXPIRED"));
    }

    function refreshServerSession() {
      lastActivityPingAt = Date.now();
      void fetch(`${getApiUrl()}/api/v1/auth/me`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      })
        .then((response) => {
          if (response.status === 401) {
            redirectToLogin();
            return;
          }

          if (!response.ok) {
            throw new Error("Unable to refresh the active session.");
          }
        })
        .catch((error) => {
          console.error("Session activity check failed:", error);
        });
    }

    function updateCountdowns() {
      const now = Date.now();
      const sessionSeconds = Math.ceil((expiresAt - now) / 1000);
      const idleSeconds = Math.ceil(
        (SESSION_IDLE_TIMEOUT_MS - (now - lastActivityAt)) / 1000,
      );

      setSessionSecondsRemaining(Math.max(0, sessionSeconds));
      setIdleSecondsRemaining(
        idleSeconds <= SESSION_IDLE_WARNING_MS / 1000
          ? Math.max(0, idleSeconds)
          : null,
      );

      if (sessionSeconds <= 0 || idleSeconds <= 0) {
        redirectToLogin();
      }
    }

    function recordActivity(forcePing = false) {
      if (sessionRedirecting.current) {
        return;
      }

      const now = Date.now();
      if (
        now - lastActivityAt >= SESSION_IDLE_TIMEOUT_MS ||
        now >= expiresAt
      ) {
        redirectToLogin();
        return;
      }

      lastActivityAt = now;
      setIdleSecondsRemaining(null);

      if (
        forcePing ||
        lastActivityAt - lastActivityPingAt >= SESSION_ACTIVITY_PING_INTERVAL_MS
      ) {
        refreshServerSession();
      }
    }

    const handleUserActivity = (event: Event) => {
      if (
        event.target instanceof Element &&
        event.target.closest(".session-stay-signed-in")
      ) {
        return;
      }

      recordActivity();
    };
    staySignedInHandler.current = () => recordActivity(true);

    updateCountdowns();
    const countdownInterval = window.setInterval(updateCountdowns, 1000);
    const activityEvents: (keyof WindowEventMap)[] = [
      "pointerdown",
      "pointermove",
      "keydown",
      "touchstart",
      "scroll",
    ];
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, handleUserActivity, {
        passive: true,
      }),
    );

    return () => {
      window.clearInterval(countdownInterval);
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, handleUserActivity),
      );
      staySignedInHandler.current = () => {};
    };
  }, [sessionExpiresAt, user]);

  useEffect(() => {
    setOpen(false);
    setBusinessMenuOpen(false);
    setAccountMenuOpen(false);
    setLogoutError("");
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const mobileQuery = window.matchMedia("(max-width: 760px)");
    if (!mobileQuery.matches) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setBusinessMenuOpen(false);
        menuToggleRef.current?.focus();
      }
    }

    function handleViewportChange(event: MediaQueryListEvent) {
      if (!event.matches) setOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    mobileQuery.addEventListener("change", handleViewportChange);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      mobileQuery.removeEventListener("change", handleViewportChange);
    };
  }, [open]);

  useEffect(() => {
    if (!open && !businessMenuOpen && !accountMenuOpen) return;

    function handleSubmenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBusinessMenuOpen(false);
        setAccountMenuOpen(false);
      }
    }

    function handleOutsidePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        siteHeaderRef.current &&
        !siteHeaderRef.current.contains(event.target)
      ) {
        setOpen(false);
        setBusinessMenuOpen(false);
        setAccountMenuOpen(false);
      }
    }

    function handleOutsideFocus(event: FocusEvent) {
      if (
        event.target instanceof Node &&
        siteHeaderRef.current &&
        !siteHeaderRef.current.contains(event.target)
      ) {
        setOpen(false);
        setBusinessMenuOpen(false);
        setAccountMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleSubmenuKeyDown);
    window.addEventListener("pointerdown", handleOutsidePointerDown);
    window.addEventListener("focusin", handleOutsideFocus);
    return () => {
      window.removeEventListener("keydown", handleSubmenuKeyDown);
      window.removeEventListener("pointerdown", handleOutsidePointerDown);
      window.removeEventListener("focusin", handleOutsideFocus);
    };
  }, [open, businessMenuOpen, accountMenuOpen]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await requestLogout();

      setUser(null);
      window.location.assign(INFOTECH_ROUTE);
    } catch (error) {
      console.error("Logout error:", error);
      const message = getUiErrorMessage(
        error,
        "Unable to log out. Please try again.",
      );
      setLogoutError(message);
      showToast(message, "error");
      setIsLoggingOut(false);
    }
  }

  return (
    <header ref={siteHeaderRef} className="site-header">
      <div className="nav-wrap">
        <Link
          href="/"
          prefetch={false}
          className="brand"
          aria-label="Aptixon home"
        >
          <img
            src="/images/aptixon-logo.jpeg"
            alt="Aptixon - Together We Build Better World"
          />
        </Link>

        <div className="brand-divider" />

        <button
          ref={menuToggleRef}
          className="mobile-toggle"
          onClick={() => setOpen((current) => !current)}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-controls="site-navigation"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>

        <nav
          id="site-navigation"
          aria-label="Main navigation"
          className={open ? "nav-links open" : "nav-links"}
        >
          {links.map(([name, href]) =>
            name === "Our Businesses" ? (
              <div
                className={`nav-dropdown ${businessMenuOpen ? "open" : "closed"}`}
                key={href}
                onPointerEnter={(event) => {
                  if (
                    event.pointerType === "mouse" &&
                    window.matchMedia("(min-width: 761px)").matches
                  ) {
                    setBusinessMenuOpen(true);
                  }
                }}
                onPointerLeave={(event) => {
                  if (
                    event.pointerType === "mouse" &&
                    window.matchMedia("(min-width: 761px)").matches
                  ) {
                    setBusinessMenuOpen(false);
                  }
                }}
              >
                <button
                  type="button"
                  className={isActive("/businesses") ? "active" : undefined}
                  aria-controls="business-submenu"
                  aria-expanded={businessMenuOpen}
                  onClick={(event) => {
                    if (
                      event.detail > 0 &&
                      window.matchMedia(
                        "(min-width: 761px) and (hover: hover) and (pointer: fine)",
                      ).matches
                    ) {
                      setBusinessMenuOpen(true);
                    } else {
                      setBusinessMenuOpen((current) => !current);
                    }
                  }}
                >
                  {name}
                  <ChevronDown size={14} />
                </button>

                <div className="nav-dropdown-menu" id="business-submenu">
                  {businessLinks.map(([businessName, businessHref]) => (
                    <Link
                      key={businessHref}
                      href={businessHref}
                      prefetch={false}
                      onClick={() => {
                        setBusinessMenuOpen(false);
                        setOpen(false);
                      }}
                    >
                      {businessName}
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <Link
                key={href}
                href={href}
                prefetch={false}
                className={isActive(href) ? "active" : undefined}
                aria-current={isActive(href) ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {name}
              </Link>
            ),
          )}
        </nav>

        {/* Top-right action */}
        <div className="nav-account">
          {user && sessionSecondsRemaining !== null && (
            <div className="session-timer" aria-label="Session time remaining">
              <div className="session-timer-row">
                <Clock3 size={14} aria-hidden="true" />
                <span className="session-timer-label">Session</span>
                <time dateTime={`PT${sessionSecondsRemaining}S`}>
                  {formatSessionCountdown(sessionSecondsRemaining)}
                </time>
              </div>
              {idleSecondsRemaining !== null && (
                <div className="session-idle-warning">
                  <span className="session-idle-label">Idle logout</span>
                  <time dateTime={`PT${idleSecondsRemaining}S`}>
                    {formatSessionCountdown(idleSecondsRemaining)}
                  </time>
                  <button
                    type="button"
                    className="session-stay-signed-in"
                    aria-label="Stay signed in"
                    title="Stay signed in"
                    onClick={() => staySignedInHandler.current()}
                  >
                    <span className="session-stay-full">Stay signed in</span>
                    <span className="session-stay-compact" aria-hidden="true">
                      Stay
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {!isPortal &&
            authChecked &&
            (!user || (user.role !== "ADMIN" && !isInfotechPage)) && (
            <Link
              className="btn btn-green nav-login-link"
              href={INFOTECH_LOGIN_HREF}
              prefetch={false}
            >
              Login
            </Link>
          )}

          {user &&
            (isInfotechPage ||
              user.role === "ADMIN" ||
              (isEmployeePortal && user.role === "USER")) && (
              <div
                className={`nav-dropdown ${accountMenuOpen ? "open" : "closed"}`}
                onPointerEnter={(event) => {
                  if (
                    event.pointerType === "mouse" &&
                    window.matchMedia("(min-width: 761px)").matches
                  ) {
                    setAccountMenuOpen(true);
                  }
                }}
                onPointerLeave={(event) => {
                  if (
                    event.pointerType === "mouse" &&
                    window.matchMedia("(min-width: 761px)").matches
                  ) {
                    setAccountMenuOpen(false);
                  }
                }}
              >
                <button
                  type="button"
                  className={`portal-nav-trigger${
                    user.role === "ADMIN" ? " admin-trigger" : ""
                  }${accountMenuOpen ? " active" : ""}`}
                  aria-controls="account-menu"
                  aria-expanded={accountMenuOpen}
                  onClick={(event) => {
                    if (
                      event.detail > 0 &&
                      window.matchMedia(
                        "(min-width: 761px) and (hover: hover) and (pointer: fine)",
                      ).matches
                    ) {
                      setAccountMenuOpen(true);
                    } else {
                      setAccountMenuOpen((current) => !current);
                    }
                  }}
                >
                  {user.role === "ADMIN" ? "Admin" : "User"}
                  <ChevronDown size={14} />
                </button>

                <div
                  className="nav-dropdown-menu portal-nav-menu"
                  id="account-menu"
                >
                  <div className="portal-nav-details">
                    <strong>{user.fullName}</strong>
                    <span>{user.email}</span>
                    <small>
                      {user.role === "ADMIN" ? "Administrator" : "User"}
                    </small>
                  </div>

                  {user.role === "ADMIN" && (
                    <Link
                      className="portal-nav-workspace"
                      href="/admin/kanban"
                      prefetch={false}
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setOpen(false);
                      }}
                    >
                      <LayoutDashboard size={16} />
                      Admin workspace
                    </Link>
                  )}

                  {logoutError && (
                    <p className="formMessage" role="alert">
                      {logoutError}
                    </p>
                  )}

                  <button
                    type="button"
                    className="portal-nav-logout"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                  >
                    <LogOut size={15} />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              </div>
            )}

        </div>
      </div>
      {open && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => {
            setOpen(false);
            setBusinessMenuOpen(false);
          }}
        />
      )}
    </header>
  );
}
