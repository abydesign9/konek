// Issuer-hosted reveal is unavailable. Konek never returns PAN, security code or issuer PIN.
import {unavailable} from "@/lib/security/programmes";
export async function POST(){return unavailable();}
