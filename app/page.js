"use client";

import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";
import PdfReader from "./PdfReader";

export default function Home() {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("Indonesia");
  const [length, setLength] = useState("Sedang");
  const [style, setStyle] = useState("Sederhana");
  const [format, setFormat] = useState("Ringkasan Biasa");
  const [summary, setSummary] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("smart-summary-history");
      if (saved) setHistory(JSON.parse(saved));
    } catch {
      localStorage.removeItem("smart-summary-history");
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) {
      localStorage.setItem(
        "smart-summary-history",
        JSON.stringify(history)
      );
    }
  }, [history, ready]);

  const wordCount = text.trim()
    ? text.trim().split(/\s+/).length
    : 0;

  const wordsProcessed = history.reduce(
    (total, item) => total + (item.wordCount || 0),
    0
  );

  const activity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));

    const count = history.filter((item) => {
      const itemDate = new Date(Number(item.id));
      return (
        !isNaN(itemDate.getTime()) &&
        itemDate.toDateString() === date.toDateString()
      );
    }).length;

    return {
      label: date.toLocaleDateString("id-ID", {
        weekday: "short",
      }),
      count,
    };
  });

  const maxActivity = Math.max(
    ...activity.map((item) => item.count),
    1
  );

  async function handleSummarize() {
    if (!text.trim()) {
      setError("Masukkan teks terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError("");
    setSummary("");

    try {
      const response = await fetch("/api/summarize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text,
          language,
          length,
          style,
          format,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Gagal membuat ringkasan.");
      }

      setSummary(data.summary);

      const newEntry = {
        id: Date.now(),
        originalText: text,
        summary: data.summary,
        wordCount,
        language,
        length,
        style,
        format,
        date: new Date().toLocaleString("id-ID"),
      };

      setHistory((previous) => [newEntry, ...previous]);
    } catch (err) {
      setError(err.message || "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      alert("Ringkasan berhasil disalin!");
    } catch {
      setError("Gagal menyalin ringkasan.");
    }
  }

  function downloadTXT() {
    if (!summary) return;

    const content =
      "AI FitalisDH - TEXT SUMMARIZER\n\n" +
      "FORMAT: " + format + "\n\n" +
      "HASIL RINGKASAN\n\n" +
      summary;

    const blob = new Blob(["\uFEFF" + content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Ringkasan-AI-FitalisDH.txt";
    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  }

  function downloadPDF() {
    if (!summary) return;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    const maxWidth = pageWidth - margin * 2;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("AI FitalisDH", margin, 22);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text("Text Summarizer", margin, 29);

    doc.setDrawColor(99, 102, 241);
    doc.line(margin, 35, pageWidth - margin, 35);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Format: " + format, margin, 44);

    doc.setFontSize(14);
    doc.text("Hasil Ringkasan", margin, 54);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);

    const lines = doc.splitTextToSize(summary, maxWidth);
    let y = 64;

    lines.forEach((line) => {
      if (y > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }

      doc.text(line, margin, y);
      y += 7;
    });

    doc.save("Ringkasan-AI-FitalisDH.pdf");
  }

  function deleteHistory(id) {
    setHistory((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  function clearHistory() {
    if (confirm("Hapus semua riwayat ringkasan?")) {
      setHistory([]);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-800">
      <div className="flex min-h-screen">

        {/* SIDEBAR */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-6 md:flex md:flex-col">
          <a href="#dashboard" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-xl font-bold text-white shadow-lg shadow-indigo-200">
              F
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                AI FitalisDH
              </h1>
              <p className="text-xs text-slate-400">
                Text Summarizer
              </p>
            </div>
          </a>

          <p className="mb-3 mt-12 text-xs font-bold uppercase tracking-widest text-slate-400">
            Menu Utama
          </p>

          <nav className="space-y-2">
            <a href="#dashboard" className="flex items-center gap-3 rounded-xl bg-indigo-50 p-3 font-semibold text-indigo-700">
              <span>▦</span> Dashboard
            </a>
            <a href="#summarizer" className="flex items-center gap-3 rounded-xl p-3 text-slate-600 transition hover:bg-slate-50">
              <span>✎</span> Text Summarizer
            </a>
            <a href="#history" className="flex items-center gap-3 rounded-xl p-3 text-slate-600 transition hover:bg-slate-50">
              <span>◷</span> History
            </a>
          </nav>

          <div className="mt-auto rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 p-5 text-white">
            <div className="mb-3 text-2xl">✦</div>
            <p className="font-bold">AI Assistant</p>
            <p className="mt-2 text-xs leading-6 text-indigo-100">
              Ringkas teks panjang dengan lebih cepat menggunakan kecerdasan buatan.
            </p>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <section className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">

          {/* HEADER */}
          <header id="dashboard" className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 md:hidden">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white">
                  F
                </div>
                <div>
                  <h1 className="font-extrabold text-slate-900">
                    AI FitalisDH
                  </h1>
                  <p className="text-xs text-slate-400">
                    Text Summarizer
                  </p>
                </div>
              </div>

              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900 md:mt-0 md:text-3xl">
                Dashboard
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Selamat datang di AI FitalisDH. Siap meringkas teks hari ini?
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-4 py-2.5 text-sm font-medium text-indigo-700 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
              AI System Ready
            </div>
          </header>

          {/* STATISTICS */}
          <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Total Summaries
                </p>
                <span className="rounded-xl bg-indigo-50 p-3 text-xl text-indigo-600">
                  ◫
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-slate-900">
                {history.length}
              </h3>
              <p className="mt-2 text-xs text-slate-400">
                Total ringkasan yang dibuat
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Words Processed
                </p>
                <span className="rounded-xl bg-violet-50 p-3 text-xl text-violet-600">
                  ≡
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-slate-900">
                {wordsProcessed.toLocaleString("id-ID")}
              </h3>
              <p className="mt-2 text-xs text-slate-400">
                Total kata yang telah diproses
              </p>
            </div>

            <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:col-span-2 xl:col-span-1">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  AI Status
                </p>
                <span className="rounded-xl bg-emerald-50 p-3 text-xl text-emerald-600">
                  ✦
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-emerald-600">
                Online
              </h3>
              <p className="mt-2 text-xs text-slate-400">
                Sistem siap membuat ringkasan
              </p>
            </div>
          </div>

          {/* ACTIVITY CHART */}
          <div className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Summary Activity
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Aktivitas ringkasan selama 7 hari terakhir
                </p>
              </div>
              <span className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-600">
                7 Hari Terakhir
              </span>
            </div>

            <div className="flex h-40 items-end justify-around gap-3 border-b border-slate-100 pb-2">
              {activity.map((item, index) => (
                <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-xs font-semibold text-slate-500">
                    {item.count}
                  </span>
                  <div
                    className="w-full max-w-12 rounded-t-lg bg-indigo-500 transition-all duration-500"
                    style={{
                      height: `${Math.max((item.count / maxActivity) * 100, 5)}%`,
                    }}
                  ></div>
                  <span className="text-xs text-slate-400">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* SUMMARIZER */}
          <div id="summarizer" className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-6">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-2xl text-indigo-600">
                ✦
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                AI Text Summarizer
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Masukkan artikel, materi kuliah, atau dokumen teks yang ingin diringkas.
              </p>
            </div>

            {/* UPLOAD PDF / TXT */}
            <PdfReader
              onTextLoaded={(extractedText) => {
                setText(extractedText);
                setSummary("");
                setError("");
              }}
            />

            {/* TEXT INPUT */}
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={20000}
              placeholder="Masukkan teks di sini atau upload dokumen PDF/TXT..."
              className="h-64 w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-50"
            />

            <div className="mt-2 flex justify-between text-xs text-slate-400">
              <span>{wordCount} kata</span>
              <span>{text.length.toLocaleString("id-ID")}/20.000 karakter</span>
            </div>

            {/* OPTIONS */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Bahasa
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option>Indonesia</option>
                  <option>Inggris</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Panjang Ringkasan
                </label>
                <select
                  value={length}
                  onChange={(e) => setLength(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option>Singkat</option>
                  <option>Sedang</option>
                  <option>Panjang</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Gaya Bahasa
                </label>
                <select
                  value={style}
                  onChange={(e) => setStyle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option>Sederhana</option>
                  <option>Formal</option>
                  <option>Akademik</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Format Ringkasan
                </label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option>Ringkasan Biasa</option>
                  <option>Poin-Poin Penting</option>
                  <option>Ringkasan Per Bab</option>
                  <option>Kesimpulan dan Rekomendasi</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleSummarize}
              disabled={loading || !text.trim()}
              className="mt-6 w-full rounded-xl bg-indigo-600 px-7 py-3.5 font-semibold text-white shadow-lg shadow-indigo-100 transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {loading ? "Sedang meringkas..." : "✦ Generate Summary"}
            </button>

            {error && (
              <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
                {error}
              </div>
            )}
          </div>

          {/* RESULT */}
          <div className="mt-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Summary Result
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Hasil analisis dari AI FitalisDH
                </p>
                {summary && (
                  <p className="mt-2 text-xs font-semibold text-indigo-600">
                    Format: {format}
                  </p>
                )}
              </div>

              {summary && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={copySummary}
                    className="rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-100"
                  >
                    Copy Result
                  </button>

                  <button
                    onClick={downloadTXT}
                    className="rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100"
                  >
                    Download TXT
                  </button>

                  <button
                    onClick={downloadPDF}
                    className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-100"
                  >
                    Download PDF
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <p className="mt-6 animate-pulse text-sm text-indigo-600">
                AI sedang menganalisis dan meringkas teks kamu...
              </p>
            ) : summary ? (
              <div className="mt-6 whitespace-pre-wrap rounded-xl bg-slate-50 p-5 text-sm leading-8 text-slate-700">
                {summary}
              </div>
            ) : (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-10 text-center">
                <div className="text-3xl text-slate-300">✦</div>
                <p className="mt-3 text-sm text-slate-400">
                  Hasil ringkasan AI akan ditampilkan di sini.
                </p>
              </div>
            )}
          </div>

          {/* HISTORY */}
          <div id="history" className="mt-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Summary History
                </h3>
                <p className="mt-1 text-sm text-slate-400">
                  Riwayat tersimpan di browser ini.
                </p>
              </div>

              {history.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-red-500 transition hover:bg-red-50"
                >
                  Hapus Semua
                </button>
              )}
            </div>

            <div className="mt-6 space-y-4">
              {history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                  <p className="text-sm text-slate-400">
                    Belum ada riwayat ringkasan.
                  </p>
                </div>
              ) : (
                history.map((item) => (
                  <div key={item.id} className="rounded-xl border border-slate-100 p-4 transition hover:border-indigo-100">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-xs text-slate-400">
                        {item.date}
                      </span>
                      <button
                        onClick={() => deleteHistory(item.id)}
                        className="text-xs font-medium text-red-500 hover:text-red-700"
                      >
                        Hapus
                      </button>
                    </div>

                    <p className="mt-3 text-sm font-semibold text-slate-800">
                      {item.originalText.slice(0, 100)}
                      {item.originalText.length > 100 ? "..." : ""}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                      {item.wordCount} kata · {item.language} · {item.format || "Format lama"}
                    </p>

                    <details className="mt-4">
                      <summary className="cursor-pointer text-sm font-semibold text-indigo-600">
                        Lihat ringkasan
                      </summary>
                      <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm leading-7 text-slate-600">
                        {item.summary}
                      </p>
                    </details>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* FOOTER */}
          <footer className="mt-10 border-t border-slate-200 py-6 text-center">
            <p className="font-semibold text-slate-600">
              AI FitalisDH – Text Summarizer
            </p>
            <p className="mt-2 text-xs text-slate-400">
              AI-Powered Text Summarization Platform © 2026
            </p>
          </footer>

        </section>
      </div>
    </main>
  );
}
