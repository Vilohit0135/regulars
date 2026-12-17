import type { Metadata } from "next";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import ProfileApp from "@/components/profile/ProfileApp";

export const metadata: Metadata = {
  title: "My regulars",
  description: "The people you keep rehiring, found in your receipts and kept up to date. Your vouches, your year card and what left your vault.",
};

export default function ProfilePage() {
  return (
    <>
      <SiteHeader current="/profile" />
      <main className="mx-auto w-full max-w-6xl px-5 pt-6 pb-20">
        <ProfileApp />
      </main>
      <SiteFooter />
    </>
  );
}
