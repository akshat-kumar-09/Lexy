import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="font-serif text-lg text-ink-soft">Sign-in isn&apos;t set up on this copy of Lexy yet.</p>
        <p className="mt-2 text-sm text-muted">Your words are kept in this browser in the meantime.</p>
      </div>
    );
  }
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-12">
      <SignIn
        routing="path"
        path="/sign-in"
        signUpUrl="/sign-up"
        appearance={{
          variables: { colorPrimary: "#1c1a17", fontFamily: "var(--font-dm-sans)" },
          elements: {
            card: "shadow-none border border-line",
            formButtonPrimary: "bg-ink hover:opacity-90",
          },
        }}
      />
    </div>
  );
}
