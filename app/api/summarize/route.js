export async function POST(request) {
  try {
    const {
      text,
      language = "Indonesia",
      length = "Sedang",
      style = "Sederhana",
      format = "Ringkasan Biasa"
    } = await request.json();

    // ==========================================
    // 1. VALIDASI INPUT
    // ==========================================

    if (!text || typeof text !== "string" || !text.trim()) {
      return Response.json(
        { error: "Teks tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (text.length > 100000) {
      return Response.json(
        { error: "Maksimal teks adalah 100.000 karakter." },
        { status: 400 }
      );
    }

    const allowedLanguages = ["Indonesia", "Inggris"];
    const allowedLengths = ["Singkat", "Sedang", "Panjang"];
    const allowedStyles = ["Sederhana", "Formal", "Akademik"];

    const allowedFormats = [
      "Ringkasan Biasa",
      "Poin-Poin Penting",
      "Ringkasan Per Bab",
      "Kesimpulan dan Rekomendasi"
    ];

    if (!allowedLanguages.includes(language)) {
      return Response.json(
        { error: "Bahasa tidak valid." },
        { status: 400 }
      );
    }

    if (!allowedLengths.includes(length)) {
      return Response.json(
        { error: "Panjang ringkasan tidak valid." },
        { status: 400 }
      );
    }

    if (!allowedStyles.includes(style)) {
      return Response.json(
        { error: "Gaya bahasa tidak valid." },
        { status: 400 }
      );
    }

    if (!allowedFormats.includes(format)) {
      return Response.json(
        { error: "Format ringkasan tidak valid." },
        { status: 400 }
      );
    }

    // ==========================================
    // 2. KONFIGURASI OPENROUTER
    // ==========================================

    const apiKey = process.env.OPENROUTER_API_KEY;

    // Model utama dari Environment Variables Vercel
    const primaryModel = process.env.OPENROUTER_MODEL;

    // Model NVIDIA utama dan cadangan
    const models = [
      primaryModel || "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-super-vl:free"
    ];

    if (!apiKey) {
      return Response.json(
        { error: "API Key belum dikonfigurasi." },
        { status: 500 }
      );
    }

    // ==========================================
    // 3. INSTRUKSI FORMAT
    // ==========================================

    const formatInstructions = {
      "Ringkasan Biasa": `
Buat ringkasan dalam bentuk paragraf yang runtut,
jelas, dan mudah dipahami.
`,

      "Poin-Poin Penting": `
Susun ringkasan dalam bentuk daftar poin.
Setiap poin harus berisi informasi penting.
Gunakan bullet point atau numbering.
`,

      "Ringkasan Per Bab": `
Bagi ringkasan berdasarkan bab, subbab,
atau topik yang ditemukan dalam teks.
Gunakan judul dan subjudul untuk setiap bagian.
Jika tidak ada bab, kelompokkan berdasarkan topik.
`,

      "Kesimpulan dan Rekomendasi": `
Buat dua bagian terpisah:
1. Kesimpulan
2. Rekomendasi

Rekomendasi harus sesuai dengan isi teks sumber.
Jangan membuat rekomendasi yang tidak didukung teks.
`
    };

    // ==========================================
    // 4. MEMBAGI TEKS MENJADI BEBERAPA BAGIAN
    // ==========================================

    function splitTextIntoChunks(input, maxSize = 16000) {
      const chunks = [];
      let currentChunk = "";

      const paragraphs = input.split(/\n+/);

      for (const paragraph of paragraphs) {
        const cleanParagraph = paragraph.trim();

        if (!cleanParagraph) continue;

        // Pecah paragraf yang terlalu panjang
        if (cleanParagraph.length > maxSize) {
          if (currentChunk) {
            chunks.push(currentChunk);
            currentChunk = "";
          }

          let remaining = cleanParagraph;

          while (remaining.length > maxSize) {
            let splitPosition = remaining.lastIndexOf(
              " ",
              maxSize
            );

            if (splitPosition < maxSize * 0.5) {
              splitPosition = maxSize;
            }

            chunks.push(
              remaining.slice(0, splitPosition).trim()
            );

            remaining = remaining.slice(splitPosition).trim();
          }

          if (remaining) {
            currentChunk = remaining;
          }

          continue;
        }

        const combined = currentChunk
          ? currentChunk + "\n\n" + cleanParagraph
          : cleanParagraph;

        if (combined.length > maxSize) {
          if (currentChunk) {
            chunks.push(currentChunk);
          }

          currentChunk = cleanParagraph;
        } else {
          currentChunk = combined;
        }
      }

      if (currentChunk) {
        chunks.push(currentChunk);
      }

      return chunks;
    }

    const chunks = splitTextIntoChunks(text);

    console.log("Jumlah bagian teks:", chunks.length);

    // ==========================================
    // 5. FUNGSI MENGHUBUNGI MODEL NVIDIA
    // ==========================================

    async function callAI(prompt, maxTokens = 1800) {
      let lastError = null;
      let lastStatus = 502;

      for (const model of models) {
        console.log("Mencoba model:", model);

        try {
          const response = await fetch(
            "https://openrouter.ai/api/v1/chat/completions",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "X-OpenRouter-Title": "AI FitalisDH - Text Summarizer"
              },
              body: JSON.stringify({
                model,
                messages: [
                  {
                    role: "user",
                    content: prompt
                  }
                ],
                temperature: 0.3,
                max_tokens: maxTokens
              })
            }
          );

          const responseText = await response.text();

          let data;

          try {
            data = JSON.parse(responseText);
          } catch {
            data = {
              error: {
                message: "Respons OpenRouter tidak valid."
              }
            };
          }

          if (!response.ok || data.error) {
            lastError = data.error || {
              message: "Model gagal memberikan respons."
            };

            lastStatus = response.ok ? 502 : response.status;

            console.error(
              "MODEL ERROR:",
              model,
              JSON.stringify(data, null, 2)
            );

            continue;
          }

          const result = data.choices?.[0]?.message?.content;

          if (!result || typeof result !== "string") {
            lastError = {
              message: "AI tidak menghasilkan ringkasan."
            };

            lastStatus = 502;
            continue;
          }

          console.log("MODEL BERHASIL:", model);

          return {
            success: true,
            result,
            model: data.model || model,
            usage: data.usage || null
          };

        } catch (error) {
          lastError = {
            message: error.message
          };

          lastStatus = 502;

          console.error("FETCH ERROR:", model, error);
        }
      }

      return {
        success: false,
        error: lastError,
        status: lastStatus
      };
    }

    // ==========================================
    // 6. MERINGKAS SETIAP BAGIAN TEKS
    // ==========================================

    const partialSummaries = [];
    const usedModels = [];

    let totalTokens = 0;

    for (let i = 0; i < chunks.length; i++) {
      console.log(
        `Meringkas bagian ${i + 1} dari ${chunks.length}`
      );

      const chunkPrompt = `
Kamu adalah AI Text Summarizer profesional.

Tugas kamu adalah meringkas bagian teks berikut
dengan akurat dan mempertahankan informasi penting.

KETENTUAN:
1. Jangan mengarang informasi.
2. Pertahankan nama, angka, tanggal, dan fakta penting.
3. Jangan mengulang informasi.
4. Gunakan bahasa ${language}.
5. Gunakan gaya bahasa ${style}.
6. Buat ringkasan yang jelas dan mudah dipahami.
7. Jangan menyimpulkan keseluruhan dokumen karena
   ini hanya salah satu bagian dari teks.

BAGIAN ${i + 1} DARI ${chunks.length}:

${chunks[i]}
`;

      const result = await callAI(chunkPrompt, 1800);

      if (!result.success) {
        return Response.json(
          {
            error: `Gagal meringkas bagian ${i + 1} dari ${chunks.length}.`,
            details:
              result.error?.metadata?.raw ||
              result.error?.message ||
              "Model NVIDIA sedang tidak tersedia.",
            provider:
              result.error?.metadata?.provider_name || null,
            code: result.error?.code || result.status
          },
          { status: 502 }
        );
      }

      partialSummaries.push(result.result);
      usedModels.push(result.model);

      if (result.usage?.total_tokens) {
        totalTokens += result.usage.total_tokens;
      }
    }

    // ==========================================
    // 7. MENGGABUNGKAN SEMUA RINGKASAN
    // ==========================================

    console.log("Menggabungkan hasil ringkasan.");

    const combinedSummaries = partialSummaries
      .map((summary, index) => {
        return `BAGIAN ${index + 1}:\n${summary}`;
      })
      .join("\n\n");

    // ==========================================
    // 8. INSTRUKSI RINGKASAN AKHIR
    // ==========================================

    const lengthInstructions = {
      "Singkat": `
Buat ringkasan yang singkat dan langsung ke inti.
Hindari penjelasan yang terlalu panjang.
`,

      "Sedang": `
Buat ringkasan dengan panjang sedang.
Pertahankan informasi penting dengan penjelasan yang cukup.
`,

      "Panjang": `
Buat ringkasan yang lebih lengkap dan terperinci.
Jangan menghilangkan informasi penting dari teks sumber.
`
    };

    const finalPrompt = `
Kamu adalah AI Text Summarizer profesional.

Berikut adalah kumpulan ringkasan dari beberapa
bagian dokumen yang sama.

Tugas kamu adalah menggabungkan semuanya menjadi
satu ringkasan akhir yang utuh, runtut, dan akurat.

PENGATURAN:
Bahasa: ${language}
Panjang: ${length}
Gaya bahasa: ${style}
Format: ${format}

PETUNJUK PANJANG:
${lengthInstructions[length]}

PETUNJUK FORMAT:
${formatInstructions[format]}

ATURAN:
1. Pertahankan informasi paling penting.
2. Jangan menghilangkan fakta penting.
3. Hindari pengulangan informasi.
4. Jangan menambahkan informasi baru.
5. Jangan mengarang data atau kesimpulan.
6. Gabungkan informasi yang saling berkaitan.
7. Gunakan judul dan subjudul jika diperlukan.
8. Pastikan hasil akhir mudah dipahami.
9. Hasil akhir harus sesuai dengan format yang dipilih.

HASIL RINGKASAN SETIAP BAGIAN:

${combinedSummaries}

BUAT SATU RINGKASAN AKHIR DARI SELURUH BAGIAN DI ATAS.
`;

    // ==========================================
    // 9. MEMBUAT RINGKASAN AKHIR
    // ==========================================

    const finalResult = await callAI(finalPrompt, 3000);

    if (!finalResult.success) {
      return Response.json(
        {
          error: "Gagal menggabungkan hasil ringkasan.",
          details:
            finalResult.error?.metadata?.raw ||
            finalResult.error?.message ||
            "Model NVIDIA sedang tidak tersedia."
        },
        { status: 502 }
      );
    }

    if (finalResult.usage?.total_tokens) {
      totalTokens += finalResult.usage.total_tokens;
    }

    // ==========================================
    // 10. MENYIAPKAN DATA HASIL
    // ==========================================

    const uniqueModels = [...new Set(usedModels)];

    if (!uniqueModels.includes(finalResult.model)) {
      uniqueModels.push(finalResult.model);
    }

    // ==========================================
    // 11. MENGIRIM HASIL KE APLIKASI
    // ==========================================

    return Response.json({
      summary: finalResult.result,
      model: uniqueModels.join(", "),
      usage: {
        total_tokens: totalTokens
      },
      chunks: chunks.length
    });

  } catch (error) {
    console.error("SUMMARIZER ERROR:", error);

    return Response.json(
      {
        error: "Terjadi kesalahan pada server.",
        details: error.message
      },
      { status: 500 }
    );
  }
}
