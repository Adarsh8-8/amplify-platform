import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { isGoogleAuthConfigured } from "@/lib/supabase/config";
import { BrandMark } from "@/components/shared/brand-mark";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect(user.onboardingCompleted ? `/${user.activeRole}` : "/onboarding");
  }

  const { role } = await searchParams;
  const defaultRole = role === "advertiser" ? "advertiser" : "creator";

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8F9F6] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <BrandMark href="/" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Create your account</CardTitle>
            <CardDescription>
              Select Creator or Artist/Advertiser to begin. Admin permissions are provisioned internally only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignUpForm defaultRole={defaultRole} googleEnabled={isGoogleAuthConfigured()} />
          </CardContent>
        </Card>

        <p className="text-center text-xs text-[#6B7069]">
          Already registered?{" "}
          <Link href="/auth/sign-in" className="font-semibold text-[#244D37] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
