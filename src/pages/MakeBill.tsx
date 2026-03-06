import { useState, useEffect, useRef, useCallback } from "react";
import Layout from "@/components/Layout";
import {
  db,
  type Product,
  type BillItem,
  getNextBillNumber,
  incrementBillNumber,
  todayString,
} from "@/lib/db";
import { showSuccess, showError } from "@/lib/toast";
import { generateBillPDF } from "@/lib/billPdf";
import { useLiveQuery } from "dexie-react-hooks";

export default function MakeBill() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const [cart, setCart] = useState<BillItem[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [billNumber, setBillNumber] = useState(1);
  const [amountPaid, setAmountPaid] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [qty, setQty] = useState("1");
  const [isMarathi, setIsMarathi] = useState(false);
  const date = todayString();

  const customerRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const amountPaidRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getNextBillNumber().then(setBillNumber);
  }, []);

  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const paid = parseFloat(amountPaid) || 0;
  const balance = total - paid;

  const addToCart = useCallback(() => {
    if (!selectedProduct) return showError("Select a product");
    const q = parseInt(qty);
    if (!q || q < 1) return showError("Quantity must be at least 1");
    const prod = products.find((p) => String(p.id) === selectedProduct);
    if (!prod) return showError("Product not found");
    if ((prod.stock || 0) < q)
      return showError(`Not enough stock. Available: ${prod.stock}`);

    setCart((c) => [...c, { name: prod.name, marathiName: prod.marathiName, price: prod.price, qty: q }]);
    setSelectedProduct("");
    setQty("1");
    selectRef.current?.focus();
    showSuccess("Item added");
  }, [selectedProduct, qty, products]);

  const removeFromCart = (idx: number) =>
    setCart((c) => c.filter((_, i) => i !== idx));

    const saveBill = async () => {
    if (!customerName.trim()) return showError("Customer name required");
    if (cart.length === 0) return showError("Cart is empty");

    for (const item of cart) {
      const prod = products.find((p) => p.name === item.name);
      if (!prod || (prod.stock || 0) < item.qty) {
        return showError(`Not enough stock for "${item.name}"`);
      }
    }

    const bill = {
      billNumber,
      date,
      customerName: customerName.trim(),
      items: [...cart],
      totalAmount: total,
      amountPaid: paid,
      balance,
    };

    // Update stock
    for (const item of cart) {
      const prod = products.find((p) => p.name === item.name);
      if (prod?.id) {
        await db.products.update(prod.id, {
          stock: (prod.stock || 0) - item.qty,
        });
      }
    }

    await db.bills.add(bill);
    await incrementBillNumber();

    // ✅ Now we generate PDF (after bill is created)
    await generateBillPDF(bill, "both", isMarathi);

    setCart([]);
    setCustomerName("");
    setAmountPaid("");
    const next = await getNextBillNumber();
    setBillNumber(next);
    showSuccess("Bill saved & PDF generated");
  };

  const getDisplayName = (item: BillItem) => {
    return isMarathi && item.marathiName ? item.marathiName : item.name;
  };

  const getProductDisplayName = (p: Product) => {
    return isMarathi && p.marathiName ? p.marathiName : p.name;
  };

  return (
    <Layout>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Make New Bill</h2>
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
      </div>

      {/* Header Inputs */}
      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block mb-1 font-semibold text-sm">Customer Name</label>
            <input
              ref={customerRef}
              className="w-full p-2 border border-input rounded-md bg-background"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter customer name"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); selectRef.current?.focus(); } }}
            />
          </div>
          <div>
            <label className="block mb-1 font-semibold text-sm">Date</label>
            <input className="w-full p-2 border border-input rounded-md bg-muted" value={date} readOnly />
          </div>
          <div>
            <label className="block mb-1 font-semibold text-sm">Bill Number</label>
            <input className="w-full p-2 border border-input rounded-md bg-muted" value={billNumber} readOnly />
          </div>
        </div>
      </div>

      {/* Add items */}
      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <h3 className="font-bold mb-3">Add Items</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block mb-1 font-semibold text-sm">Product</label>
            <select
              ref={selectRef}
              className="w-full p-2 border border-input rounded-md bg-background"
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); qtyRef.current?.focus(); }
                else if (e.key === "ArrowLeft" || (e.key === "Enter" && e.shiftKey)) { e.preventDefault(); customerRef.current?.focus(); }
              }}
            >
              <option value="">── Select Product ──</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)} disabled={(p.stock || 0) <= 0}>
                  {getProductDisplayName(p)} (₹{p.price.toFixed(2)}) - Stock: {p.stock || 0}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block mb-1 font-semibold text-sm">Quantity</label>
            <input
              id="qty-input"
              ref={qtyRef}
              className="w-full p-2 border border-input rounded-md bg-background"
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); addToCart(); }
                else if (e.key === "ArrowLeft" || (e.key === "Enter" && e.shiftKey)) { e.preventDefault(); selectRef.current?.focus(); }
              }}
            />
          </div>

          <div className="flex items-end">
            <button onClick={addToCart} className="w-full bg-secondary text-secondary-foreground font-bold py-2 px-4 rounded-md hover:opacity-90 transition">
              Add to Cart
            </button>
          </div>
        </div>
      </div>

      {/* Cart */}
      <div className="bg-card rounded-lg shadow p-6">
        <h3 className="font-bold mb-3">Cart</h3>
        <table className="w-full">
          <thead>
            <tr className="bg-accent">
              <th className="p-3 text-left">Product</th>
              <th className="p-3 text-left">Rate</th>
              <th className="p-3 text-left">Qty</th>
              <th className="p-3 text-left">Amount</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {cart.map((item, idx) => (
              <tr key={idx} className="border-b border-border">
                <td className="p-3">{getDisplayName(item)}</td>
                <td className="p-3">₹{item.price.toFixed(2)}</td>
                <td className="p-3">{item.qty}</td>
                <td className="p-3">₹{(item.price * item.qty).toFixed(2)}</td>
                <td className="p-3">
                  <button onClick={() => removeFromCart(idx)} className="bg-destructive text-destructive-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">Remove</button>
                </td>
              </tr>
            ))}
            {cart.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No items in cart</td></tr>
            )}
          </tbody>
        </table>

        {/* Total + Amount Paid */}
        <div className="flex flex-wrap justify-end items-center mt-6 gap-6">
          <div className="text-xl font-bold">Total: ₹{total.toFixed(2)}</div>
          <div>
            <label className="block mb-1 font-semibold text-sm text-right">Amount Paid (₹)</label>
            <input
              ref={amountPaidRef}
              className="p-2 border-2 border-primary rounded-md bg-background font-semibold w-40 text-right"
              type="number" min="0" step="0.01" placeholder="Enter amount"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); saveBill(); }
                else if (e.key === "ArrowLeft" || (e.key === "Enter" && e.shiftKey)) { e.preventDefault(); qtyRef.current?.focus(); }
              }}
            />
          </div>
        </div>

        {/* Balance Info */}
        {cart.length > 0 && (
          <div className="mt-4 border-2 border-primary rounded-lg p-4 bg-[hsl(var(--success-bg))] flex flex-wrap gap-6 justify-end">
            <div className="text-right">
              <div className="text-xs uppercase text-muted-foreground tracking-wide">Total Bill</div>
              <div className="text-lg font-bold">₹{total.toFixed(2)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs uppercase text-muted-foreground tracking-wide">Amount Paid</div>
              <div className="text-lg font-bold text-secondary">₹{paid.toFixed(2)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs uppercase text-muted-foreground tracking-wide">
                {balance > 0 ? "Balance Due" : balance < 0 ? "Change to Return" : "Balance"}
              </div>
              <div className={`text-lg font-bold ${balance > 0 ? "text-destructive" : "text-primary"}`}>
                ₹{Math.abs(balance).toFixed(2)}
              </div>
            </div>
          </div>
        )}

        <div className="text-right mt-6">
          <button onClick={saveBill} className="bg-primary text-primary-foreground font-bold py-3 px-6 rounded-md hover:opacity-90 transition">
            Save & Print Bill
          </button>
        </div>
      </div>
    </Layout>
  );
}
