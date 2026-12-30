-- Append-only book adjustments and separate, non-redeemable test movements.
CREATE TABLE business_books.adjustments (
 company uuid NOT NULL REFERENCES business_accounts(id), id uuid NOT NULL,
 actor uuid NOT NULL REFERENCES users(id), currency text NOT NULL CHECK(currency IN ('NGN','USD','GBP','EUR')),
 debit text NOT NULL, credit text NOT NULL, CHECK(debit<>credit),
 amount bigint NOT NULL CHECK(amount BETWEEN 1 AND 100000000000),
 memo text NOT NULL CHECK(length(memo) BETWEEN 1 AND 200),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id)
);
CREATE TABLE business_books.mock_policy (
 version bigserial PRIMARY KEY, actor uuid NOT NULL REFERENCES admin_users(id),
 commission bigint NOT NULL CHECK(commission BETWEEN 0 AND 100000000),
 minimum bigint NOT NULL CHECK(minimum BETWEEN 1 AND 100000000),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE business_books.mock_transfers (
 company uuid NOT NULL REFERENCES business_accounts(id), id uuid NOT NULL,
 actor uuid NOT NULL REFERENCES users(id), kind text NOT NULL CHECK(kind IN ('fund','withdraw','commission')),
 amount bigint NOT NULL CHECK(amount BETWEEN 1 AND 100000000),
 destination text NOT NULL, version bigint REFERENCES business_books.mock_policy(version),
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(company,id),
 CHECK((kind='commission')=(version IS NOT NULL))
);
CREATE TABLE business_books.mock_awards (
 conversion uuid PRIMARY KEY REFERENCES referral_conversions(id),
 company uuid NOT NULL, payment uuid NOT NULL,
 FOREIGN KEY(company,payment) REFERENCES business_books.mock_transfers(company,id)
);
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['adjustments','mock_policy','mock_transfers','mock_awards'] LOOP
 EXECUTE format('ALTER TABLE business_books.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('REVOKE ALL ON business_books.%I FROM PUBLIC',t);
 EXECUTE format('CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON business_books.%I FOR EACH ROW EXECUTE FUNCTION public.commerce_locked()',t);
 END LOOP;
END $$;

-- Older tickets have no proven origin and retain existing owner access.
ALTER TABLE support_messages ADD COLUMN IF NOT EXISTS business_portal boolean;
ALTER TABLE support_messages ALTER COLUMN business_portal SET DEFAULT false;

-- Review legacy users with both personal history and company access before release.
-- Fix the portal once so a membership change cannot turn a business login into a personal one.
INSERT INTO raviion_personal.portal_accounts(user_id,product)
SELECT u.id, CASE WHEN b.user_id IS NULL THEN 'personal' ELSE 'business' END
FROM public.users u
LEFT JOIN (
 SELECT owner_user_id AS user_id FROM business_accounts
 UNION SELECT user_id FROM business_team_members WHERE status='active'
 UNION SELECT owner_id FROM raviion_personal.cac_drafts
) b ON b.user_id=u.id
ON CONFLICT (user_id) DO NOTHING;
UPDATE support_messages s SET business_portal=(p.product='business')
FROM raviion_personal.portal_accounts p WHERE p.user_id=s.user_id AND s.business_portal IS NULL;
