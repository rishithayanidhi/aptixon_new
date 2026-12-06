
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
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
  user?: AuthUser;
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
  const menuToggleRef = useRef<HTMLButtonElement>(null);
  const sessionErrorNotified = useRef(false);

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

        if (!response.ok) {
          if (active) {
            setUser(null);
            if (response.status === 401) {
              sessionErrorNotified.current = false;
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
        const result =
          (await response.json()) as CurrentUserResponse;
        const currentUser =
          result.success && result.user ? result.user : null;

        if (active) {
          setUser(currentUser);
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
    if (!businessMenuOpen && !accountMenuOpen) return;

    function handleSubmenuKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setBusinessMenuOpen(false);
        setAccountMenuOpen(false);
      }
    }

    window.addEventListener("keydown", handleSubmenuKeyDown);
    return () => window.removeEventListener("keydown", handleSubmenuKeyDown);
  }, [businessMenuOpen, accountMenuOpen]);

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
    <header className="site-header">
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
