"use client";

import { useState } from "react";
import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export default function PdfReader({ onTextLoaded }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleFile(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setMessage("");

    if (!["application/pdf", "text/plain"].includes(file.type)) {
      setMessage("Format file harus PDF atau TXT.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setMessage("Ukuran file maksimal 10 MB.");
      event.target.value = "";
      return;
    }

    setLoading(true);

    try {
      let extractedText = "";

      if (file.type === "text/plain") {
        extractedText = await file.text();
      } else {
        const buffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({
          data: new Uint8Array(buffer),
        }).promise;

        const pages = [];

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();

          const pageText = content.items
            .map((item) => item.str)
            .join(" ");

          pages.push(pageText);
        }

        extractedText = pages.join("\n\n");
      }

      if (!extractedText.trim()) {
        throw new Error(
          "Teks tidak ditemukan. Pastikan PDF bukan hasil scan gambar."
        );
      }

      if (extractedText.length > 20000) {
        throw new Error(
          "Isi dokumen melebihi batas 20.000 karakter."
        );
      }

      onTextLoaded(extractedText);
      setMessage("Dokumen berhasil dibaca!");
    } catch (err) {
      setMessage(err.message || "Gagal membaca dokumen.");
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  return (
    <div className="mb-5 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/50 p-5">
      <p className="font-semibold text-slate-800">
        Upload Dokumen
      </p>

      <p className="mt-1 text-xs text-slate-500">
        Pilih dokumen PDF atau TXT, maksimal 10 MB.
      </p>

      <input
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        onChange={handleFile}
        disabled={loading}
        className="mt-4 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-indigo-700"
      />

      {loading && (
        <p className="mt-3 text-sm text-indigo-600">
          Sedang membaca dokumen...
        </p>
      )}

      {message && (
        <p className="mt-3 text-sm text-indigo-700">
          {message}
        </p>
      )}
    </div>
  );
}
