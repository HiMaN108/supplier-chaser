import type { Metadata } from "next";
import { SupplierPhone } from "@/components/SupplierPhone";

export const metadata: Metadata = { title: "Supplier phone" };

export default function SupplierPage() {
  return (
    <div className="min-h-dvh bg-night">
      <SupplierPhone />
    </div>
  );
}
