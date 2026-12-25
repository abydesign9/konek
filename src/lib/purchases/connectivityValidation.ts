export const CONNECTIVITY_NETWORKS = ["MTN", "Airtel", "Glo", "9mobile"] as const;
export const ELECTRICITY_PROVIDERS = ["IKEDC", "EKEDC", "AEDC", "PHED", "IBEDC", "KEDCO", "JED", "KAEDCO", "BEDC", "EEDC"] as const;
export const CABLE_PROVIDERS = ["DSTV", "GOTV", "STARTIMES"] as const;

export function normalizeNetwork(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  return normalized ? normalized : null;
}

export function validateSubscriber(
  serviceType: string,
  network: string,
  subscriber: unknown
): string | null {
  if (typeof subscriber !== "string") return "a valid phone/meter/smartcard number is required";
  const value = subscriber.trim();

  if (serviceType === "airtime" || serviceType === "data") {
    if (!/^0\d{10}$/.test(value)) return "Enter a valid Nigerian mobile number";
  }
  if (serviceType === "electricity" && !/^\d{10,13}$/.test(value)) {
    return "Enter a valid meter number";
  }
  if (serviceType === "cable" && !/^[A-Za-z0-9-]{6,20}$/.test(value)) {
    return "Enter a valid smartcard or IUC number";
  }
  if (serviceType === "exam_pin" && value.length < 4) {
    return "Enter a valid candidate number or phone";
  }
  if (serviceType === "betting" && value.length < 3) {
    return "Enter a valid betting account ID";
  }
  if (serviceType === "electricity" &&
      !(ELECTRICITY_PROVIDERS as readonly string[]).includes(network.toUpperCase())) {
    return "Choose a valid electricity provider";
  }
  if (serviceType === "airtime" &&
      !CONNECTIVITY_NETWORKS.some(name=>name.toLowerCase()===network.toLowerCase())) {
    return "Choose a valid airtime network";
  }
  if (serviceType === "data" &&
      !CONNECTIVITY_NETWORKS.some(name=>name.toLowerCase()===network.toLowerCase())) {
    return "Choose a valid data network";
  }
  if (serviceType === "cable" &&
      !(CABLE_PROVIDERS as readonly string[]).includes(network.toUpperCase())) {
    return "Choose a valid cable provider";
  }
  return null;
}

export function sanitizeRecipientExtra(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const source = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of ["meterType", "meterNo", "customerName", "smartcardNo", "candidateNo"]) {
    const item=source[key];
    if (typeof item!=="string" || !item.trim() || item.length>120) continue;
    if (key==="meterType" && !["prepaid","postpaid"].includes(item)) continue;
    output[key] = item.trim();
  }
  return Object.keys(output).length ? output : undefined;
}
