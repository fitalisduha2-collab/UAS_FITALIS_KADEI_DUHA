export async function POST(request) {
  try {
    const {
      text,
      language = "Indonesia",
      length = "Sedang",
      style = "Sederhana",
      format = "Ringkasan Biasa"
    } = await request.json();

    if (!text || !text.trim()) {
      return Response.json(
        { error: "Teks tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (text.length > 20000) {
      return Response.json(
        { error: "Maksimal 20.000 karakter." },
        { status: 400 }
      );
    }

    const allowedFormats = [
      "Ringkasan Biasa",
      "Poin-Poin Penting",
      "Ringkasan Per Bab",
      "Kesimpulan dan Rekomendasi"
    ];

    if (!allowedFormats.includes(format)) {
      return Response.json(
        { error: "Format ringkasan tidak valid." },
        { status: 400 }
      );
    }

    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "API Key belum dikonfigurasi." },
        { status: 500 }
      );
    }

    const formatInstructions = {
      "Ringkasan Biasa": `
Buat ringkasan dalam bentuk paragraf yang runtut,
jelas, dan mudah dipahami.
`,

      "Poin-Poin Penting": `
Susun ringkasan dalam bentuk daftar poin.
Setiap poin harus berisi informasi penting dari teks sumber.
`,

      "Ringkasan Per Bab": `
Bagi ringkasan berdasarkan bab, subbab, atau topik
yang ditemukan dalam teks sumber.
Gunakan judul untuk setiap bagian.
Jika teks tidak memiliki bab, kelompokkan berdasarkan topik.
`,

      "Kesimpulan dan Rekomendasi": `
Fokuskan hasil pada kesimpulan utama dan rekomendasi
yang relevan berdasarkan isi teks.
Pisahkan bagian kesimpulan dan rekomendasi.
Jangan membuat rekomendasi yang tidak didukung teks sumber.
`
    };

    const prompt = `
Kamu adalah AI Text Summarizer profesional.

Ringkas teks berikut dengan ketentuan:

Bahasa: ${language}
Panjang: ${length}
Gaya bahasa: ${style}
Format: ${format}

PETUNJUK FORMAT:
${formatInstructions[format]}

Ketentuan tambahan:
1. Gunakan judul ringkasan.
2. Sajikan isi sesuai format yang dipilih.
3. Gunakan bahasa yang jelas dan mudah dipahami.
4. Jangan menambahkan informasi di luar teks sumber.
5. Pertahankan informasi penting dari teks asli.
6. Jangan mengarang data atau fakta.

TEKS SUMBER:
${text}
`;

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
          model: "openrouter/free",
          messages: [
            {
              role: "user",
              content: prompt
            }
          ],
          temperature: 0.3,
          max_tokens: 2000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          error: data.error?.message ||
            "Gagal menghubungi OpenRouter."
        },
        { status: response.status }
      );
    }

    const summary = data.choices?.[0]?.message?.content;

    if (!summary) {
      return Response.json(
        { error: "AI tidak menghasilkan ringkasan." },
        { status: 502 }
      );
    }

    return Response.json({
      summary,
      model: data.model || "openrouter/free",
      usage: data.usage || null
    });

  } catch (error) {
    console.error("Summarizer error:", error);

    return Response.json(
      { error: "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
