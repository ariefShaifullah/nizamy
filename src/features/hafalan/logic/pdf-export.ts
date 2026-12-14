import type { HafalanState } from '../../../types.ts';
import { formatDate } from '../../../utils.ts';

/**
 * Laporan hafalan sebagai PDF teks.
 *
 * Versi sebelumnya merender HTML menjadi gambar PNG skala 2 lewat
 * html2canvas, sehingga laporan satu item saja mencapai 4,7 MB.
 * PDF ini dibangun langsung dari teks dan garis vektor dengan jsPDF,
 * jadi ukurannya hanya beberapa KB, tetap tajam saat dicetak, dan
 * isinya sama: ringkasan profil dan daftar hafalan beserta jadwalnya.
 */
export const exportHafalanToPdf = async (state: HafalanState) => {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297
    const margin = 18;
    const contentWidth = pageWidth - margin * 2;
    const bottomLimit = pageHeight - margin - 10; // room for the footer

    // Teal Nizamy as the single accent, slate ink for text.
    const teal: [number, number, number] = [13, 115, 119];
    const ink: [number, number, number] = [30, 41, 59];
    const muted: [number, number, number] = [100, 116, 139];
    const lineColor: [number, number, number] = [226, 232, 240];

    const profileName = state.profile?.name || 'Hamba Allah';
    const refId = `HFZ-${Date.now().toString().slice(-6)}`;
    const printedAt = formatDate(new Date().toISOString(), {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });

    const sortedItems = [...state.items].sort((a, b) => {
        if (a.surahNo !== b.surahNo) return a.surahNo - b.surahNo;
        return a.startAyah - b.startAyah;
    });

    let pageNumber = 1;
    const drawFooter = () => {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(...muted);
        pdf.text(
            'Dokumen ini dihasilkan secara otomatis oleh Nizamy.',
            pageWidth / 2,
            pageHeight - margin + 2,
            { align: 'center' }
        );
        pdf.text(
            `Halaman ${pageNumber}`,
            pageWidth - margin,
            pageHeight - margin + 2,
            { align: 'right' }
        );
    };

    const newPage = () => {
        drawFooter();
        pdf.addPage();
        pageNumber += 1;
    };

    // --- Header ---
    let y = margin + 6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(...teal);
    pdf.text('Laporan Hafalan (Mutabaah)', margin, y);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...muted);
    pdf.text(`Metode pengulangan berjarak (SRS), ${profileName}`, margin, y + 7);

    pdf.setFontSize(9);
    pdf.text('Tanggal Cetak', pageWidth - margin, y - 2, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.setTextColor(...ink);
    pdf.text(printedAt, pageWidth - margin, y + 3, { align: 'right' });
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...muted);
    pdf.text(`REF: ${refId}`, pageWidth - margin, y + 8, { align: 'right' });

    y += 14;
    pdf.setDrawColor(...teal);
    pdf.setLineWidth(0.6);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 10;

    // --- Ringkasan ---
    const summary: Array<[string, string]> = [
        ['Level', String(state.gamification.level)],
        ['Total Hafalan', String(sortedItems.length)],
        ['Runtutan Hari', `${state.gamification.currentStreak} Hari`],
    ];
    const boxGap = 5;
    const boxWidth = (contentWidth - boxGap * (summary.length - 1)) / summary.length;
    const boxHeight = 20;
    summary.forEach(([label, value], index) => {
        const x = margin + index * (boxWidth + boxGap);
        pdf.setDrawColor(...lineColor);
        pdf.setLineWidth(0.3);
        pdf.roundedRect(x, y, boxWidth, boxHeight, 2, 2, 'S');
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        pdf.setTextColor(...muted);
        pdf.text(label.toUpperCase(), x + boxWidth / 2, y + 7, { align: 'center' });
        pdf.setFontSize(16);
        pdf.setTextColor(...ink);
        pdf.text(value, x + boxWidth / 2, y + 16, { align: 'center' });
    });
    y += boxHeight + 12;

    // --- Daftar hafalan ---
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(...ink);
    pdf.text('Daftar Hafalan', margin, y);
    y += 4;
    pdf.setDrawColor(...lineColor);
    pdf.setLineWidth(0.3);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 7;

    // Column layout: surat dan ayat, status, jadwal, riwayat.
    const columns = [
        { x: margin, width: 64, align: 'left' as const },
        { x: margin + 66, width: 34, align: 'left' as const },
        { x: margin + 102, width: 38, align: 'left' as const },
        { x: pageWidth - margin, width: 32, align: 'right' as const },
    ];

    const drawTableHeader = () => {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(...muted);
        const headers = ['Surat dan Ayat', 'Status', 'Jadwal Murajaah', 'Riwayat'];
        headers.forEach((header, index) => {
            const col = columns[index];
            pdf.text(header, col.x, y, { align: col.align });
        });
        y += 3;
        pdf.setDrawColor(...lineColor);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 6;
    };

    drawTableHeader();

    if (sortedItems.length === 0) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.setTextColor(...muted);
        pdf.text('Belum ada data hafalan.', pageWidth / 2, y + 4, { align: 'center' });
    }

    for (const item of sortedItems) {
        const cells = [
            `${item.surahName} (${item.startAyah}-${item.endAyah})`,
            item.stage >= 5 ? 'MUTQIN' : `Tahap ${item.stage}`,
            formatDate(item.nextReviewDate),
            item.errorCount > 0 ? `${item.errorCount}x Lupa` : 'Sempurna',
        ];
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        const wrapped = cells.map((cell, index) =>
            pdf.splitTextToSize(cell, columns[index].width)
        );
        const rowHeight = Math.max(...wrapped.map((lines) => lines.length)) * 5 + 3;

        if (y + rowHeight > bottomLimit) {
            newPage();
            y = margin + 6;
            drawTableHeader();
        }

        wrapped.forEach((lines, index) => {
            const col = columns[index];
            if (index === 1) {
                pdf.setFont('helvetica', 'bold');
                pdf.setTextColor(...(item.stage >= 5 ? teal : ink));
            } else if (index === 3) {
                pdf.setTextColor(...(item.errorCount > 0 ? [185, 28, 28] as [number, number, number] : teal));
            } else {
                pdf.setFont('helvetica', 'normal');
                pdf.setTextColor(...ink);
            }
            pdf.text(lines, col.x, y, { align: col.align });
        });

        y += rowHeight;
        pdf.setDrawColor(...lineColor);
        pdf.setLineWidth(0.2);
        pdf.line(margin, y - 2, pageWidth - margin, y - 2);
    }

    drawFooter();

    const now = new Date();
    const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const filename = `Laporan_Hafalan_${profileName.replace(/\s+/g, '_')}_${localDate}.pdf`;
    pdf.save(filename);
};
