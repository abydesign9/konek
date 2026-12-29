import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin/session";
import {
  assertPermission,
  ForbiddenError,
} from "@/lib/admin/permissions";
import { withTransaction } from "@/lib/db";


class ApplicationNotFoundError extends Error {}

class ApplicationAlreadyReviewedError extends Error {}

export async function POST(
  request: Request,
  { params: pending }: { params: Promise<{
      id: string;
    }> }
) {
  const params = await pending;
  const admin = (await getAdminSession());

  if (!admin) {
    return NextResponse.json(
      { error: "unauthorized" },
      { status: 401 }
    );
  }

  try {
    await assertPermission(
      admin.role,
      "kyc.review"
    );

    const body =
      await request
        .json()
        .catch(() => null);

    const replace=body?.decision==="replace";
    const reason =
      typeof body?.reason === "string"
        ? body.reason.trim()
        : "";

    if (reason.length < 5) {
      return NextResponse.json(
        {
          error:
            "Provide a clear rejection reason",
        },
        { status: 400 }
      );
    }

    if (reason.length > 500) {
      return NextResponse.json(
        {
          error:
            "Rejection reason must be 500 characters or fewer",
        },
        { status: 400 }
      );
    }

    const result =
      await withTransaction(
        async (client) => {
          // Same lock order as renewal. An older submission cannot decide a new cycle.
          const owner = await client.query(`SELECT u.id,u.identity_generation,identity_state(u) AS state
            FROM users u JOIN kyc_documents d ON d.user_id=u.id WHERE d.id=$1 AND u.status='active'
            FOR UPDATE OF u`,[params.id]);
          const { rows } =
            await client.query<{
              id: string;
              user_id: string;
              status: string;
              document_type: string;
              identity_generation: number;
            }>(
              `SELECT
                 id,
                 user_id,
                 status,
                 document_type, identity_generation
               FROM kyc_documents
               WHERE id = $1
               FOR UPDATE`,
              [params.id]
            );

          const application = rows[0];

          if (!application) {
            throw new ApplicationNotFoundError();
          }

          if (
            application.status !== "pending" || owner.rows[0]?.state !== "pending" ||
            owner.rows[0]?.identity_generation !== application.identity_generation
          ) {
            throw new ApplicationAlreadyReviewedError();
          }

          await client.query(
            `UPDATE kyc_documents
             SET status = 'rejected',
                 rejection_reason = $2,
                 reviewed_at = now(),
                 reviewed_by = $3,
                 updated_at = now()
             WHERE id = $1`,
            [
              application.id,
              reason,
              admin.email,
            ]
          );

          if(replace){
            await client.query(`INSERT INTO notifications(user_id,channel,kind,title,body,sent_at)
              VALUES($1,'in_app','kyc_replacement','Replace your identity document',$2,now())`,
              [application.user_id,application.document_type.replaceAll("_"," ")+" · "+reason]);
          }else await client.query(
            `UPDATE users SET kyc_status='rejected',kyc_tier=0,bvn_verified=false,
              nin_verified=false,liveness_verified=false,updated_at=now() WHERE id=$1`,
            [application.user_id]
          );

          await client.query(
            `INSERT INTO audit_log (
               actor,
               action,
               entity,
               entity_id,
               detail
             )
             VALUES (
               $1,
               $4,
               'kyc_document',
               $2,
               $3
             )`,
            [
              admin.email,
              application.id,
              JSON.stringify({
                userId:
                  application.user_id,
                documentType:
                  application.document_type,
                reason,
              }),
              replace?"kyc_replacement_requested":"admin_kyc_rejected",
            ]
          );

          return {
            userId:
              application.user_id,
          };
        }
      );

    return NextResponse.json({
      ok: true,
      status: replace?"replacement_requested":"rejected",
      userId: result.userId,
    });
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return NextResponse.json(
        { error: error.message },
        { status: 403 }
      );
    }

    if (
      error instanceof
      ApplicationNotFoundError
    ) {
      return NextResponse.json(
        { error: "Application not found" },
        { status: 404 }
      );
    }

    if (
      error instanceof
      ApplicationAlreadyReviewedError
    ) {
      return NextResponse.json(
        {
          error:
            "This application has already been reviewed",
        },
        { status: 409 }
      );
    }

    console.error(
      "ADMIN KYC REJECTION ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Could not reject the KYC application",
      },
      { status: 500 }
    );
  }
}
