import type { Metadata } from "next";
import { SupplierPhone } from "@/components/SupplierPhone";

export const metadata: Metadata = { title: "Supplier phone · Supplier Chaser" };

export default function SupplierPage() {
  return <SupplierPhone />;
}
