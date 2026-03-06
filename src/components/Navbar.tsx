import { NavLink as RouterNavLink } from "react-router-dom";

const navItems = [
  { to: "/", label: "Make Bill" },
  { to: "/lastpauti", label: "LastPauti" },
  { to: "/stock", label: "Stock" },
  { to: "/viewbills", label: "View Bills" },
  { to: "/addproduct", label: "Add Product" },
];

export default function Navbar() {
  return (
    <header className="bg-navbar text-navbar-foreground p-4 flex justify-between items-center">
      <div className="text-xl font-bold tracking-widest">BEST TRUNK HOUSE</div>
      <nav className="flex gap-1">
        {navItems.map((item) => (
          <RouterNavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `px-3 py-1 font-bold text-sm transition-all ${
                isActive
                  ? "border-b-[3px] border-navbar-foreground"
                  : "border-b-[3px] border-transparent hover:border-navbar-foreground/50"
              }`
            }
          >
            {item.label}
          </RouterNavLink>
        ))}
      </nav>
    </header>
  );
}
