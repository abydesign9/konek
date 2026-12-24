CREATE TABLE business_applications (
  business_id uuid PRIMARY KEY REFERENCES business_accounts(id),
  applicant_id uuid NOT NULL REFERENCES users(id),
  details_envelope jsonb NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  consent_version text NOT NULL,
  -- Only a trusted verification process can supply this evidence.
  authority_verified_at timestamptz,
  authority_expires_at timestamptz,
  authority_evidence_id text UNIQUE,
  CHECK ((authority_verified_at IS NULL AND authority_expires_at IS NULL AND authority_evidence_id IS NULL)
    OR (authority_verified_at IS NOT NULL AND authority_expires_at IS NOT NULL AND authority_expires_at>authority_verified_at
        AND authority_evidence_id IS NOT NULL AND length(trim(authority_evidence_id))>0))
);
CREATE TABLE business_product_reviews (
  business_id uuid NOT NULL REFERENCES business_applications(business_id),
  product text NOT NULL CHECK (product IN ('distributions','collections','cards','travel')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','declined','expired')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id,product)
);
