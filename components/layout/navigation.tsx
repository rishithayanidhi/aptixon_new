
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  Mail,
  Menu,
  X,
} from "lucide-react";
import {
  INFOTECH_LOGIN_HREF,
  INFOTECH_ROUTE,
  INFOTECH_USER_DASHBOARD_ROUTE,
} from "@/lib/auth";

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
  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

  const response = await fetch(`${apiUrl}/api/v1/auth/logout`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Logout failed. Please try again.");
  }
}

export function Navigation() {
  const [open, setOpen] = useState(false);
  const [businessMenuOpen, setBusinessMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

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
      if (!isInfotechPage && !isPortal) {
        if (active) {
          setAuthChecked(false);
          setUser(null);
        }
        return;
      }

      setAuthChecked(false);
      setLogoutError("");

      try {
        const apiUrl =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

        const response = await fetch(`${apiUrl}/api/v1/auth/me`, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
        });

        if (!response.ok) {
          if (active) setUser(null);
          return;
        }

        const result =
          (await response.json()) as CurrentUserResponse;
        const currentUser =
          result.success && result.user ? result.user : null;

        if (active) {
          if (
            pathname === INFOTECH_ROUTE &&
            currentUser?.role === "ADMIN"
          ) {
            setIsLoggingOut(true);

            try {
              await requestLogout();
              if (active) setUser(null);
            } catch (error) {
              console.error("Automatic admin logout failed:", error);

              if (active) {
                setUser(currentUser);
                setLogoutError(
                  "Unable to log out automatically. Please try again.",
                );
              }
            } finally {
              if (active) setIsLoggingOut(false);
            }
          } else {
            setUser(currentUser);
          }
        }
      } catch (error) {
        console.error("Navigation session check failed:", error);

        if (active) setUser(null);
      } finally {
        if (active) setAuthChecked(true);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
    setBusinessMenuOpen(false);
    setAccountMenuOpen(false);
    setLogoutError("");
  }, [pathname]);

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError("");

    try {
      await requestLogout();

      setUser(null);
      window.location.assign(INFOTECH_ROUTE);
    } catch (error) {
      console.error("Logout error:", error);
      setLogoutError("Unable to log out. Please try again.");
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
          className="mobile-toggle"
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X /> : <Menu />}
        </button>

        <nav className={open ? "nav-links open" : "nav-links"}>
          {links.map(([name, href]) =>
            name === "Our Businesses" ? (
              <div
                className={`nav-dropdown ${businessMenuOpen ? "open" : "closed"}`}
                key={href}
                onMouseEnter={() => setBusinessMenuOpen(true)}
                onMouseLeave={() => setBusinessMenuOpen(false)}
              >
                <button
                  type="button"
                  className={isActive("/businesses") ? "active" : undefined}
                  aria-expanded={businessMenuOpen}
                  onClick={() => setBusinessMenuOpen((current) => !current)}
                >
                  {name}
                  <ChevronDown size={14} />
                </button>

                <div className="nav-dropdown-menu">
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
          {!isInfotechPage && !isPortal && (
            <Link
              className="btn btn-green nav-cta"
              href="/contact"
              prefetch={false}
            >
              <Mail size={17} />
              Get in Touch
            </Link>
          )}

          {authChecked &&
            user &&
            (isInfotechPage ||
              (isAdminPortal && user.role === "ADMIN") ||
              (isEmployeePortal && user.role === "USER")) && (
              <div
                className={`nav-dropdown ${accountMenuOpen ? "open" : "closed"}`}
                onMouseEnter={() => setAccountMenuOpen(true)}
                onMouseLeave={() => setAccountMenuOpen(false)}
              >
                <button
                  type="button"
                  className={`portal-nav-trigger${accountMenuOpen ? " active" : ""}`}
                  aria-expanded={accountMenuOpen}
                  onClick={() => setAccountMenuOpen(true)}
                >
                  {user.role === "ADMIN" ? "Admin" : "User"}
                  <ChevronDown size={14} />
                </button>

                <div className="nav-dropdown-menu portal-nav-menu">
                  <div className="portal-nav-details">
                    <strong>{user.fullName}</strong>
                    <span>{user.email}</span>
                    <small>
                      {user.role === "ADMIN" ? "Administrator" : "User"}
                    </small>
                  </div>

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
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </button>
                </div>
              </div>
            )}

          {isInfotechPage && authChecked && !user && (
            <Link
              className="nav-login-link"
              href={INFOTECH_LOGIN_HREF}
              prefetch={false}
            >
              Login
            </Link>
          )}

        </div>
      </div>
    </header>
  );
}
