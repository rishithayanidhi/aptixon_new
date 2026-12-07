export const APTIXON_AUTH_SESSION_KEY = "aptixon.authenticated";
export const INFOTECH_ROUTE = "/businesses/infotech";
export const INFOTECH_USER_DASHBOARD_ROUTE = `${INFOTECH_ROUTE}/user_dashboard`;
export const INFOTECH_LOGIN_HREF = `/login?next=${encodeURIComponent(INFOTECH_ROUTE)}`;

export function getLoginRedirectHref(code?: string) {
  return code === "SESSION_EXPIRED"
    ? "/login?reason=session-expired"
    : "/login?reason=login-required";
}
