"use client";

import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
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
        throw new Error(
          data.details
            ? `${data.error} ${data.details}`
            : data.error || "Gagal membuat ringkasan."
        );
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

    const plainText = summary
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/__(.*?)__/g, "$1")
      .replace(/_(.*?)_/g, "$1")
      .replace(/^\s*[-*+]\s+/gm, "• ")
      .replace(/^\s*\d+\.\s+/gm, "• ");

    const lines = doc.splitTextToSize(plainText, maxWidth);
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

  const selectClass =
    "w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 text-sm text-slate-200 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10";

  const cardClass =
    "rounded-2xl border border-slate-800 bg-slate-900/80 shadow-xl shadow-black/10";

  return (
    <main className="min-h-screen bg-[#080B18] text-slate-200 selection:bg-violet-500/30">
      <div className="flex min-h-screen">

        {/* SIDEBAR */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800 bg-[#0D1122] p-6 md:flex">

          <a href="#dashboard" className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-blue-600 text-2xl font-black text-white shadow-lg shadow-violet-900/40">
              F
            </div>

            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                AI FitalisDH
              </h1>
              <p className="text-xs text-slate-500">
                Intelligent Summarizer
              </p>
            </div>
          </a>

          <p className="mb-3 mt-12 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-500">
            Menu Utama
          </p>

          <nav className="space-y-2">
            <a
              href="#dashboard"
              className="flex items-center gap-3 rounded-xl border border-violet-500/20 bg-violet-500/10 p-3 font-semibold text-violet-300"
            >
              <span>▦</span> Dashboard
            </a>

            <a
              href="#summarizer"
              className="flex items-center gap-3 rounded-xl p-3 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <span>✎</span> Text Summarizer
            </a>

            <a
              href="#history"
              className="flex items-center gap-3 rounded-xl p-3 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <span>◷</span> History
            </a>
          </nav>

          <div className="mt-auto overflow-hidden rounded-2xl border border-violet-500/20 bg-gradient-to-br from-violet-600/20 to-blue-600/10 p-5">
            <div className="mb-3 text-3xl text-violet-300">✦</div>
            <p className="font-bold text-white">AI Assistant</p>
            <p className="mt-2 text-xs leading-6 text-slate-400">
              Ringkas teks panjang dengan lebih cepat menggunakan kecerdasan buatan.
            </p>
            <div className="mt-4 h-1 rounded-full bg-slate-800">
              <div className="h-1 w-3/4 rounded-full bg-gradient-to-r from-violet-500 to-blue-500"></div>
            </div>
            <p className="mt-2 text-[10px] text-violet-300">
              POWERED BY NVIDIA AI
            </p>
          </div>
        </aside>

        {/* MAIN CONTENT */}
        <section className="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">

          {/* HEADER */}
          <header id="dashboard" className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-5 flex items-center gap-3 md:hidden">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-blue-600 font-bold text-white">
                  F
                </div>
                <div>
                  <h1 className="font-extrabold text-white">
                    AI FitalisDH
                  </h1>
                  <p className="text-xs text-slate-500">
                    Intelligent Summarizer
                  </p>
                </div>
              </div>

              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-violet-400">
                WORKSPACE / OVERVIEW
              </p>

              <h2 className="text-2xl font-extrabold tracking-tight text-white md:text-3xl">
                Dashboard
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Selamat datang di AI FitalisDH. Siap meringkas teks hari ini?
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400"></span>
              AI System Ready
            </div>
          </header>

          {/* HERO */}
          <div className="relative mb-8 overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-r from-[#27145B] via-[#25205C] to-[#102B55] p-7 sm:p-9">
            <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl"></div>
            <div className="pointer-events-none absolute -bottom-28 right-1/3 h-56 w-56 rounded-full bg-blue-500/20 blur-3xl"></div>

            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-violet-200">
                ✦ AI POWERED PLATFORM
              </span>

              <h2 className="mt-5 text-3xl font-black leading-tight text-white sm:text-4xl">
                Turn Long Text Into
                <span className="block bg-gradient-to-r from-violet-300 to-blue-300 bg-clip-text text-transparent">
                  Smart Summaries.
                </span>
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-7 text-indigo-100/75">
                Ubah artikel, materi kuliah, dan dokumen panjang menjadi ringkasan yang lebih singkat, jelas, dan mudah dipahami dengan bantuan AI.
              </p>

              <a
                href="#summarizer"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-indigo-950 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-violet-100"
              >
                Mulai Meringkas <span>→</span>
              </a>
            </div>

            <div className="pointer-events-none absolute bottom-5 right-10 hidden text-8xl text-white/10 lg:block">
              ✦
            </div>
          </div>

          {/* STATISTICS */}
          <div className="mb-8 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

            <div className={`${cardClass} p-6 transition hover:-translate-y-1 hover:border-violet-500/40`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-400">
                  Total Summaries
                </p>
                <span className="rounded-xl bg-violet-500/15 p-3 text-xl text-violet-300">
                  ◫
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-white">
                {history.length}
              </h3>
              <p className="mt-2 text-xs text-slate-500">
                Total ringkasan yang dibuat
              </p>
            </div>

            <div className={`${cardClass} p-6 transition hover:-translate-y-1 hover:border-blue-500/40`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-400">
                  Words Processed
                </p>
                <span className="rounded-xl bg-blue-500/15 p-3 text-xl text-blue-300">
                  ≡
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-white">
                {wordsProcessed.toLocaleString("id-ID")}
              </h3>
              <p className="mt-2 text-xs text-slate-500">
                Total kata yang telah diproses
              </p>
            </div>

            <div className={`${cardClass} p-6 transition hover:-translate-y-1 hover:border-emerald-500/40 sm:col-span-2 xl:col-span-1`}>
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-400">
                  AI Status
                </p>
                <span className="rounded-xl bg-emerald-500/15 p-3 text-xl text-emerald-300">
                  ✦
                </span>
              </div>
              <h3 className="mt-4 text-3xl font-extrabold text-emerald-400">
                Online
              </h3>
              <p className="mt-2 text-xs text-slate-500">
                Sistem siap membuat ringkasan
              </p>
            </div>
          </div>

          {/* ACTIVITY CHART */}
          <div className={`${cardClass} mb-8 p-6 sm:p-7`}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Summary Activity
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Aktivitas ringkasan selama 7 hari terakhir
                </p>
              </div>

              <span className="rounded-lg border border-violet-500/20 bg-violet-500/10 px-3 py-2 text-xs font-semibold text-violet-300">
                7 Hari Terakhir
              </span>
            </div>

            <div className="flex h-40 items-end justify-around gap-3 border-b border-slate-800 pb-2">
              {activity.map((item, index) => (
                <div key={index} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    {item.count}
                  </span>

                  <div
                    className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-violet-700 to-blue-400 transition-all duration-500"
                    style={{
                      height: `${Math.max((item.count / maxActivity) * 100, 5)}%`,
                    }}
                  ></div>

                  <span className="text-xs text-slate-500">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* SUMMARIZER */}
          <div id="summarizer" className={`${cardClass} scroll-mt-6 p-6 sm:p-8`}>

            <div className="mb-7 flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 to-blue-500/20 text-2xl text-violet-300">
                ✦
              </div>

              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-widest text-violet-400">
                  AI WORKSPACE
                </p>
                <h3 className="text-xl font-bold text-white">
                  AI Text Summarizer
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  Masukkan artikel, materi kuliah, atau dokumen teks yang ingin diringkas.
                </p>
              </div>
            </div>

            {/* UPLOAD PDF / TXT */}
            <div className="mb-5 rounded-2xl border border-slate-700 bg-[#0B1020] p-4">
              <PdfReader
                onTextLoaded={(extractedText) => {
                  setText(extractedText);
                  setSummary("");
                  setError("");
                }}
              />
            </div>

            {/* TEXT INPUT */}
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#0B1020] transition focus-within:border-violet-500/70 focus-within:ring-4 focus-within:ring-violet-500/10">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Input Text
                </span>
                <span className="text-xs text-slate-500">
                  Maximum 100.000 characters
                </span>
              </div>

              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={100000}
                placeholder="Masukkan teks di sini atau upload dokumen PDF/TXT..."
                className="h-64 w-full resize-y bg-transparent p-5 text-sm leading-7 text-slate-200 outline-none placeholder:text-slate-600"
              />

              <div className="flex flex-wrap justify-between gap-2 border-t border-slate-800 px-4 py-3 text-xs text-slate-500">
                <span>{wordCount.toLocaleString("id-ID")} kata</span>
                <span>
                  {text.length.toLocaleString("id-ID")}/100.000 karakter
                </span>
              </div>
            </div>

            {/* OPTIONS */}
            <div className="mt-7">
              <p className="mb-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                Pengaturan Ringkasan
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Bahasa
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className={selectClass}
                  >
                    <option>Indonesia</option>
                    <option>Inggris</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Panjang Ringkasan
                  </label>
                  <select
                    value={length}
                    onChange={(e) => setLength(e.target.value)}
                    className={selectClass}
                  >
                    <option>Singkat</option>
                    <option>Sedang</option>
                    <option>Panjang</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Gaya Bahasa
                  </label>
                  <select
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className={selectClass}
                  >
                    <option>Sederhana</option>
                    <option>Formal</option>
                    <option>Akademik</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-300">
                    Format Ringkasan
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className={selectClass}
                  >
                    <option>Ringkasan Biasa</option>
                    <option>Poin-Poin Penting</option>
                    <option>Ringkasan Per Bab</option>
                    <option>Kesimpulan dan Rekomendasi</option>
                  </select>
                </div>
              </div>
            </div>

            {/* GENERATE BUTTON */}
            <button
              onClick={handleSummarize}
              disabled={loading || !text.trim()}
              className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-7 py-4 font-bold text-white shadow-lg shadow-violet-900/30 transition hover:-translate-y-0.5 hover:from-violet-500 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"></span>
                  Sedang Meringkas...
                </>
              ) : (
                <>✦ Generate Summary <span>→</span></>
              )}
            </button>

            {error && (
              <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm leading-6 text-red-300">
                {error}
              </div>
            )}
          </div>

          {/* RESULT */}
          <div className={`${cardClass} mt-8 p-6 sm:p-8`}>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-widest text-violet-400">
                  AI OUTPUT
                </p>
                <h3 className="text-xl font-bold text-white">
                  Summary Result
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Hasil analisis dari AI FitalisDH
                </p>

                {summary && (
                  <p className="mt-2 text-xs font-semibold text-violet-300">
                    Format: {format}
                  </p>
                )}
              </div>

              {summary && (
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={copySummary}
                    className="rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-2.5 text-sm font-semibold text-violet-300 transition hover:bg-violet-500/20"
                  >
                    Copy Result
                  </button>

                  <button
                    onClick={downloadTXT}
                    className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    Download TXT
                  </button>

                  <button
                    onClick={downloadPDF}
                    className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20"
                  >
                    Download PDF
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div className="mt-7 rounded-2xl border border-violet-500/20 bg-violet-500/5 p-8 text-center">
                <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-2 border-violet-500/20 border-t-violet-400"></div>
                <p className="font-semibold text-violet-300">
                  AI sedang bekerja...
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  Menganalisis dan menyusun ringkasan teks kamu.
                </p>
              </div>
            ) : summary ? (
              <div className="mt-7 rounded-2xl border border-slate-700 bg-[#0B1020] p-5 leading-8 text-slate-300 sm:p-7">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    h1: ({ children }) => (
                      <h1 className="mb-4 mt-6 text-xl font-bold text-white">
                        {children}
                      </h1>
                    ),
                    h2: ({ children }) => (
                      <h2 className="mb-3 mt-6 text-lg font-bold text-violet-300">
                        {children}
                      </h2>
                    ),
                    h3: ({ children }) => (
                      <h3 className="mb-2 mt-4 text-base font-bold text-blue-300">
                        {children}
                      </h3>
                    ),
                    p: ({ children }) => (
                      <p className="mb-4 leading-8 text-slate-300">
                        {children}
                      </p>
                    ),
                    ul: ({ children }) => (
                      <ul className="mb-4 ml-6 list-disc space-y-2 marker:text-violet-400">
                        {children}
                      </ul>
                    ),
                    ol: ({ children }) => (
                      <ol className="mb-4 ml-6 list-decimal space-y-2 marker:text-violet-400">
                        {children}
                      </ol>
                    ),
                    li: ({ children }) => (
                      <li className="pl-1 leading-7">
                        {children}
                      </li>
                    ),
                    strong: ({ children }) => (
                      <strong className="font-bold text-white">
                        {children}
                      </strong>
                    ),
                    blockquote: ({ children }) => (
                      <blockquote className="my-4 border-l-4 border-violet-500 pl-4 italic text-slate-400">
                        {children}
                      </blockquote>
                    ),
                  }}
                >
                  {summary}
                </ReactMarkdown>
              </div>
            ) : (
              <div className="mt-7 rounded-2xl border border-dashed border-slate-700 bg-[#0B1020] p-12 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-3xl text-violet-300">
                  ✦
                </div>
                <p className="mt-4 font-semibold text-slate-300">
                  Belum Ada Hasil Ringkasan
                </p>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  Hasil ringkasan AI akan ditampilkan di sini setelah kamu menekan tombol Generate Summary.
                </p>
              </div>
            )}
          </div>

          {/* HISTORY */}
          <div id="history" className={`${cardClass} mt-8 scroll-mt-6 p-6 sm:p-8`}>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-widest text-violet-400">
                  YOUR ACTIVITY
                </p>
                <h3 className="text-xl font-bold text-white">
                  Summary History
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Riwayat tersimpan di browser ini.
                </p>
              </div>

              {history.length > 0 && (
                <button
                  onClick={clearHistory}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
                >
                  Hapus Semua
                </button>
              )}
            </div>

            <div className="mt-6 space-y-4">
              {history.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B1020] p-8 text-center">
                  <p className="text-sm text-slate-500">
                    Belum ada riwayat ringkasan.
                  </p>
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-700 bg-[#0B1020] p-4 transition hover:border-violet-500/40"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-xs text-slate-500">
                        {item.date}
                      </span>

                      <button
                        onClick={() => deleteHistory(item.id)}
                        className="text-xs font-medium text-red-400 hover:text-red-300"
                      >
                        Hapus
                      </button>
                    </div>

                    <p className="mt-3 text-sm font-semibold leading-6 text-slate-200">
                      {item.originalText.slice(0, 100)}
                      {item.originalText.length > 100 ? "..." : ""}
                    </p>

                    <p className="mt-2 text-xs text-slate-500">
                      {item.wordCount} kata · {item.language} · {item.format || "Format lama"}
                    </p>

                    <details className="mt-4">
                      <summary className="cursor-pointer text-sm font-semibold text-violet-300 hover:text-violet-200">
                        Lihat ringkasan
                      </summary>

                      <div className="mt-3 rounded-lg border border-slate-700 bg-slate-900 p-4 leading-7 text-slate-300">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {item.summary}
                        </ReactMarkdown>
                      </div>
                    </details>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* FOOTER */}
          <footer className="mt-10 border-t border-slate-800 py-7 text-center">
            <p className="font-bold text-slate-300">
              AI FitalisDH – Text Summarizer
            </p>

            <p className="mt-2 text-xs text-slate-600">
              AI-Powered Text Summarization Platform © 2026
            </p>
            <p className="mt-2 text-xs text-violet-400">
              Built with AI Technology ✦
            </p>
          </footer>

        </section>
      </div>
    </main>
  );
}
