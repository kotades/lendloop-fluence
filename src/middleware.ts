import { NextResponse, type NextRequest } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";
import { isClerkConfigured } from "./lib/clerk-config";

const clerkHandler = clerkMiddleware();

/**
 * Uses Clerk middleware whenever Clerk credentials are present; falls back cleanly
 * in local/demo mode so the app can run & pass builds before Clerk keys are wired.
 */
export default function middleware(req: NextRequest, event: any) {
  if (isClerkConfigured()) {
    return clerkHandler(req, event);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
