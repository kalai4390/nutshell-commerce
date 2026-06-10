import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { streamChat, type ChatEvent } from "../../src/api/chat";
import { Screen } from "../../src/components/Screen";
import { Button } from "../../src/components/Button";
import { colors, font, radii, space } from "../../src/theme";

type Msg =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string; pending?: boolean }
  | { kind: "status"; text: string }
  | { kind: "error"; text: string };

export default function ChatScreen() {
  const [messages, setMessages] = useState<Msg[]>([
    {
      kind: "assistant",
      text: "Hi! Ask me anything about our cashews — flavours, grades, orders, or shipping.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<Msg>>(null);
  const sessionId = useRef<string | undefined>(undefined);

  useEffect(() => {
    const t = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [messages.length]);

  const send = async () => {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    setBusy(true);
    setMessages((m) => [
      ...m,
      { kind: "user", text },
      { kind: "assistant", text: "", pending: true },
    ]);
    try {
      for await (const evt of streamChat(text, { sessionId: sessionId.current })) {
        applyEvent(evt, setMessages, sessionId);
      }
    } catch (e) {
      setMessages((m) => [
        ...m.filter((x) => !(x.kind === "assistant" && x.pending)),
        { kind: "error", text: "Connection lost. Please try again." },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={80}
      >
        <FlatList<Msg>
          ref={listRef}
          data={messages}
          keyExtractor={(_, i) => String(i)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <Bubble msg={item} />}
        />
        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Ask about flavours, orders…"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            editable={!busy}
            onSubmitEditing={send}
            returnKeyType="send"
          />
          <Button label="Send" onPress={send} disabled={!draft.trim()} loading={busy} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function applyEvent(
  evt: ChatEvent,
  setMessages: (fn: (prev: Msg[]) => Msg[]) => void,
  sessionRef: { current: string | undefined },
) {
  switch (evt.type) {
    case "ack":
      sessionRef.current = evt.session_id;
      return;
    case "status":
      setMessages((m) => replacePending(m, (p) => ({ ...p, text: p.text || `…${evt.phase}` })));
      return;
    case "tool":
      // Customers don't need to see raw tool chatter.
      return;
    case "token":
      setMessages((m) =>
        replacePending(m, (p) => ({ ...p, text: stripStatus(p.text) + evt.text })),
      );
      return;
    case "replace":
      setMessages((m) => replacePending(m, (p) => ({ ...p, text: evt.text })));
      return;
    case "refusal":
      setMessages((m) =>
        replacePending(m, () => ({
          kind: "assistant",
          text: "I can't help with that. Try asking about our cashews or your orders.",
        })),
      );
      return;
    case "error":
      setMessages((m) => [
        ...m.filter((x) => !(x.kind === "assistant" && x.pending)),
        { kind: "error", text: evt.message || "Something went wrong." },
      ]);
      return;
    case "done":
      setMessages((m) => replacePending(m, (p) => ({ ...p, pending: false })));
      return;
  }
}

function replacePending(
  msgs: Msg[],
  fn: (p: Msg & { kind: "assistant" }) => Msg,
): Msg[] {
  const out = [...msgs];
  for (let i = out.length - 1; i >= 0; i--) {
    const m = out[i];
    if (m.kind === "assistant" && m.pending) {
      out[i] = fn(m as Msg & { kind: "assistant" });
      return out;
    }
  }
  return out;
}

function stripStatus(text: string): string {
  return text.startsWith("…") ? "" : text;
}

function Bubble({ msg }: { msg: Msg }) {
  const isUser = msg.kind === "user";
  const isErr = msg.kind === "error";
  return (
    <View
      style={[
        styles.bubble,
        isUser ? styles.bubbleUser : styles.bubbleBot,
        isErr && styles.bubbleErr,
      ]}
    >
      <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>{msg.text || "…"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm },
  bubble: {
    maxWidth: "85%",
    padding: space.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleBot: { backgroundColor: colors.card, alignSelf: "flex-start" },
  bubbleUser: {
    backgroundColor: colors.primary,
    alignSelf: "flex-end",
    borderColor: colors.primary,
  },
  bubbleErr: { backgroundColor: "#fde7e7", borderColor: colors.danger, alignSelf: "center" },
  bubbleText: { color: colors.text, fontSize: 15 },
  bubbleTextUser: { color: colors.primaryFg, fontWeight: font.weight.medium },
  composer: {
    flexDirection: "row",
    gap: space.sm,
    padding: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: space.md,
    backgroundColor: colors.bg,
    color: colors.text,
    borderRadius: radii.md,
    borderColor: colors.border,
    borderWidth: 1,
  },
});
