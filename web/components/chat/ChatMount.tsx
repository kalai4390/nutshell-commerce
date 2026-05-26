import ChatPanel from "@/components/chat/ChatPanel";
import { getCurrentUser } from "@/lib/auth/server";

export default async function ChatMount() {
  const user = await getCurrentUser();
  const role = (user?.role ?? "guest") as "guest" | "customer" | "farmer";
  return <ChatPanel role={role} />;
}
