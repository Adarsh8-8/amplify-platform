import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { isDemoModeAllowed, isGoogleAuthConfigured } from "@/lib/supabase/config";
import { BrandMark } from "@/components/shared/brand-mark";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  const { next } = await searchParams;
  if (user) {
    redirect(
      user.activeRole === "admin"
        ? "/admin"
        : user.activeRole === "advertiser"
          ? "/advertiser"
          : "/creator"
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8F9F6] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark href="/" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Sign in</CardTitle>
            <CardDescription>
              Access your creator, artist, label, or operations workspace.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignInForm
              googleEnabled={isGoogleAuthConfigured()}
              demoMode={isDemoModeAllowed()}
              nextUrl={next}
            />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[#6B7069]">
          New to the marketplace?{" "}
          <Link href="/auth/sign-up" className="font-semibold text-[#244D37] hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
