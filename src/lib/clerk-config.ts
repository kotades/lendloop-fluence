export function isClerkConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim() ?? "";
  const sec = process.env.CLERK_SECRET_KEY?.trim() ?? "";
  return (
    pub.startsWith("pk_") &&
    !pub.includes("replace_me") &&
    sec.startsWith("sk_") &&
    !sec.includes("replace_me")
  );
}
