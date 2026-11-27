import { PurchaseDetail } from "@/features/purchases/components/purchase-detail";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseDetail id={id} />;
}
