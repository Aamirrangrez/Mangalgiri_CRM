import { useState } from "react";
import Layout from "@/components/Layout";
import { db, type Bill } from "@/lib/db";
import { showSuccess, showError } from "@/lib/toast";
import { useLiveQuery } from "dexie-react-hooks";
import { generateBillPDF } from "@/lib/billPdf";

function parseDate(str: string): Date | null {
  if (!str?.trim()) return null;
  const [dd, mm, yyyy] = str.split("/").map(Number);
  const d = new Date(yyyy, mm - 1, dd);
  return isNaN(d.getTime()) ? null : d;
}

export default function ViewBills() {
  const bills = useLiveQuery(() => db.bills.toArray(), []) || [];
  const [filters, setFilters] = useState({ fromDate: "", toDate: "", customer: "", minTotal: "", maxTotal: "", fromBill: "", toBill: "" });
  const [showDueOnly, setShowDueOnly] = useState(false); // ✅ NEW
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [editingBill, setEditingBill] = useState<number | null>(null);
  const [addPayment, setAddPayment] = useState("");
  const [isMarathi, setIsMarathi] = useState(false);

  const filteredBills = bills.filter((b) => {
    const { fromDate, toDate, customer, minTotal, maxTotal, fromBill, toBill } = filters;
    const bd = parseDate(b.date);
    if (fromDate && bd && bd < (parseDate(fromDate) || new Date(0))) return false;
    if (toDate && bd && bd > (parseDate(toDate) || new Date(9999, 0))) return false;
    if (customer && !b.customerName.toLowerCase().includes(customer.toLowerCase())) return false;
    if (minTotal && b.totalAmount < parseFloat(minTotal)) return false;
    if (maxTotal && b.totalAmount > parseFloat(maxTotal)) return false;
    if (fromBill && b.billNumber < parseInt(fromBill)) return false;
    if (toBill && b.billNumber > parseInt(toBill)) return false;
    // ✅ Due filter
    if (showDueOnly) {
      const bal = b.balance ?? (b.totalAmount - (b.amountPaid || 0));
      if (bal <= 0) return false;
    }
    return true;
  });

  const saveEditPayment = async (billNum: number) => {
    const addAmt = parseFloat(addPayment);
    if (isNaN(addAmt) || addAmt == 0) return showError("Enter a valid amt");
    const bill = bills.find((b) => b.billNumber === billNum);
    if (!bill?.id) return;
    const newPaid = (bill.amountPaid || 0) + addAmt;
    const newBalance = bill.totalAmount - newPaid;
    await db.bills.update(bill.id, { amountPaid: newPaid, balance: newBalance });
    setEditingBill(null);
    setAddPayment("");
    showSuccess(`Bill #${billNum} — Added ₹${addAmt.toFixed(2)}`);
  };

  const getItemDisplayName = (item: { name: string; marathiName?: string }) => {
    return isMarathi && item.marathiName ? item.marathiName : item.name;
  };

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">View Bills</h2>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div><label className="block mb-1 font-semibold text-sm">From Date</label><input className="w-full p-2 border border-input rounded-md bg-background" placeholder="dd/mm/yyyy" value={filters.fromDate} onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">To Date</label><input className="w-full p-2 border border-input rounded-md bg-background" placeholder="dd/mm/yyyy" value={filters.toDate} onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">Customer</label><input className="w-full p-2 border border-input rounded-md bg-background" placeholder="Contains..." value={filters.customer} onChange={(e) => setFilters((f) => ({ ...f, customer: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">Min Total</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" value={filters.minTotal} onChange={(e) => setFilters((f) => ({ ...f, minTotal: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">Max Total</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" value={filters.maxTotal} onChange={(e) => setFilters((f) => ({ ...f, maxTotal: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">From Bill #</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" value={filters.fromBill} onChange={(e) => setFilters((f) => ({ ...f, fromBill: e.target.value }))} /></div>
          <div><label className="block mb-1 font-semibold text-sm">To Bill #</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" value={filters.toBill} onChange={(e) => setFilters((f) => ({ ...f, toBill: e.target.value }))} /></div>

          {/* ✅ Due button + Clear button */}
          <div className="flex items-end gap-2">
            <button
              onClick={() => setShowDueOnly((v) => !v)}
              className={`flex-1 font-bold py-2 px-4 rounded-md transition-all ${
                showDueOnly
                  ? "bg-destructive text-destructive-foreground ring-2 ring-destructive"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              }`}
            >
              {showDueOnly ? "Due ✓" : "Due"}
            </button>
            <button
              onClick={() => {
                setFilters({ fromDate: "", toDate: "", customer: "", minTotal: "", maxTotal: "", fromBill: "", toBill: "" });
                setShowDueOnly(false); // ✅ also reset Due filter on Clear
              }}
              className="flex-1 bg-destructive text-destructive-foreground font-bold py-2 px-4 rounded-md hover:opacity-90"
            >
              Clear
            </button>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-lg shadow p-6">
        <table className="w-full">
          <thead>
            <tr className="bg-accent">
              <th className="p-3 text-left">Bill #</th>
              <th className="p-3 text-left">Date</th>
              <th className="p-3 text-left">Customer</th>
              <th className="p-3 text-left">Total</th>
              <th className="p-3 text-left">Paid</th>
              <th className="p-3 text-left">Balance</th>
              <th className="p-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredBills.map((b) => {
              const bal = b.balance ?? (b.totalAmount - (b.amountPaid || 0));
              return (
                <tr key={b.id} className="border-b border-border">
                  <td className="p-3">{b.billNumber}</td>
                  <td className="p-3">{b.date}</td>
                  <td className="p-3">{b.customerName}</td>
                  <td className="p-3">₹{b.totalAmount.toFixed(2)}</td>
                  <td className="p-3">
                    {editingBill === b.billNumber ? (
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Paid: ₹{(b.amountPaid || 0).toFixed(2)}</span>
                        <div className="flex gap-1">
                          <input className="w-24 p-1 border-2 border-warning rounded text-sm" type="number" placeholder="Add amt" value={addPayment} onChange={(e) => setAddPayment(e.target.value)} autoFocus />
                          <button onClick={() => saveEditPayment(b.billNumber)} className="bg-primary text-primary-foreground px-2 py-1 rounded text-xs font-bold">✓</button>
                          <button onClick={() => { setEditingBill(null); setAddPayment(""); }} className="bg-destructive text-destructive-foreground px-2 py-1 rounded text-xs font-bold">✕</button>
                        </div>
                      </div>
                    ) : (
                      <>₹{(b.amountPaid || 0).toFixed(2)}</>
                    )}
                  </td>
                  <td className="p-3">
                    <span className={bal > 0 ? "text-destructive font-bold" : "text-primary font-bold"}>
                      ₹{Math.abs(bal).toFixed(2)} <small>({bal > 0 ? "Due" : bal < 0 ? "Change" : "Paid"})</small>
                    </span>
                  </td>
                  <td className="p-3 whitespace-nowrap flex gap-1">
                    <button onClick={() => setSelectedBill(b)} className="bg-secondary text-secondary-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">View</button>
                    <button onClick={() => { setEditingBill(b.billNumber); setAddPayment(""); }} className="bg-warning text-warning-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">Edit</button>
                  </td>
                </tr>
              );
            })}
            {filteredBills.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No bills found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {selectedBill && (
        <div className="fixed inset-0 bg-foreground/50 z-50 flex items-start justify-center pt-[5%] overflow-auto" onClick={() => setSelectedBill(null)}>
          <div className="bg-card rounded-lg shadow-xl p-6 w-full max-w-[950px] mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Bill Details</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsMarathi(!isMarathi)}
                  className={`px-4 py-2 rounded-md font-bold text-sm transition-all ${
                    isMarathi
                      ? "bg-warning text-warning-foreground ring-2 ring-warning"
                      : "bg-muted text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {isMarathi ? "मराठी ✓" : "मराठी"}
                </button>
                <button onClick={() => setSelectedBill(null)} className="text-2xl font-bold text-muted-foreground hover:text-foreground cursor-pointer">×</button>
              </div>
            </div>
            <p><strong>Bill No:</strong> {selectedBill.billNumber}</p>
            <p><strong>Date:</strong> {selectedBill.date}</p>
            <p><strong>Customer:</strong> {selectedBill.customerName}</p>
            <table className="w-full my-4">
              <thead><tr className="bg-accent"><th className="p-2">Product</th><th className="p-2">Qty</th><th className="p-2">Rate</th><th className="p-2">Amount</th></tr></thead>
              <tbody>
                {selectedBill.items.map((item, i) => (
                  <tr key={i} className="border-b border-border">
                    <td className="p-2">{getItemDisplayName(item)}</td>
                    <td className="p-2">{item.qty}</td>
                    <td className="p-2">₹{item.price.toFixed(2)}</td>
                    <td className="p-2">₹{(item.qty * item.price).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="text-right space-y-1">
              <div>Total: <strong>₹{selectedBill.totalAmount.toFixed(2)}</strong></div>
              <div>Amount Paid: <strong className="text-secondary">₹{(selectedBill.amountPaid || 0).toFixed(2)}</strong></div>
              <div>
                {(() => {
                  const bal = selectedBill.balance ?? (selectedBill.totalAmount - (selectedBill.amountPaid || 0));
                  return <><span>{bal > 0 ? "Balance Due" : bal < 0 ? "Change" : "Pending"}: </span><strong className={bal > 0 ? "text-destructive" : "text-primary"}>₹{Math.abs(bal).toFixed(2)}</strong></>;
                })()}
              </div>
            </div>
            <div className="text-right mt-4">
              <button onClick={() => { generateBillPDF(selectedBill, "both", isMarathi); showSuccess("PDF downloaded"); }} className="bg-primary text-primary-foreground font-bold py-2 px-4 rounded-md hover:opacity-90">
                {isMarathi ? "Save & Print (मराठी)" : "Download PDF"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}