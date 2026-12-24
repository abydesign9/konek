export const legalVersion = "2026-07";
export const interests = {
  connectivity: "Travel data and bills",
  payments: "Payments and transfers",
  education: "Education and tuition",
};
export type Intake = {
  residence: string;
  intendedUse: string;
  adult: boolean;
  agreed: boolean;
  marketing: boolean;
  termsVersion: string;
  privacyVersion: string;
};

export function eligible(input: Partial<Intake> | null | undefined): input is Intake {
  return input?.residence === "NG" && typeof input.intendedUse === "string" &&
    Object.hasOwn(interests, input.intendedUse) && input.adult === true &&
    input.agreed === true && typeof input.marketing === "boolean" &&
    input.termsVersion === legalVersion && input.privacyVersion === legalVersion;
}
