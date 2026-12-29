"use client";
import {use as useRequestValue} from "react";
import {accountFetch} from "@/components/AccountLink";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";

type DocumentType =
  | "national_id"
  | "passport"
  | "driver_license";

interface UploadResponse {
  ok?: boolean;
  documentId?: string;
  status?: string;
  error?: string;
}

const MAX_FILE_BYTES = 8 * 1024 * 1024;

export default function GovernmentUploadPage({searchParams: searchParamsPromise}:{searchParams: Promise<{type?:string}>}) {
  const searchParams = useRequestValue(searchParamsPromise);
  const router=useRouter();
  const docType:DocumentType=searchParams.type==="passport"||searchParams.type==="driver_license"?searchParams.type:"national_id";
  const [frontFile, setFrontFile] =
    useState<File | null>(null);

  const [backFile, setBackFile] =
    useState<File | null>(null);

  const [uploading, setUploading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  function validateFile(
    file: File | null
  ): string | null {
    if (!file) return null;

    if (file.size > MAX_FILE_BYTES) {
      return `${file.name} is larger than 8 MB.`;
    }

    const supported = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (
      file.type &&
      !supported.includes(file.type)
    ) {
      return `${file.name} must be a PDF, JPEG or PNG file.`;
    }

    return null;
  }

  async function handleContinue() {
    setError(null);

    if (!docType) {
      setError("Please select a document type.");
      return;
    }

    if (!frontFile) {
      setError(
        "Please upload the front side of your document."
      );
      return;
    }

    const frontError =
      validateFile(frontFile);

    const backError =
      validateFile(backFile);

    if (frontError || backError) {
      setError(frontError ?? backError);
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();

      formData.append(
        "documentType",
        docType
      );

      formData.append(
        "front",
        frontFile
      );

      if (backFile) {
        formData.append(
          "back",
          backFile
        );
      }

      const response = await accountFetch(
        "/api/kyc/documents",
        {
          method: "POST",
          body: formData,
        }
      );

      const data: UploadResponse =
        await response
          .json()
          .catch(() => ({}));

      if (!response.ok || !data.ok || !data.documentId) {
        setError(
          data.error ??
            "Could not upload your document."
        );
        return;
      }

      router.push((location.pathname.startsWith("/business-account/")?"/business-account":"")+(data.status==="pending"?"/kyc/status":"/kyc/identity-checks"));
    } catch {
      setError(
        "Could not connect to the document service. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <main>
      <PageHeader title="Upload identification" backHref="/kyc/document"/>
      <div className="v7-stack"><section className="rv-panel">
        <p className="text-xs">Step 5 of 7</p><progress max={7} value={5} className="mb-4 h-2 w-full accent-indigo"/>
        <h2>{{national_id:"National ID",passport:"Passport",driver_license:"Driver’s licence"}[docType]}</h2>
        <p className="mb-4 text-sm">Use a clear, uncropped test image with all four corners visible. Do not upload real identification.</p>
        <div className="flex flex-col gap-4 mb-6">
          <div>
            <label className="mb-1 block text-sm font-semibold text-indigo">
              Front document
            </label>

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(event) =>
                setFrontFile(
                  event.target.files?.[0] ??
                    null
                )
              }
              className="w-full border border-indigo/20 rounded-xl px-4 py-3"
            />

            {frontFile && (
              <p className="mt-1 text-xs text-indigo/60">
                {frontFile.name}
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-indigo">
              Back document, when applicable
            </label>

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={(event) =>
                setBackFile(
                  event.target.files?.[0] ??
                    null
                )
              }
              className="w-full border border-indigo/20 rounded-xl px-4 py-3"
            />

            {backFile && (
              <p className="mt-1 text-xs text-indigo/60">
                {backFile.name}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-indigo/50 mb-6">
          Files are encrypted before being stored.
          Maximum size is 8 MB per file.
        </p>

        {error && (
          <p className="mb-4 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={handleContinue}
          disabled={
            uploading ||
            !docType ||
            !frontFile
          }
          className="w-full rounded-xl bg-indigo text-white py-3 font-semibold disabled:opacity-50"
        >
          {uploading
            ? "Encrypting and uploading..."
            : "Upload identification"}
        </button>
      </section></div>
    </main>
  );
}
