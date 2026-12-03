import { PurchaseVoucher } from "@/features/purchases/components/purchase-voucher";

export default async function PurchasePrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseVoucher id={id} />;
}