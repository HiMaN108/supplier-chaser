import Link from "next/link";
import { StatusBadge } from "./StatusBadge";
import type { OrderWithSupplier } from "@/lib/orders";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function OrderList({ orders, highlight }: { orders: OrderWithSupplier[]; highlight: Set<number> }) {
  return (
    <ul className="space-y-2">
      {orders.map((o) => (
        <li key={o.id}>
          <Link
            href={`/orders/${o.id}`}
            className={`block rounded-xl bg-white p-3 shadow-sm ring-1 transition active:scale-[0.99] ${
              highlight.has(o.id) ? "ring-2 ring-orange-400" : "ring-slate-200"
            }`}
          >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold">
                {o.poNumber} · <span className="font-normal text-slate-600">{o.supplier.name}</span>
              </p>
              <p className="truncate text-sm text-slate-600">
                {o.item} · {o.quantity.toLocaleString("en-IN")} {o.unit}
              </p>
            </div>
            <StatusBadge status={o.status} />
          </div>
          <div className="mt-2 flex gap-4 text-xs text-slate-500">
            <span>Due {formatDate(o.dueDate)}</span>
            {o.promisedDate && <span>Promised {formatDate(o.promisedDate)}</span>}
            <span>{o.supplier.city}</span>
          </div>
          {o.lastQuote && <p className="mt-1 text-xs italic text-slate-500">“{o.lastQuote}”</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
