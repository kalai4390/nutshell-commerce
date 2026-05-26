import OrdersClient from "@/components/farmer/OrdersClient";

export default function Page() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-cashew-800">Orders</h1>
      <OrdersClient />
    </>
  );
}
