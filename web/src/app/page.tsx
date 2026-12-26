import { HomeClient } from "@/components/HomeClient";
import type { ListingLite } from "@/components/GigCard";
import { searchListings } from "@/lib/market";

// Refresh the popular list every few minutes; visitors get it in the first paint, signed in or not.
export const revalidate = 300;

export default async function Home() {
  const initial = (await searchListings({ sort: "popular" }).catch(() => null)) as ListingLite[] | null;
  return <HomeClient initial={initial?.length ? initial.slice(0, 8) : null} />;
}
