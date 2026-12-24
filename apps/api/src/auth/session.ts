export const SESSION_COOKIE = "busconnect_session";
export const SESSION_HOURS = 12;
export const SESSION_MAX_AGE_MS = SESSION_HOURS * 60 * 60 * 1000;

export type SessionRole = "admin" | "dispatcher" | "driver";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: SessionRole;
};

export type JwtPayload = {
  sub: string;
  role: SessionRole;
};

export function cookieSecure() {
  const origin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
  return !origin.includes("localhost") && !origin.includes("127.0.0.1");
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(),
    path: "/",
    maxAge: SESSION_MAX_AGE_MS,
  };
}
