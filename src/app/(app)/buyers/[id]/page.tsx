import { BuyerDetail } from "@/features/buyers/components/buyer-detail";

export default async function BuyerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <BuyerDetail id={id} />;
}
