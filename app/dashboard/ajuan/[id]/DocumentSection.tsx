"use client";

import { useState, useEffect, useRef } from "react";

interface DocumentItem {
  id: string;
  name: string;
  objectPath: string;
  contentType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
  downloadUrl: string | null;
}

interface DocumentSectionProps {
  ajuanId: string;
  canUpload: boolean;
  canDelete: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function fileIcon(contentType: string): string {
  if (contentType.startsWith("image/")) return "🖼";
  if (contentType === "application/pdf") return "📄";
  if (contentType.includes("word")) return "📝";
  if (contentType.includes("sheet") || contentType.includes("excel")) return "📊";
  return "📎";
}

export default function DocumentSection({ ajuanId, canUpload, canDelete }: DocumentSectionProps) {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function fetchDocuments() {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${ajuanId}`);
      if (!res.ok) throw new Error("Gagal memuat dokumen");
      const data = await res.json();
      setDocuments(data.documents ?? []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDocuments();
  }, [ajuanId]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setSuccess(null);
    setUploadProgress(10);

    try {
      // Step 1: get presigned URL
      const urlRes = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type || "application/octet-stream",
        }),
      });
      if (!urlRes.ok) throw new Error("Gagal mendapatkan URL upload");
      const { uploadURL, objectPath } = await urlRes.json();
      setUploadProgress(30);

      // Step 2: upload directly to GCS
      const putRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });
      if (!putRes.ok) throw new Error("Gagal mengupload file");
      setUploadProgress(80);

      // Step 3: save metadata
      const saveRes = await fetch(`/api/documents/${ajuanId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          objectPath,
          contentType: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      if (!saveRes.ok) throw new Error("Gagal menyimpan metadata dokumen");
      setUploadProgress(100);

      setSuccess(`"${file.name}" berhasil diupload.`);
      await fetchDocuments();
    } catch (e: any) {
      setError(e.message ?? "Upload gagal");
    } finally {
      setUploading(false);
      setUploadProgress(0);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleDelete(docId: string, docName: string) {
    if (!confirm(`Hapus dokumen "${docName}"?`)) return;
    setError(null);
    try {
      const res = await fetch("/api/documents/delete", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: docId }),
      });
      if (!res.ok) throw new Error("Gagal menghapus dokumen");
      setDocuments((prev) => prev.filter((d) => d.id !== docId));
    } catch (e: any) {
      setError(e.message);
    }
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
          Dokumen ({documents.length})
        </h3>
        {canUpload && (
          <label
            className={`text-sm px-4 py-2 rounded-lg font-medium cursor-pointer transition ${
              uploading
                ? "bg-gray-100 text-gray-400 cursor-not-allowed"
                : "bg-gray-900 text-white hover:bg-gray-700"
            }`}
          >
            {uploading ? "Mengupload..." : "+ Upload Dokumen"}
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              disabled={uploading}
              onChange={handleUpload}
              accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.zip"
            />
          </label>
        )}
      </div>

      {uploading && (
        <div className="w-full bg-gray-100 rounded-full h-1.5">
          <div
            className="bg-blue-600 h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </div>
      )}
      {success && (
        <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
          {success}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-gray-400 py-4 text-center">Memuat dokumen...</p>
      ) : documents.length === 0 ? (
        <p className="text-sm text-gray-400 py-4 text-center">
          Belum ada dokumen. {canUpload ? "Upload dokumen pertama untuk ajuan ini." : ""}
        </p>
      ) : (
        <ul className="divide-y divide-gray-50">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 py-3">
              <span className="text-xl flex-shrink-0">{fileIcon(doc.contentType)}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{doc.name}</p>
                <p className="text-xs text-gray-400">
                  {formatBytes(doc.size)} · diunggah oleh {doc.uploadedBy} ·{" "}
                  {new Date(doc.createdAt).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {doc.downloadUrl ? (
                  <a
                    href={doc.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-blue-600 hover:underline font-medium"
                  >
                    Unduh
                  </a>
                ) : (
                  <span className="text-xs text-gray-300">Tidak tersedia</span>
                )}
                {canDelete && (
                  <button
                    onClick={() => handleDelete(doc.id, doc.name)}
                    className="text-xs text-red-500 hover:text-red-700 font-medium ml-1"
                  >
                    Hapus
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
