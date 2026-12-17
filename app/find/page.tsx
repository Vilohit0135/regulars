import type { Metadata } from "next";
import FinderApp from "@/components/finder/FinderApp";

export const metadata: Metadata = {
  title: "Find help",
  description: "Ask in plain English. See who the families near you keep rehiring, on a live map, and why the best one fits you.",
};

export default function FindPage() {
  return <FinderApp />;
}
