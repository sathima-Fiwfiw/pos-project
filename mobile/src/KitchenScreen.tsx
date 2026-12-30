import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { Check, LogOut, Undo2 } from "lucide-react-native";
import { API_BASE } from "./api";
import { tableLabel, updateTicket, type KitchenTicket } from "./kitchen";
import { SignOutDialog } from "./Login";
import { signOut } from "./session";
import { colors, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, T, Theme, box, light, row, spread } from "./ui";
import { useTickets } from "./useTickets";

const minutesSince = (time: string, now: number) =>
  Math.max(0, Math.floor((now - Date.parse(time)) / 60000));

export function KitchenScreen() {
  const c = light;
  const { tickets, offline, reload } = useTickets();
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState("");
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  const waiting = tickets.filter((ticket) => !ticket.doneAt);
  // The latest one marked done can be taken back until it is served.
  const lastDone = tickets
    .filter((ticket) => ticket.doneAt)
    .sort((a, b) => Date.parse(b.doneAt!) - Date.parse(a.doneAt!))[0];

  async function mark(ticket: KitchenTicket, done: boolean) {
    setBusy(ticket.id);
    try {
      await updateTicket(ticket.id, { done });
      await reload();
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy("");
    }
  }

  return (
    <Theme.Provider value={c}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={[spread, { padding: spacing.lg, flexWrap: "wrap", gap: spacing.sm }]}>
          <T b size={typeSize.title}>
            ครัว · รอทำ {waiting.length}
          </T>
          <View style={[row, { gap: spacing.sm }]}>
            {lastDone && (
              <Btn
                label="ย้อนกลับใบล่าสุด"
                disabled={!!busy}
                on={() => void mark(lastDone, false)}
                style={{ gap: spacing.xs }}
              >
                <Undo2 size={20} color={c.ink} />
                <T b>ย้อน {tableLabel(lastDone.table)}</T>
              </Btn>
            )}
            <Btn
              label="ออกจากระบบ"
              on={() => setLeaving(true)}
              style={{ width: touch.minSize, paddingHorizontal: 0 }}
            >
              <LogOut size={20} color={c.ink} />
            </Btn>
          </View>
        </View>
        {(offline || failed) && (
          <View style={{ paddingHorizontal: spacing.lg }}>
            <T b color={c.danger}>
              เชื่อมต่อไม่ได้ ใบสั่งอาจไม่ใช่ล่าสุด
            </T>
          </View>
        )}
        <ScrollView
          contentContainerStyle={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "flex-start",
            gap: spacing.lg,
            padding: spacing.lg,
          }}
        >
          {!waiting.length && !offline && <T color={c.muted}>ยังไม่มีรายการรอทำ</T>}
          {waiting.map((ticket) => (
            <View
              key={ticket.id}
              style={[box, { width: 300, maxWidth: "100%", backgroundColor: c.panel, borderColor: c.line }]}
            >
              <View style={spread}>
                <T b size={typeSize.title}>
                  {tableLabel(ticket.table)}
                </T>
                <T color={minutesSince(ticket.createdAt, now) >= 10 ? c.danger : c.muted}>
                  {minutesSince(ticket.createdAt, now)} นาที
                </T>
              </View>
              {ticket.items.map((item, index) => (
                <View key={index}>
                  <T b size={typeSize.heading}>
                    {item.qty} × {item.name}
                  </T>
                  {!!item.detail && <T color={c.muted}>{item.detail}</T>}
                  {!!item.note && <T color={c.accent}>หมายเหตุ: {item.note}</T>}
                </View>
              ))}
              <Btn
                active
                label={"เสร็จแล้ว " + tableLabel(ticket.table)}
                disabled={busy === ticket.id}
                on={() => void mark(ticket, true)}
                style={{ gap: spacing.sm }}
              >
                <Check size={20} color={colors.surface} />
                <T b color={colors.surface}>
                  เสร็จแล้ว
                </T>
              </Btn>
            </View>
          ))}
        </ScrollView>
        {leaving && (
          <SignOutDialog confirm={() => void signOut(API_BASE)} close={() => setLeaving(false)} />
        )}
      </View>
    </Theme.Provider>
  );
}
