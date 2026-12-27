import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { BrandMark } from "@/components/shared/brand-mark";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/auth/sign-in");
  }
  if (user.activeRole === "admin") {
    redirect("/admin");
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#F8F9F6] px-4 py-12">
      <div className="mx-auto w-full max-w-xl space-y-6">
        <div className="flex justify-center">
          <BrandMark href="/" />
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">
              {user.activeRole === "advertiser"
                ? "Set up your advertiser organization"
                : "Set up your creator profile"}
            </CardTitle>
            <CardDescription>
              {user.activeRole === "advertiser"
                ? "Provide business or artist details to unlock campaign creation and reporting."
                : "Select your content categories and connect a social channel to submit videos."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <OnboardingForm user={user} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
