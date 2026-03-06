import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { db, todayString, yesterdayString, getLPNumber, getChillarForDate, setChillarForDate } from "@/lib/db";
import { showSuccess, showError } from "@/lib/toast";
import { generateLastPautiPDF } from "@/lib/lastPautiPdf";
import { useLiveQuery } from "dexie-react-hooks";

export default function LastPauti() {
  const date = todayString();
  const expenses = useLiveQuery(() => db.expenses.where("date").equals(date).toArray(), [date]) || [];
  const payments = useLiveQuery(() => db.payments.where("date").equals(date).toArray(), [date]) || [];
  const allBills = useLiveQuery(() => db.bills.toArray(), []) || [];
  const todayBills = allBills.filter((b) => b.date === date);

  const [lpNumber, setLpNumber] = useState(1);
  const [expName, setExpName] = useState("");
  const [expAmt, setExpAmt] = useState("");
  const [partyName, setPartyName] = useState("");
  const [partyAmt, setPartyAmt] = useState("");
  const [chillar, setChillar] = useState("");
  const [yesterdayChillar, setYesterdayChillar] = useState(0);

  useEffect(() => {
    getLPNumber(date).then(setLpNumber);
    getChillarForDate(yesterdayString()).then(setYesterdayChillar);
    getChillarForDate(date).then((v) => { if (v > 0) setChillar(String(v)); });
  }, [date]);

  const totalBills    = todayBills.reduce((s, b) => s + (b.totalAmount || 0), 0);
  const totalPaid     = todayBills.reduce((s, b) => s + (b.amountPaid ?? 0), 0);
  const totalPending  = todayBills.reduce((s, b) => s + (b.balance ?? (b.totalAmount - (b.amountPaid ?? 0))), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalParty    = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const chillarAmt    = parseFloat(chillar) || 0;
  const netIncome = totalPaid + totalParty + yesterdayChillar - totalExpenses - chillarAmt;

  const pdfData = {
    date, lpNumber, totalBills, totalExpenses, totalParty,
    expenses, payments, todayBills,
    chillarAmount: chillarAmt, yesterdayChillar, netIncome,
  };

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = expName.trim();
    const amt = Number(expAmt);
    if (!name || amt <= 0) return showError("Invalid expense");
    await db.expenses.add({ name, amount: amt, date });
    setExpName(""); setExpAmt("");
    showSuccess("Expense added");
  };

  const addPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = partyName.trim();
    const amt = Number(partyAmt);
    if (!name || amt <= 0) return showError("Invalid payment");
    await db.payments.add({ name, amount: amt, date });
    setPartyName(""); setPartyAmt("");
    showSuccess("Payment added");
  };

  const saveChillar = async () => {
    const amt = parseFloat(chillar) || 0;
    if (amt < 0) return showError("Chillar cannot be negative");
    await setChillarForDate(date, amt);
    showSuccess(`Chillar ₹${amt.toFixed(2)} saved for today`);
  };

  const genPDF = () => {
    generateLastPautiPDF(pdfData, "save");
    showSuccess(`LP-${lpNumber} PDF saved!`);
  };

  const handlePrint = () => {
    generateLastPautiPDF(pdfData, "print");
    showSuccess(`Print dialog opened for LP-${lpNumber}`);
  };

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">Daily Income Report</h2>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <h3 className="font-bold">Today: {date}</h3>
        <p className="mt-1">LP Number: <strong>{lpNumber}</strong></p>
        {yesterdayChillar > 0 && (
          <p className="mt-1 text-primary font-semibold">Yesterday's Chillar Carry-forward: ₹{yesterdayChillar.toFixed(2)}</p>
        )}
      </div>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <h3 className="font-bold mb-3">Chillar (Balance kept in store)</h3>
        <p className="text-sm text-muted-foreground mb-3">Amount kept from today's income.</p>
        <div className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="block mb-1 font-semibold text-sm">Chillar Amount (₹)</label>
            <input className="w-full p-2 border border-input rounded-md bg-background" type="number" step="0.01" min="0" value={chillar} onChange={(e) => setChillar(e.target.value)} placeholder="Enter chillar amount" />
          </div>
          <button onClick={saveChillar} className="bg-warning text-warning-foreground font-bold py-2 px-6 rounded-md hover:opacity-90">Save Chillar</button>
        </div>
      </div>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <h3 className="font-bold mb-3">Add Daily Expense</h3>
        <form onSubmit={addExpense} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div><label className="block mb-1 font-semibold text-sm">Expense Name</label><input className="w-full p-2 border border-input rounded-md bg-background" value={expName} onChange={(e) => setExpName(e.target.value)} required /></div>
          <div><label className="block mb-1 font-semibold text-sm">Amount (₹)</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" step="0.01" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} required /></div>
          <div className="flex items-end"><button type="submit" className="bg-secondary text-secondary-foreground font-bold py-2 px-4 rounded-md hover:opacity-90 w-full">Add Expense</button></div>
        </form>
        <table className="w-full mt-4">
          <thead><tr className="bg-accent"><th className="p-2 text-left">#</th><th className="p-2 text-left">Name</th><th className="p-2 text-left">Amount</th><th className="p-2"></th></tr></thead>
          <tbody>
            {expenses.map((e, i) => (
              <tr key={e.id} className="border-b border-border">
                <td className="p-2">{i + 1}</td><td className="p-2">{e.name}</td><td className="p-2">₹{e.amount.toFixed(2)}</td>
                <td className="p-2"><button onClick={async () => { await db.expenses.delete(e.id!); }} className="bg-destructive text-destructive-foreground px-2 py-1 rounded text-xs font-bold">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <h3 className="font-bold mb-3">Party Payments Received (Credited)</h3>
        <form onSubmit={addPayment} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div><label className="block mb-1 font-semibold text-sm">Party Name</label><input className="w-full p-2 border border-input rounded-md bg-background" value={partyName} onChange={(e) => setPartyName(e.target.value)} required /></div>
          <div><label className="block mb-1 font-semibold text-sm">Amount (₹)</label><input className="w-full p-2 border border-input rounded-md bg-background" type="number" step="0.01" value={partyAmt} onChange={(e) => setPartyAmt(e.target.value)} required /></div>
          <div className="flex items-end"><button type="submit" className="bg-secondary text-secondary-foreground font-bold py-2 px-4 rounded-md hover:opacity-90 w-full">Add Payment</button></div>
        </form>
        <table className="w-full mt-4">
          <thead><tr className="bg-accent"><th className="p-2 text-left">#</th><th className="p-2 text-left">Party</th><th className="p-2 text-left">Amount</th><th className="p-2"></th></tr></thead>
          <tbody>
            {payments.map((p, i) => (
              <tr key={p.id} className="border-b border-border">
                <td className="p-2">{i + 1}</td><td className="p-2">{p.name}</td><td className="p-2">₹{p.amount.toFixed(2)}</td>
                <td className="p-2"><button onClick={async () => { await db.payments.delete(p.id!); }} className="bg-destructive text-destructive-foreground px-2 py-1 rounded text-xs font-bold">×</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Daily Summary ── */}
      <div className="bg-card rounded-lg shadow p-6">
        <h3 className="font-bold mb-4">Daily Summary</h3>

        {/* Bills breakdown table */}
        {todayBills.length > 0 && (
          <div className="mb-4 overflow-x-auto">
            <table className="w-full text-sm border border-border rounded">
              <thead>
                <tr className="bg-accent">
                  <th className="p-2 text-left">Bill#</th>
                  <th className="p-2 text-left">Party</th>
                  <th className="p-2 text-right">Total</th>
                  <th className="p-2 text-right">Paid</th>
                  <th className="p-2 text-right">Pending</th>
                </tr>
              </thead>
              <tbody>
                {todayBills.map((bill) => {
                  const paid    = bill.amountPaid ?? 0;
                  const pending = bill.balance ?? (bill.totalAmount - paid);
                  return (
                    <tr key={bill.id} className={`border-b border-border ${pending > 0 ? "bg-red-50 dark:bg-red-950/20" : ""}`}>
                      <td className="p-2">{bill.billNumber}</td>
                      <td className="p-2">{bill.customerName}</td>
                      <td className="p-2 text-right">₹{bill.totalAmount.toFixed(0)}</td>
                      <td className="p-2 text-right text-green-600 font-medium">₹{paid.toFixed(0)}</td>
                      <td className={`p-2 text-right font-medium ${pending > 0 ? "text-red-600" : "text-muted-foreground"}`}>
                        ₹{pending.toFixed(0)}
                      </td>
                    </tr>
                  );
                })}
                {/* Totals row */}
                <tr className="bg-accent font-bold text-sm">
                  <td className="p-2" colSpan={2}>Totals</td>
                  <td className="p-2 text-right">₹{totalBills.toFixed(0)}</td>
                  <td className="p-2 text-right text-green-600">₹{totalPaid.toFixed(0)}</td>
                  <td className={`p-2 text-right ${totalPending > 0 ? "text-red-600" : "text-muted-foreground"}`}>₹{totalPending.toFixed(0)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        {/* Summary numbers */}
        <div className="text-lg space-y-2">
          <div className="flex justify-between"><span><strong>Total Sales (Bills):</strong></span> <span>₹{totalBills.toFixed(2)}</span></div>
          <div className="flex justify-between text-green-600"><span><strong>Amount Collected:</strong></span> <span>₹{totalPaid.toFixed(2)}</span></div>
          {totalPending > 0 && (
            <div className="flex justify-between text-red-600"><span><strong>Amount Pending:</strong></span> <span>₹{totalPending.toFixed(2)}</span></div>
          )}
          <div className="flex justify-between"><span><strong>Received from Parties:</strong></span> <span>₹{totalParty.toFixed(2)}</span></div>
          {yesterdayChillar > 0 && (
            <div className="flex justify-between text-primary"><span><strong>Yesterday's Chillar:</strong></span> <span>+₹{yesterdayChillar.toFixed(2)}</span></div>
          )}
          <div className="flex justify-between"><span><strong>Total Expenses:</strong></span> <span>₹{totalExpenses.toFixed(2)}</span></div>
          {chillarAmt > 0 && (
            <div className="flex justify-between text-warning"><span><strong>Chillar (kept in store):</strong></span> <span>-₹{chillarAmt.toFixed(2)}</span></div>
          )}
          <div className="flex justify-between text-2xl font-bold text-primary pt-2 border-t border-border">
            <span>Net Income Today:</span> <span>₹{netIncome.toFixed(2)}</span>
          </div>
        </div>

        <div className="text-right mt-6 flex gap-3 justify-end">
          <button onClick={genPDF} className="bg-primary text-primary-foreground font-bold py-3 px-6 rounded-md hover:opacity-90">Generate PDF</button>
          <button onClick={handlePrint} className="bg-secondary text-secondary-foreground font-bold py-3 px-6 rounded-md hover:opacity-90">🖨️ Print</button>
        </div>
      </div>
    </Layout>
  );
}