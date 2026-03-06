import { jsPDF } from "jspdf";
import type { Expense, Payment, Bill } from "./db";

interface LastPautiPDFData {
  date: string;
  lpNumber: number;
  totalBills: number;
  totalExpenses: number;
  totalParty: number;
  expenses: Expense[];
  payments: Payment[];
  todayBills: Bill[];
  chillarAmount: number;
  yesterdayChillar: number;
  netIncome: number;
}

export function generateLastPautiPDF(data: LastPautiPDFData, action: "save" | "print" | "both" = "save") {
  const { date, lpNumber, totalBills, totalExpenses, totalParty, expenses, payments, todayBills, chillarAmount, yesterdayChillar, netIncome } = data;

  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // ✅ Safe margins — nothing will overflow beyond these
  const marginL = 12;
  const marginR = pageWidth - 12; // right edge with padding
  let y = 10;

  // ── Header ──────────────────────────────────────────────
  doc.setFont("helvetica", "bold").setFontSize(14);
  doc.text("LAST PAUTI REPORT", pageWidth / 2, y, { align: "center" });
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(8);
  doc.text(`Date: ${date}`, marginL, y);
  doc.text(`Pauti No: LP-${lpNumber}`, marginL, y + 4);
  y += 10;

  // ── Today's Bills ────────────────────────────────────────
  doc.setFont("helvetica", "bold").setFontSize(9);
  doc.text("TODAY'S BILLS", marginL, y);
  y += 5;

  if (todayBills.length === 0) {
    doc.setFont("helvetica", "normal").setFontSize(7);
    doc.text("No bills today", marginL, y);
    y += 5;
  } else {
    // ✅ Fixed column positions — evenly spread, nothing overflows
    const tableW   = marginR - marginL;           // total usable width
    const colBill  = marginL;                     // Bill# left-aligned
    const colParty = marginL + tableW * 0.13;     // Party left-aligned
    const colTotal = marginL + tableW * 0.60;     // Total right-aligned
    const colPaid  = marginL + tableW * 0.77;     // Paid right-aligned
    const colPend  = marginR;                     // Pending right-aligned

    // Header row
    doc.setFillColor(220, 220, 220);
    doc.rect(marginL, y - 1, tableW, 5, "F");
    doc.setFont("helvetica", "bold").setFontSize(6.5);
    doc.text("Bill#",   colBill,  y + 2);
    doc.text("Party",   colParty, y + 2);
    doc.text("Total",   colTotal, y + 2, { align: "right" });
    doc.text("Paid",    colPaid,  y + 2, { align: "right" });
    doc.text("Pending", colPend,  y + 2, { align: "right" });
    y += 6;

    // Bill rows
    doc.setFont("helvetica", "normal").setFontSize(6.5);
    let totalPaid    = 0;
    let totalPending = 0;

    todayBills.forEach((bill) => {
      if (y > pageHeight - 35) { doc.addPage(); y = 10; }

      const paid    = bill.amountPaid ?? 0;
      const pending = bill.balance ?? (bill.totalAmount - paid);
      totalPaid    += paid;
      totalPending += pending;

      if (pending > 0) {
        doc.setFillColor(255, 235, 235);
        doc.rect(marginL, y - 2.5, tableW, 4.5, "F");
      }

      doc.setTextColor(0);
      doc.text(String(bill.billNumber),                     colBill,  y);
      doc.text((bill.customerName || "").substring(0, 20),  colParty, y);
      doc.text(bill.totalAmount.toFixed(0),                 colTotal, y, { align: "right" });
      doc.text(paid.toFixed(0),                             colPaid,  y, { align: "right" });

      if (pending > 0) doc.setTextColor(180, 0, 0);
      doc.text(pending.toFixed(0),                          colPend,  y, { align: "right" });
      doc.setTextColor(0);

      y += 4;
    });

    // Totals row
    doc.setLineWidth(0.3);
    doc.line(marginL, y, marginR, y);
    y += 3;
    doc.setFont("helvetica", "bold").setFontSize(6.5);
    doc.text("TOTALS:", colParty, y);
    doc.text(totalBills.toFixed(0),    colTotal, y, { align: "right" });
    doc.text(totalPaid.toFixed(0),     colPaid,  y, { align: "right" });
    if (totalPending > 0) doc.setTextColor(180, 0, 0);
    doc.text(totalPending.toFixed(0),  colPend,  y, { align: "right" });
    doc.setTextColor(0);
    y += 7;
  }

  // ── Summary ──────────────────────────────────────────────
  doc.setFont("helvetica", "bold").setFontSize(9);
  doc.text("SUMMARY", marginL, y);
  y += 6;

  // Helper: one summary row
  const summaryRow = (label: string, value: string, color?: [number, number, number]) => {
    doc.setFont("helvetica", "normal").setFontSize(8);
    if (color) doc.setTextColor(...color);
    doc.text(label, marginL, y);
    doc.text(value, marginR, y, { align: "right" });   // ✅ right-align to marginR
    doc.setTextColor(0);
    y += 5;
  };

  const totalPaidAll    = todayBills.reduce((s, b) => s + (b.amountPaid ?? 0), 0);
  const totalPendingAll = todayBills.reduce((s, b) => s + (b.balance ?? (b.totalAmount - (b.amountPaid ?? 0))), 0);

  summaryRow("Total Sales (Bills):",      `Rs ${totalBills.toFixed(2)}`);
  summaryRow("  Amount Collected:",        `Rs ${totalPaidAll.toFixed(2)}`);
  if (totalPendingAll > 0) {
    summaryRow("  Amount Pending:",        `Rs ${totalPendingAll.toFixed(2)}`, [180, 0, 0]);
  }
  summaryRow("Party Payments:",            `Rs ${totalParty.toFixed(2)}`);
  if (yesterdayChillar > 0) {
    summaryRow("Yesterday's Chillar (+):", `Rs ${yesterdayChillar.toFixed(2)}`);
  }
  summaryRow("Total Expenses:",            `Rs ${totalExpenses.toFixed(2)}`);
  if (chillarAmount > 0) {
    summaryRow("Chillar kept in store (-):", `Rs ${chillarAmount.toFixed(2)}`);
  }

  // Net Income
  doc.setLineWidth(0.8);
  doc.line(marginL - 2, y, marginR + 2, y);
  y += 5;
  doc.setFont("helvetica", "bold").setFontSize(10);
  doc.text("NET INCOME:", marginL, y);
  doc.text(`Rs ${netIncome.toFixed(2)}`, marginR, y, { align: "right" }); // ✅
  y += 8;

  // ── Expenses ─────────────────────────────────────────────
  if (expenses.length > 0) {
    doc.setFont("helvetica", "bold").setFontSize(8);
    doc.text("EXPENSES", marginL, y);
    y += 5;
    doc.setFont("helvetica", "normal").setFontSize(7);
    expenses.forEach((e, i) => {
      if (y > pageHeight - 18) { doc.addPage(); y = 10; }
      doc.text(`${i + 1}. ${e.name.substring(0, 28)}`, marginL, y);
      doc.text(`Rs ${Number(e.amount).toFixed(2)}`, marginR, y, { align: "right" }); // ✅
      y += 4;
    });
    y += 3;
  }

  // ── Payments ─────────────────────────────────────────────
  if (payments.length > 0) {
    doc.setFont("helvetica", "bold").setFontSize(8);
    doc.text("PAYMENTS RECEIVED", marginL, y);
    y += 5;
    doc.setFont("helvetica", "normal").setFontSize(7);
    payments.forEach((p, i) => {
      if (y > pageHeight - 18) { doc.addPage(); y = 10; }
      doc.text(`${i + 1}. ${p.name.substring(0, 28)}`, marginL, y);
      doc.text(`Rs ${Number(p.amount).toFixed(2)}`, marginR, y, { align: "right" }); // ✅
      y += 4;
    });
  }

  // ── Footer ───────────────────────────────────────────────
  doc.setFont("helvetica", "italic").setFontSize(7);
  doc.text("***", pageWidth / 2, pageHeight - 10, { align: "center" });
  doc.text(`Generated: ${new Date().toLocaleString("en-IN")}`, pageWidth / 2, pageHeight - 6, { align: "center" });

  // ── Output ───────────────────────────────────────────────
  const fileName = `LP-${lpNumber}_${date.replace(/\//g, "-")}.pdf`;

  const triggerPrint = () => {
    const pdfBlob = doc.output("blob");
    const url = URL.createObjectURL(pdfBlob);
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