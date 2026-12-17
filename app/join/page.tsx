import type { Metadata } from "next";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import JoinFlow from "@/components/join/JoinFlow";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Join your school circle, connect your email and vouch for the people you keep rehiring.",
};

export default function JoinPage() {
  return (
    <>
      <SiteHeader current="/join" />
      <main className="mx-auto w-full max-w-6xl px-5 pt-6 pb-20">
        <JoinFlow />
      </main>
      <SiteFooter />
    </>
  );
}
