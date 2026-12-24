import { query, withTransaction } from "@/lib/db";

export async function getOrCreateAccount(
  ownerType: "user" | "platform" | "vendor" | "business",
  ownerId: string | null,
  currency: string,
  kind: string,
  client?: Pick<import("pg").Pool, "query">
): Promise<string> {
  const run: typeof query = client ? (text, params) => client.query(text, params) : query;
  const existing = await run<{ id: string }>(
    `SELECT id FROM ledger_accounts WHERE owner_type = $1 AND owner_id IS NOT DISTINCT FROM $2 AND currency = $3 AND kind = $4`,
    [ownerType, ownerId, currency, kind]
  );
  if (existing.rows[0]) return existing.rows[0].id;

  // Platform accounts have nullable owners, so the original unique index
  // cannot serialize their first use. Recheck while holding a transaction lock.
  if (!client) return withTransaction(tx=>getOrCreateAccount(ownerType,ownerId,currency,kind,tx));
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))",[JSON.stringify([ownerType,ownerId,currency,kind])]);
  const again = await client.query("SELECT id FROM ledger_accounts WHERE owner_type=$1 AND owner_id IS NOT DISTINCT FROM $2 AND currency=$3 AND kind=$4",
    [ownerType,ownerId,currency,kind]);
  if (again.rows[0]) return again.rows[0].id;
  const created = await run<{ id: string }>(
    `INSERT INTO ledger_accounts (owner_type, owner_id, currency, kind) VALUES ($1, $2, $3, $4) RETURNING id`,
    [ownerType, ownerId, currency, kind]
  );
  return created.rows[0].id;
}

export async function getUserWalletAccount(userId: string, currency: string): Promise<string> {
  return getOrCreateAccount("user", userId, currency, "wallet");
}

export async function getPlatformAccount(currency: string, kind: string): Promise<string> {
  return getOrCreateAccount("platform", null, currency, kind);
}

// A business account's own wallet — a ledger completely separate from the
// owner's personal wallet (owner_type = 'business').
export async function getBusinessWalletAccount(businessId: string, currency: string): Promise<string> {
  return getOrCreateAccount("business", businessId, currency, "wallet");
}
