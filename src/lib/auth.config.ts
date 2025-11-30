import type { NextAuthConfig } from "next-auth"

export const authConfig: NextAuthConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user
      const isAuthPage = nextUrl.pathname.startsWith("/login")
      const isApiRoute = nextUrl.pathname.startsWith("/api")
      const isFreeSwitchApi = nextUrl.pathname.startsWith("/api/freeswitch")
      const isAuthApi = nextUrl.pathname.startsWith("/api/auth")
      const isDashboard = nextUrl.pathname.startsWith("/dashboard")
      const isPublicRoute = nextUrl.pathname === "/"

      // Allow FreeSWITCH API routes without auth
      if (isFreeSwitchApi) {
        return true
      }

      // Allow auth API routes
      if (isAuthApi) {
        return true
      }

      // Protect dashboard routes
      if (isDashboard) {
        if (isLoggedIn) return true
        return false // Redirect to login
      }

      // Redirect logged in users away from login page
      if (isAuthPage) {
        if (isLoggedIn) {
          return Response.redirect(new URL("/dashboard", nextUrl))
        }
        return true
      }

      // Redirect root based on auth status
      if (isPublicRoute) {
        if (isLoggedIn) {
          return Response.redirect(new URL("/dashboard", nextUrl))
        }
        return Response.redirect(new URL("/login", nextUrl))
      }

      return true
    },
  },
  providers: [], // Added in auth.ts
}

