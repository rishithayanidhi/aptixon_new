"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { INFOTECH_USER_DASHBOARD_ROUTE } from "@/lib/auth";
import { getApiUrl } from "@/lib/api-url";
import {
  broadcastAuthSessionEvent,
  setSessionGeneration,
} from "@/lib/auth-session";
import { getApiErrorMessage, getUiErrorMessage } from "@/lib/ui-errors";
import { useToast } from "@/components/feedback/toast-provider";
interface AuthResponse {
  success: boolean;
  message: string;
  sessionGeneration?: string;
  user?: {
    id: string;
    email: string;
    fullName: string;
    role: "USER" | "ADMIN";
  };
}

export default function LoginPage() {
  const { showToast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const isRegisterMode = pathname === "/register";

  const [accountType, setAccountType] = useState<"User" | "Admin">("User");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const redirectNoticeHandled = useRef(false);

  function reportError(errorMessage: string) {
    setMessage(errorMessage);
    showToast(errorMessage, "error");
  }

  useEffect(() => {
    if (redirectNoticeHandled.current) {
      return;
    }

    const reason = new URLSearchParams(window.location.search).get("reason");

    if (reason === "session-expired") {
      redirectNoticeHandled.current = true;
      reportError("Your session has expired. Please sign in again.");
    } else if (reason === "login-required") {
      redirectNoticeHandled.current = true;
      reportError("Please log in to access the admin workspace.");
    }
  }, [showToast]);

  function switchMode(register: boolean) {
    setMessage("");
    setShowPassword(false);
    router.push(register ? "/register" : "/login");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const normalizedEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      reportError("Enter a valid email address.");
      return;
    }

    if (isRegisterMode) {
      if (fullName.trim().length < 2) {
        reportError("Please enter your full name.");
        return;
      }

      if (password.length < 8 || password.length > 72) {
        reportError("Password must be between 8 and 72 characters.");
        return;
      }

      if (password !== confirmPassword) {
        reportError("Passwords do not match.");
        return;
      }

      if (!acceptedTerms) {
        reportError("Please accept the Terms and Conditions.");
        return;
      }
    } else if (!password) {
      reportError("Enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const apiUrl = getApiUrl();

      const endpoint = isRegisterMode
        ? "/api/v1/auth/register"
        : "/api/v1/auth/login";

      const body = isRegisterMode
        ? {
            fullName: fullName.trim(),
            email: normalizedEmail,
            password,
          }
        : {
            email: normalizedEmail,
            password,
            accountType: accountType === "Admin" ? "ADMIN" : "USER",
          };

      const response = await fetch(`${apiUrl}${endpoint}`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = (await response.json()) as AuthResponse;

      if (!response.ok || !result.success) {
        reportError(
          getApiErrorMessage(
            result,
            (isRegisterMode
              ? "Registration failed. Please try again."
              : "Login failed. Please try again."),
          ),
        );
        return;
      }

      if (isRegisterMode) {
        setMessage("Account created successfully. Please sign in.");
        showToast("Account created successfully. Please sign in.", "success");
        setPassword("");
        setConfirmPassword("");
        setAcceptedTerms(false);

        window.setTimeout(() => {
          switchMode(false);
        }, 1200);

        return;
      }

      if (!result.user) {
        reportError("Unable to verify your account. Please try again.");
        return;
      }

      if (!result.sessionGeneration) {
        reportError("Unable to complete sign-in. Please try again.");
        return;
      }

      setSessionGeneration(result.sessionGeneration);
      broadcastAuthSessionEvent("login", result.sessionGeneration);

      if (result.user.role === "ADMIN") {
        window.location.href = "/admin/kanban";
        return;
      }

      if (result.user.role === "USER") {
        window.location.href = INFOTECH_USER_DASHBOARD_ROUTE;
        return;
      }

      reportError("Your account does not have a valid role.");
    } catch (error) {
      console.error("Authentication error:", error);
      reportError(
        getUiErrorMessage(error, "Unable to connect to the server. Please try again."),
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleGoogleSignIn() {
    const info = "Google sign-in is not configured yet.";
    setMessage(info);
    showToast(info, "warning");
  }

  return (
    <main className="page">
      <div className="topWave" aria-hidden="true" />
      <div className="rightGlow" aria-hidden="true" />
      <div className="bottomWaves" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <section className="layout">
        <div className="intro">
          <div className="brandRule" />

          <h1>
            Welcome to
            <br />
            Aptixon <span>Infotech</span>
          </h1>

          <p className="introText">
            Access your workspace, projects and resources
            <br className="desktopBreak" />
            in a secure and unified platform.
          </p>
        </div>

        <section
          key={isRegisterMode ? "register" : "login"}
          className={`loginCard ${
            isRegisterMode ? "registerMode" : "loginMode"
          }`}
          aria-labelledby="auth-title"
        >
          <header className="cardHeader">
            <h2 id="auth-title">
              {isRegisterMode ? "Create Account" : "Sign In"}
            </h2>
            <p>
              to <span>Aptixon Infotech</span>
            </p>
          </header>

          {!isRegisterMode && (
            <div
              className="accountSwitch"
              role="tablist"
              aria-label="Account type"
            >
              <button
                type="button"
                role="tab"
                aria-selected={accountType === "User"}
                className={accountType === "User" ? "activeTab" : "tab"}
                onClick={() => {
                  setAccountType("User");
                  setMessage("");
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                </svg>
                User
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={accountType === "Admin"}
                className={accountType === "Admin" ? "activeTab" : "tab"}
                onClick={() => {
                  setAccountType("Admin");
                  setMessage("");
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="7" width="18" height="14" rx="2" />
                  <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
                </svg>
                Admin
              </button>
            </div>
          )}

          <form
            key={isRegisterMode ? "register-form" : "login-form"}
            className="form authFormTransition"
            onSubmit={handleSubmit}
          >
            {isRegisterMode && (
              <label className="inputWrap">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21v-2a8 8 0 0 1 16 0v2" />
                </svg>
                <input
                  type="text"
                  placeholder="Enter your full name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  minLength={2}
                  maxLength={150}
                  required
                />
              </label>
            )}

            <label className="inputWrap">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m4 7 8 6 8-6" />
              </svg>
              <input
                type="email"
                placeholder="Enter your email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>

            <label className="inputWrap">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              <input
                type={showPassword ? "text" : "password"}
                placeholder={
                  isRegisterMode
                    ? "Create a password (8–72 characters)"
                    : "Enter your password"
                }
                autoComplete={
                  isRegisterMode ? "new-password" : "current-password"
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={isRegisterMode ? 8 : undefined}
                maxLength={isRegisterMode ? 72 : undefined}
                required
              />
              <button
                type="button"
                className="visibilityButton"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="m3 3 18 18M10.6 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7c1.5 0 2.8-.4 4-1" />
                    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                  </svg>
                )}
              </button>
            </label>

            {isRegisterMode && (
              <>
                <label className="inputWrap">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="10" width="16" height="11" rx="2" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  </svg>
                  <input
                    type="password"
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    minLength={8}
                    maxLength={72}
                    required
                  />
                </label>

                <label className="check">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(event) => setAcceptedTerms(event.target.checked)}
                  />
                  I accept the Terms and Conditions
                </label>
              </>
            )}

            {!isRegisterMode && (
              <div className="forgotRow">
                <button
                  type="button"
                  onClick={() => {
                    const info =
                      "Password recovery is not configured yet. Contact Aptixon support.";
                    setMessage(info);
                    showToast(info, "warning");
                  }}
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button type="submit" className="signInButton" disabled={isLoading}>
              {isLoading
                ? isRegisterMode
                  ? "Creating Account..."
                  : "Signing In..."
                : isRegisterMode
                  ? "Create Account"
                  : "Sign In"}
              {!isLoading && <span aria-hidden="true">→</span>}
            </button>

            {message && (
              <p className="formMessage" role="alert">
                {message}
              </p>
            )}
          </form>

          {/* {!isRegisterMode && (
            <>
              <div className="separator">
                <span />
                <b>or</b>
                <span />
              </div>

              <button
                type="button"
                className="googleButton"
                onClick={handleGoogleSignIn}
              >
                <span className="googleG">G</span>
                Continue with Google
              </button>
            </>
          )} */}

          <p className="registerText">
            {isRegisterMode ? (
              <>
                Already have an account? <Link href="/login">Sign In</Link>
              </>
            ) : accountType === "User" ? (
              <>
                New to Aptixon Infotech?{" "}
                <Link href="/register">Register Now</Link>
              </>
            ) : (
              <span aria-disabled="true">
                Registration is unavailable for Admin accounts.
              </span>
            )}
          </p>
        </section>
      </section>
    </main>
  );
}
