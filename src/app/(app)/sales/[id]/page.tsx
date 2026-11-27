import { SaleDetail } from "@/features/sales/components/sale-detail";

export default async function SaleDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <SaleDetail id={id} />;
}
