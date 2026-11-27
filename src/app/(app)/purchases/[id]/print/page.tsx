import { PurchaseVoucher } from "@/features/purchases/components/purchase-voucher";

export default async function PurchasePrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pdf?: string | string[] }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const pdfValue = Array.isArray(query.pdf) ? query.pdf[0] : query.pdf;

  return <PurchaseVoucher id={id} autoDownload={pdfValue === "1"} />;
}
