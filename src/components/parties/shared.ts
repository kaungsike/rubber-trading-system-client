import type { Buyer, Seller } from "@/lib/api-contracts";

export type PartyKind = "sellers" | "buyers";
export type Party = Seller | Buyer;

export function partyCompanyName(party: Party | null | undefined): string {
  if (!party || !("company_name" in party)) {
    return "";
  }

  return party.company_name ?? "";
}
