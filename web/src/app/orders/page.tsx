"use client";

import { Package } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/components/session";
import { OrderList, type OrderLite } from "@/components/OrderList";
import { Empty, Spinner } from "@/components/ui";
import { useApi } from "@/lib/client";

export default function Orders() {
  const { me, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && !me) router.replace("/login?next=/orders");
    if (me?.role === "seller") router.replace("/seller");
    if (me?.role === "admin") router.replace("/admin");
  }, [ready, me, router]);
  const { data, loading } = useApi<{ orders: OrderLite[] }>(me?.role === "buyer" ? "/api/orders?as=buyer" : null);
  const active =
    data?.orders.filter((o) => ["in_progress", "delivered", "disputed", "awaiting_payment"].includes(o.status)) || [];
  const past = data?.orders.filter((o) => !active.includes(o)) || [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-black">Your orders</h1>
      {loading || !data ? (
        <Spinner />
      ) : !data.orders.length ? (
        <Empty icon={<Package />} title="No orders yet">
          <Link href="/search" className="font-semibold text-brand-700">
            Find a service
          </Link>
        </Empty>
      ) : (
        <>
          {active.length ? (
            <>
              <h2 className="mb-3 mt-8 font-bold">Active</h2>
              <OrderList orders={active} as="buyer" />
            </>
          ) : null}
          {past.length ? (
            <>
              <h2 className="mb-3 mt-8 font-bold">Past</h2>
              <OrderList orders={past} as="buyer" />
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
