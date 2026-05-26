import Link from "next/link";

const TABS = [
  { href: "/farmer", label: "Overview" },
  { href: "/farmer/inventory", label: "Inventory" },
  { href: "/farmer/orders", label: "Orders" },
  { href: "/farmer/shipments", label: "Shipments" },
  { href: "/farmer/logs", label: "Logs" },
];

export default function FarmerTabs() {
  return (
    <nav className="border-b border-cashew-100 bg-white">
      <div className="mx-auto flex max-w-6xl gap-1 px-6">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="px-4 py-3 text-sm text-cashew-700 hover:bg-cashew-50"
          >
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
