// Generates the certificate PDF in the browser from the verified database record.
const toDataUrl = (src) => new Promise((res, rej) => {
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); res(c.toDataURL('image/png')); };
  img.onerror = rej; img.src = src;
});
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export async function downloadCertificate(c, training) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297, H = 210;
  doc.setFillColor(9, 11, 18); doc.rect(0, 0, W, H, 'F');
  doc.setDrawColor(200, 210, 255); doc.setLineWidth(0.6); doc.rect(10, 10, W - 20, H - 20);
  doc.setDrawColor(90, 100, 130); doc.setLineWidth(0.2); doc.rect(13, 13, W - 26, H - 26);
  try { const logo = await toDataUrl('/logo.png'); doc.addImage(logo, 'PNG', W / 2 - 30, 20, 60, 35); } catch { /* logo optional */ }
  const center = (txt, y, size, color = [238, 240, 244], style = 'normal') => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); doc.text(txt, W / 2, y, { align: 'center' }); };
  center(c.kind === 'internship' ? 'CERTIFICATE OF INTERNSHIP' : 'CERTIFICATE OF COMPLETION', 68, 13, [163, 169, 182], 'bold');
  center('This certifies that', 82, 12, [163, 169, 182]);
  center(c.student_name, 98, 30, [255, 255, 255], 'bold');
  center('has successfully earned the professional rank of', 112, 12, [163, 169, 182]);
  center(c.rank_title.toUpperCase(), 127, 22, [201, 212, 255], 'bold');
  center(`by completing ${c.training_title}${training ? ` · Level 0${training.level} · ${training.track_name}` : ''}`, 139, 12, [220, 224, 232]);
  doc.setFontSize(10); doc.setTextColor(163, 169, 182); doc.setFont('helvetica', 'normal');
  doc.text(`Completed: ${fmt(c.completion_date)}`, 30, 170); doc.text(`Issued: ${fmt(c.issued_at)}`, 30, 176);
  doc.text(`Certificate ID: ${c.code}`, W - 30, 170, { align: 'right' });
  doc.text(`Verify: ${window.location.origin}/verify/${c.code}`, W - 30, 176, { align: 'right' });
  doc.setDrawColor(120, 130, 160); doc.line(W / 2 - 35, 172, W / 2 + 35, 172);
  center('HACKER KPK', 178, 10, [220, 224, 232], 'bold'); center('Since 2019 · Khyber Pakhtunkhwa', 183, 8, [124, 130, 144]);
  doc.save(`HACKER-KPK-${c.code}.pdf`);
}
