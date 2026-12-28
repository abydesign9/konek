export type Access={role:string;grants:string[];registration:boolean};
const queues=["programs.review","kyc.review","business.approve","agents.manage"];
const rights:Record<string,string[]>={
 "users":["admin_users.manage", "roles.manage"],
 "agent-program":["agents.manage"],
 "agents":["agents.manage"],
 "card-products":["rates.edit"],
 "card-issue-exceptions":["business.approve"],
 "financial-config":["rates.edit"],
 "customers":["customers.manage"],
 "funding":["funding.approve"],
 "kyc":["kyc.review"],
 "kyc-config":["kyc.config"],
 "marketplace":["rates.edit"],
 "notifications":["marketing.manage"],
 "onboarding":["marketing.manage"],
 "pages":["marketing.manage"],
 "promotions":["promotions.manage"],
 "rates":["rates.edit"],
 "referrals":["referrals.manage"],

 "dashboard/agents":["agents.manage"],"dashboard/business":["business.approve"],"dashboard/ops":["vendors.manage"],
 "dashboard/support":["support.reply"],support:["support.reply"],providers:["vendors.manage"],approvals:queues,
 operations:["support.reply","reconciliation.view","fraud.review","vendors.manage","release.pause"],
 registration:["cac.manage","cac.verify","cac.process","cac.finance","cac.audit","cac.support"],
 releases:["release.pause"],audit:["roles.manage"],"program-applications":["programs.review"]
};
export function visibleAdminPage(url:string,{grants,role,registration}:Access){
 const path=url.split(/[?#]/)[0].replace(/^\/admin\/?/,"");
 if(path==="registration"&&!registration||path==="audit"&&role!=="super_admin")return false;
 const required=rights[path]??(path==="dashboard"||path.startsWith("dashboard/")?["reconciliation.view"]:null);
 return !!role&&(!required||required.some(k=>grants.includes(k)));
}
