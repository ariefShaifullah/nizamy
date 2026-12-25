# 0003-llm-translator-only-boundary

Status: accepted

Di dalam Nizamy, LLM hanya boleh berperan sebagai **Penerjemah Input/Output** (misalnya mengubah cerita kasus waris menjadi parameter form terstruktur, atau membaca teks kemasan lewat OCR), dan tidak pernah menjadi pengambil keputusan hukum syariah atau hitungan. Seluruh perhitungan waris, zakat, dan status halal resmi wajib bersumber dari **Mesin Deterministik** yang dapat diaudit langkahnya atau basis data dan aturan pasti.

## Considered Options

- **Murni Non-LLM**: melarang penggunaan LLM sama sekali di seluruh produk. Ditolak karena membuang kemampuan parsing bahasa alami yang membuat form kompleks terasa jauh lebih manusiawi bagi Pengguna Inti.
- **LLM Penuh untuk Analisis dan Vonis**: membolehkan LLM langsung memberi keputusan selama UX terasa lebih cepat dari chat AI biasa (seperti Cek Halal saat ini). Ditolak karena kalah dari LLM publik gratis di mata Tolok Ukur Melek AI, menimbulkan biaya API berkelanjutan, serta membawa risiko reputasi dan syariah yang tidak sebanding.

## Consequences

- Fitur yang saat ini membungkus LLM untuk menghasilkan vonis (Cek Halal Scanner) tidak selaras dengan prinsip produk dan wajib diubah mekanismenya, diturunkan klaimnya menjadi pemeriksa daftar bahan dengan peringatan tegas, atau dihentikan.
- Nilai jual Nizamy terhadap LLM publik bertumpu pada hitungan deterministik yang dapat diaudit, data tersimpan dan progres lokal, kecepatan tanpa prompt, kepercayaan rujukan dalil, dan privasi perangkat.
