import { jsPDF } from "jspdf";
import type { Bill } from "./db";

import notoFontUrl from '@/assets/fonts/NotoSansDevanagari-Regular.ttf?url';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

// ✅ Translate any text to Marathi using MyMemory free API (no API key needed)
async function translateToMarathi(text: string): Promise<string> {
  if (!text || text.trim() === "") return text;
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|mr`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Translation API error: ${res.status}`);
    const data = await res.json();
    const translated = data?.responseData?.translatedText;
    // MyMemory returns the original text if it can't translate — use it as fallback
    return translated && translated !== text ? translated : text;
  } catch (err) {
    console.warn("Translation failed, using original name:", err);
    return text; // Graceful fallback — never crash
  }
}

export async function generateBillPDF(
  bill: Bill,
  action: "save" | "print" | "both" = "both",
  useMarathi: boolean = false
) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = 8,
    right = pageWidth - 8;
  const tableWidth = right - left;
  const rowH = 5;

  const pkgW = tableWidth * 0.07;
  const partW = tableWidth * 0.35;
  const qtyW = tableWidth * 0.09;
  const rateW = tableWidth * 0.15;
  const amtW = tableWidth * 0.17;
  const paidW = tableWidth * 0.17;

  const cols = {
    pkg: left,
    part: left + pkgW,
    qty: left + pkgW + partW,
    rate: left + pkgW + partW + qtyW,
    amt: left + pkgW + partW + qtyW + rateW,
    paid: left + pkgW + partW + qtyW + rateW + amtW,
  };

  // ==================== MARATHI FONT SUPPORT ====================
  let marathiFontLoaded = false;
  if (useMarathi) {
    try {
      const response = await fetch(notoFontUrl);
      const arrayBuffer = await response.arrayBuffer();
      const base64 = arrayBufferToBase64(arrayBuffer);
      doc.addFileToVFS('NotoSansDevanagari-Regular.ttf', base64);
      doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoDev', 'normal');
      doc.setFont('NotoDev', 'normal');
      marathiFontLoaded = true;
    } catch (err) {
      console.warn('Marathi font failed to load (falling back to English)', err);
    }
  }

  const setDefaultFont = () => {
    marathiFontLoaded
      ? doc.setFont('NotoDev', 'normal')
      : doc.setFont('helvetica', 'normal');
  };

  const setBoldFont = () => {
    marathiFontLoaded
      ? doc.setFont('NotoDev', 'normal')
      : doc.setFont('helvetica', 'bold');
  };
  // ============================================================

  // ✅ Translate customer name BEFORE building the PDF
  //    Do it once here so header() can use it on every page
  const rawCustomerName = bill.customerName || "";
  const customerName = useMarathi && marathiFontLoaded
    ? await translateToMarathi(rawCustomerName)
    : rawCustomerName;

  const amtPaid = bill.amountPaid || 0;
  const balance = bill.balance ?? bill.totalAmount - amtPaid;
  let y = 8;

  function header() {
    doc.setFontSize(11);
    setBoldFont();
    doc.text("CASH / CREDIT MEMO", pageWidth / 2, y, { align: "center" });
    y += 5;
    doc.setFontSize(7.5);
    setDefaultFont();
    doc.text("Bill No:", pageWidth - 42, y);
    setBoldFont();
    doc.text(String(bill.billNumber), pageWidth - 32, y);
    setDefaultFont();
    doc.text("Date:", pageWidth - 42, y + 3.5);
    setBoldFont();
    doc.text(bill.date, pageWidth - 32, y + 3.5);
    y += 5;

    doc.setFontSize(8);
    setDefaultFont();
    doc.text("M/s:", left, y);

    // ✅ Use translated Marathi name when available
    if (marathiFontLoaded) {
      doc.setFont("NotoDev", "normal").setFontSize(8.5);
    } else {
      doc.setFont("helvetica", "bold").setFontSize(8);
    }
    doc.text(customerName, left + 8, y);
    y += 7;
  }

  function headRow() {
    doc.setFillColor(220, 220, 220);
    doc.rect(left, y, right - left, rowH + 1.5, "F");
    doc.setFontSize(7);
    setBoldFont();
    doc.setTextColor(0);
    const cy = y + 3;
    doc.text("Pkg.", cols.pkg + pkgW / 2, cy, { align: "center" });
    doc.text("Particulars", cols.part + partW / 2, cy, { align: "center" });
    doc.text("Qty.", cols.qty + qtyW / 2, cy, { align: "center" });
    doc.text("Rate", cols.rate + rateW / 2, cy, { align: "center" });
    doc.text("Amount", cols.amt + amtW / 2, cy, { align: "center" });
    doc.text("Amt Paid", cols.paid + paidW / 2, cy, { align: "center" });
    doc.setLineWidth(0.4);
    doc.line(left, y + rowH + 1.5, right, y + rowH + 1.5);
    y += rowH + 1.5;
  }

  function vertLines(startY: number, height: number) {
    doc.setLineWidth(0.25);
    [cols.pkg, cols.part, cols.qty, cols.rate, cols.amt, cols.paid, right].forEach((x) => {
      doc.line(x, startY, x, startY + height);
    });
  }

  header();
  headRow();
  setDefaultFont();
  doc.setFontSize(7.5);
  let isEven = false;
  let rowsOnPage = 0;

  bill.items.forEach((item, i) => {
    if (y > pageHeight - 22) {
      vertLines(y - rowsOnPage * rowH, rowsOnPage * rowH);
      doc.addPage();
      y = 8;
      isEven = false;
      rowsOnPage = 0;
      header();
      headRow();
      setDefaultFont();
      doc.setFontSize(7.5);
    }
    if (isEven) {
      doc.setFillColor(248, 248, 248);
      doc.rect(left, y, right - left, rowH, "F");
    }
    const amt = item.price * item.qty;
    const cy = y + 3;
    doc.setTextColor(0);

    setDefaultFont();
    doc.setFontSize(7.5);
    doc.text(String(i + 1), cols.pkg + pkgW / 2, cy, { align: "center" });

    const displayName = useMarathi && item.marathiName ? item.marathiName : (item.name || "");
    if (marathiFontLoaded) {
      doc.setFont("NotoDev", "normal").setFontSize(7.8);
    } else {
      doc.setFont("helvetica", "normal").setFontSize(7.5);
    }
    doc.text(displayName, cols.part + 2, cy);

    setDefaultFont();
    doc.setFontSize(7.5);
    doc.text(String(item.qty), cols.qty + qtyW / 2, cy, { align: "center" });
    doc.text(item.price.toFixed(0) + "/-", cols.rate + rateW - 2, cy, { align: "right" });
    doc.text(amt.toFixed(0) + "/-", cols.amt + amtW - 2, cy, { align: "right" });
    if (i === 0 && amtPaid > 0) {
      doc.text(amtPaid.toFixed(0) + "/-", cols.paid + paidW - 2, cy, { align: "right" });
    }
    y += rowH;
    isEven = !isEven;
    rowsOnPage++;
  });

  vertLines(y - rowsOnPage * rowH, rowsOnPage * rowH);

  y += 3;
  doc.setFillColor(230, 230, 230);
  doc.rect(left, y - 1, right - left, rowH + 1.5, "F");
  doc.setLineWidth(0.4);
  doc.line(left, y - 1, right, y - 1);
  doc.line(left, y + rowH + 0.5, right, y + rowH + 0.5);
  doc.setFontSize(8.5);
  setBoldFont();
  doc.text("Total", cols.amt - 4, y + 3, { align: "right" });
  doc.text(bill.totalAmount.toFixed(0) + "/-", cols.amt + amtW - 2, y + 3, { align: "right" });

  y += rowH + 2.5;
  const balLabel = balance > 0 ? "Balance Due" : balance < 0 ? "Change to Return" : "Fully Paid";
  doc.setFontSize(7.5);
  setDefaultFont();
  doc.text(balLabel + ":", cols.amt - 4, y + 3, { align: "right" });
  setBoldFont();
  doc.text(Math.abs(balance).toFixed(0) + "/-", cols.amt + amtW - 2, y + 3, { align: "right" });

  y += rowH + 5;
  doc.setFontSize(9);
  setDefaultFont();
  doc.text("Thank You !", pageWidth / 2, y, { align: "center" });
  y += 7;
  doc.setFontSize(6.5);
  doc.text("After receiving goods confirm the balance & goods within a week.", left, y, { maxWidth: tableWidth });

  const safeName = (bill.customerName || "customer").replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const fileName = `Bill_${bill.billNumber}_${safeName}_${bill.date.replace(/\//g, "-")}.pdf`;

  const pdfBlob = doc.output("blob");
  const url = URL.createObjectURL(pdfBlob);

  const triggerPrint = () => {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.style.position = "fixed";
    iframe.style.right = "-9999px";
    iframe.src = url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        setTimeout(() => { iframe.contentWindow?.print(); }, 1200);
      } catch (err) {
        console.error("Print failed:", err);
        window.open(url, "_blank");
      }
    };
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
      URL.revokeObjectURL(url);
    }, 120000);
  };

  if (action === "print") {
    triggerPrint();
  } else if (action === "save") {
    doc.save(fileName);
  } else {
    doc.save(fileName);
    triggerPrint();
  }
}