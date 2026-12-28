import {query} from "@/lib/db";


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

export async function setBusinessCardFrozen(cardId: string, businessId: string, actorUserId: string, frozen: boolean): Promise<boolean> {
  // A closed card must never be reactivated by a stale request.
  const result = await query(
    `WITH changed AS (
      UPDATE business_cards SET status=$3
      WHERE id=$1 AND business_account_id=$2 AND provider<>'konek_card_lab'
        AND status=$4 RETURNING id
    )
    INSERT INTO audit_log(actor,action,entity,entity_id,detail)
    SELECT $5,$6,'business_card',id::text,$7 FROM changed RETURNING entity_id`,
    [cardId,businessId,frozen?"frozen":"active",frozen?"active":"frozen",actorUserId,
      frozen?"business_card_frozen":"business_card_unfrozen",JSON.stringify({businessId})]
  );
  return result.rows.length === 1;
}
