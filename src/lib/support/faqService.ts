import { query, withTransaction } from "@/lib/db";
import { logAudit } from "@/lib/audit";

export interface FaqRow {
  id: string;
  category: string;
  question: string;
  answer: string;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export async function listPublishedFaqs(): Promise<FaqRow[]> {
  const { rows } = await query<FaqRow>(
    `SELECT id, category, question, answer, published, created_at, updated_at
     FROM faq_articles WHERE published = true ORDER BY category, created_at`
  );
  return rows;
}

export async function listAllFaqs(): Promise<FaqRow[]> {
  const { rows } = await query<FaqRow>(
    `SELECT id, category, question, answer, published, created_at, updated_at
     FROM faq_articles ORDER BY category, created_at`
  );
  return rows;
}

export async function createFaq(
  category: string,
  question: string,
  answer: string,
  actorId: string
): Promise<{ id: string }> {
  return withTransaction(async db=>{
    const {rows:[article]}=await db.query<{id:string}>(
      "INSERT INTO faq_articles(category,question,answer,published) VALUES ($1,$2,$3,false) RETURNING id",
      [category,question,answer]
    );
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES ($1,'faq_created','faq_article',$2)",[actorId,article.id]);
    return article;
  });
}

export class NotFoundError extends Error {
  constructor() {
    super("FAQ not found");
    this.name = "NotFoundError";
  }
}

export class FaqReviewError extends Error {}

export async function updateFaq(
  id: string,
  updates: { category?: string; question?: string; answer?: string; published?: boolean },
  actorId: string
): Promise<void> {
  const sets: string[] = [];
  const vals: unknown[] = [id];
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    vals.push(value);
    sets.push(`${key} = $${vals.length}`);
  }
  if (sets.length === 0) return;
  sets.push(`updated_at = now()`);

  await withTransaction(async db=>{
    const {rows:[article]}=await db.query("SELECT published FROM faq_articles WHERE id=$1 FOR UPDATE",[id]);
    if(!article)throw new NotFoundError();
    const contentEdit=["category","question","answer"].some(key=>Object.hasOwn(updates,key));
    if(contentEdit&&(article.published||updates.published===true))
      throw new FaqReviewError("Unpublish the article before editing it. Publish in a separate review.");
    if(updates.published===true&&!article.published){
      const {rows:[editor]}=await db.query(`SELECT actor FROM audit_log WHERE entity='faq_article' AND entity_id=$1
        AND (action IN ('faq_created','faq_content_edited') OR
          action='faq_updated' AND detail::jsonb ?| ARRAY['question','category','answer'])
        ORDER BY created_at DESC,id DESC LIMIT 1`,[id]);
      if(editor?.actor===actorId)throw new FaqReviewError("Another authorised staff member must review and publish this draft.");
    }
    await db.query("UPDATE faq_articles SET "+sets.join(", ")+" WHERE id = $1",vals);
    await db.query("INSERT INTO audit_log(actor,action,entity,entity_id) VALUES ($1,$2,'faq_article',$3)",
      [actorId,contentEdit?"faq_content_edited":updates.published?"faq_published":"faq_unpublished",id]);
  });
}

export async function deleteFaq(id: string, actorId: string): Promise<void> {
  const { rowCount } = await query(`DELETE FROM faq_articles WHERE id = $1`, [id]);
  if (!rowCount) throw new NotFoundError();
  await logAudit(actorId, "faq_deleted", "faq_article", id);
}
