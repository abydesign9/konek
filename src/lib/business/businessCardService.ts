import {query} from "@/lib/db";
import {logAudit} from "@/lib/audit";

export interface BusinessCard {
  id: string;
  label: string | null;
  brand: string;
  last4: string;
  currency: string;
  status: string;
  created_at: string;
}

export async function listBusinessCards(businessId: string): Promise<BusinessCard[]> {
  const { rows } = await query<BusinessCard>(
    `SELECT id, label, brand, last4, currency, status, created_at
     FROM business_cards WHERE business_account_id = $1 AND provider<>'konek_card_lab' ORDER BY created_at DESC`,
    [businessId]
  );
  return rows;
}

async function loadOwnedCard(cardId: string, businessId: string) {
  const { rows } = await query<{ id: string; provider_card_id: string; status: string }>(
    `SELECT id, provider_card_id, status FROM business_cards WHERE id = $1 AND business_account_id = $2 AND provider<>'konek_card_lab'`,
    [cardId, businessId]
  );
  return rows[0] ?? null;
}

export async function setBusinessCardFrozen(cardId: string, businessId: string, actorUserId: string, frozen: boolean): Promise<void> {
  const card = await loadOwnedCard(cardId, businessId);
  if (!card) throw new Error("Card not found");
  await query(`UPDATE business_cards SET status = $2 WHERE id = $1`, [cardId, frozen ? "frozen" : "active"]);
  await logAudit(actorUserId, frozen ? "business_card_frozen" : "business_card_unfrozen", "business_card", cardId, { businessId });
}
