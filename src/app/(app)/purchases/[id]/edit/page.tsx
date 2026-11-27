import { PurchaseEdit } from "@/features/purchases/components/purchase-edit";

export default async function EditPurchasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <PurchaseEdit id={id} />;
}
