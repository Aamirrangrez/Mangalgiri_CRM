import { useState } from "react";
import Layout from "@/components/Layout";
import { db } from "@/lib/db";
import { showSuccess, showError } from "@/lib/toast";
import { useLiveQuery } from "dexie-react-hooks";

export default function AddProduct() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const [name, setName] = useState("");
  const [marathiName, setMarathiName] = useState("");
  const [price, setPrice] = useState("");
  const [adding, setAdding] = useState(false);

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const mn = marathiName.trim();
    const p = parseFloat(price);
    if (!n) return showError("Name required");
    if (isNaN(p) || p <= 0) return showError("Enter valid price");
    if (products.some((pr) => pr.name.toLowerCase() === n.toLowerCase())) return showError(`"${n}" already exists`);
    setAdding(true);
    try {
      await db.products.add({ name: n, marathiName: mn || undefined, price: p, stock: 0 });
      setName(""); setMarathiName(""); setPrice("");
      showSuccess(`"${n}" added!`);
    } finally { setAdding(false); }
  };

  const deleteProduct = async (id: number, pName: string) => {
    await db.products.delete(id);
    showSuccess(`"${pName}" deleted`);
  };

  const updateField = async (id: number, field: "name" | "price" | "marathiName", value: string) => {
    if (field === "name") {
      if (!value.trim()) return showError("Name cannot be empty");
      await db.products.update(id, { name: value.trim() });
    } else if (field === "marathiName") {
      await db.products.update(id, { marathiName: value.trim() || undefined });
    } else {
      const num = parseFloat(value.replace("₹", ""));
      if (isNaN(num) || num <= 0) return showError("Invalid price");
      await db.products.update(id, { price: num });
    }
    showSuccess("Updated");
  };

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">Add Product</h2>

      <div className="bg-card rounded-lg shadow p-6 mb-6">
        <form onSubmit={addProduct} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block mb-1 font-semibold text-sm">Product Name</label>
            <input className="w-full p-2 border border-input rounded-md bg-background" value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter product name" required />
          </div>
          <div>
            <label className="block mb-1 font-semibold text-sm">मराठी नाव (Marathi Name)</label>
            <input className="w-full p-2 border border-input rounded-md bg-background" value={marathiName} onChange={(e) => setMarathiName(e.target.value)} placeholder="उदा: कपाट" />
          </div>
          <div>
            <label className="block mb-1 font-semibold text-sm">Price (₹)</label>
            <input className="w-full p-2 border border-input rounded-md bg-background" type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Enter price" required />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={adding} className="w-full bg-primary text-primary-foreground font-bold py-2 px-4 rounded-md hover:opacity-90 disabled:opacity-50">{adding ? "Adding..." : "Add Product"}</button>
          </div>
        </form>
      </div>

      <h3 className="text-lg font-bold mb-2">Product List</h3>
      <div className="bg-card rounded-lg shadow p-6">
        <table className="w-full">
          <thead>
            <tr className="bg-accent">
              <th className="p-3 text-left">#</th>
              <th className="p-3 text-left">Product Name</th>
              <th className="p-3 text-left">मराठी नाव</th>
              <th className="p-3 text-left">Price (₹)</th>
              <th className="p-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p, i) => (
              <tr key={p.id} className="border-b border-border hover:bg-accent/50 transition">
                <td className="p-3">{i + 1}</td>
                <td className="p-3">
                  <span
                    contentEditable
                    suppressContentEditableWarning
                    className="border border-transparent rounded px-2 py-1 focus:border-secondary focus:bg-secondary/10 outline-none inline-block min-w-[80px]"
                    onBlur={(e) => updateField(p.id!, "name", e.currentTarget.textContent || "")}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                  >{p.name}</span>
                </td>
                <td className="p-3">
                  <span
                    contentEditable
                    suppressContentEditableWarning
                    className="border border-transparent rounded px-2 py-1 focus:border-secondary focus:bg-secondary/10 outline-none inline-block min-w-[80px] text-muted-foreground"
                    onBlur={(e) => updateField(p.id!, "marathiName", e.currentTarget.textContent || "")}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                  >{p.marathiName || "—"}</span>
                </td>
                <td className="p-3">
                  <span
                    contentEditable
                    suppressContentEditableWarning
                    className="border border-transparent rounded px-2 py-1 focus:border-secondary focus:bg-secondary/10 outline-none inline-block min-w-[60px]"
                    onFocus={(e) => { e.currentTarget.textContent = String(p.price); }}
                    onBlur={(e) => {
                      updateField(p.id!, "price", e.currentTarget.textContent || "");
                      e.currentTarget.textContent = `₹${p.price.toFixed(2)}`;
                    }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                  >₹{p.price.toFixed(2)}</span>
                </td>
                <td className="p-3">
                  <button onClick={() => deleteProduct(p.id!, p.name)} className="bg-destructive text-destructive-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">Delete</button>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No products yet</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
