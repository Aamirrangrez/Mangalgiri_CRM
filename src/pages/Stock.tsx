import { useState } from "react";
import Layout from "@/components/Layout";
import { db } from "@/lib/db";
import { showSuccess, showError } from "@/lib/toast";
import { useLiveQuery } from "dexie-react-hooks";
import { Search } from "lucide-react";

export default function Stock() {
  const products = useLiveQuery(() => db.products.toArray(), []) || [];
  const [search, setSearch] = useState("");
  const [qtyMap, setQtyMap] = useState<Record<number, string>>({});

  const filtered = search.trim()
    ? products.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    : products;

  const getQty = (id: number) => parseInt(qtyMap[id] || "1") || 1;

  const updateStock = async (id: number, action: "add" | "subtract") => {
    const prod = products.find((p) => p.id === id);
    if (!prod) return;
    const qty = getQty(id);
    if (qty <= 0) return showError("Enter a valid quantity");

    let newStock = prod.stock || 0;
    if (action === "add") {
      newStock += qty;
    } else {
      newStock -= qty;
      if (newStock < 0) return showError("Stock cannot go below 0");
    }

    await db.products.update(id, { stock: newStock });
    showSuccess(`${prod.name} stock → ${newStock}`);
  };

  const highlightMatch = (text: string) => {
    if (!search.trim()) return text;
    const re = new RegExp(`(${search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
    const parts = text.split(re);
    return parts.map((part, i) =>
      re.test(part) ? <mark key={i} className="bg-warning/30 rounded px-0.5">{part}</mark> : part
    );
  };

  return (
    <Layout>
      <h2 className="text-2xl font-bold mb-4">Stock Management</h2>

      <div className="bg-card rounded-lg shadow p-6">
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <input
            className="w-full p-3 pl-10 border-2 border-input rounded-lg bg-background text-base focus:border-ring transition outline-none"
            placeholder="Search product by name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {search.trim() && (
          <p className="text-sm text-muted-foreground mb-2">Showing {filtered.length} of {products.length} products</p>
        )}

        <table className="w-full">
          <thead>
            <tr className="bg-accent">
              <th className="p-3 text-left">Product Name</th>
              <th className="p-3 text-left">Current Stock</th>
              <th className="p-3 text-left">Qty</th>
              <th className="p-3 text-left">Action</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-b border-border">
                <td className="p-3">{highlightMatch(p.name)}</td>
                <td className="p-3 font-bold">{p.stock || 0}</td>
                <td className="p-3">
                  <input
                    className="w-20 p-1 border border-input rounded bg-background text-center"
                    type="number" min="1"
                    value={qtyMap[p.id!] || "1"}
                    onChange={(e) => setQtyMap((m) => ({ ...m, [p.id!]: e.target.value }))}
                  />
                </td>
                <td className="p-3 flex gap-2">
                  <button onClick={() => updateStock(p.id!, "add")} className="bg-primary text-primary-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">+ Add</button>
                  <button onClick={() => updateStock(p.id!, "subtract")} className="bg-destructive text-destructive-foreground px-3 py-1 rounded text-sm font-bold hover:opacity-90">- Remove</button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No products found</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </Layout>
  );
}
