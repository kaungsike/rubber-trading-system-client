import { SellerDetail } from "@/features/sellers/components/seller-detail";

export default async function SellerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <SellerDetail id={id} />;
}
