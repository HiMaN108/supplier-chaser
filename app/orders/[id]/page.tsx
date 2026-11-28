import { Suspense } from "react";
import { OrderDetail } from "@/components/OrderDetail";

export default function OrderPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-slate-400">Loading…</p>}>
      <OrderDetail />
    </Suspense>
  );
}
