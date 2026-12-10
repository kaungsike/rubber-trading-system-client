import { PaySellerScreen } from "@/features/seller-payments/components/pay-seller-screen";

export default async function PaySellerPage({
  params,
}: {
  params: Promise<{ sellerId: string }>;
}) {
  const { sellerId } = await params;

  return <PaySellerScreen sellerId={sellerId} />;
}
