import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Check, Square, SquareCheckBig, Undo2 } from "lucide-react-native";
import { Dialog, DialogTitle } from "./dialog";
import { tableLabel, type BoardTicket } from "./kitchen";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, Qty, T, row, spread, useTheme } from "./ui";

const clock = (time: string) =>
  new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

const NONE = { id: "", lines: {} };

/** Finished tickets, to check against when a table says a dish never came. */
export function KitchenHistory({
  tickets,
  busy,
  recall,
  close,
}: {
  tickets: BoardTicket[];
  busy: boolean;
  recall: (ticket: BoardTicket, missing: Record<number, number>) => void;
  close: () => void;
}) {
  const c = useTheme();
  // How many are missing per line, on one ticket at a time.
  const [picked, setPicked] = useState<{ id: string; lines: Record<number, number> }>(NONE);
  const [chosen, setChosen] = useState<string | null>(null);
  const tables = [...new Set(tickets.map((ticket) => ticket.table))].sort((a, b) =>
    a.localeCompare(b, "th", { numeric: true }),
  );
  // The last ticket of a table can age out while the list is open.
  const table = chosen !== null && tables.includes(chosen) ? chosen : null;
  const shown = tickets.filter((ticket) => table === null || ticket.table === table);

  /** Zero takes the line off again. */
  function setMissing(id: string, index: number, qty: number) {
    const { [index]: _old, ...others } = picked.id === id ? picked.lines : {};
    setPicked({ id, lines: qty ? { ...others, [index]: qty } : others });
  }

  function choose(next: string | null) {
    setChosen(next);
    setPicked(NONE);
  }

  return (
    <Dialog close={close} maxWidth={720}>
      <DialogTitle title="ประวัติบิลที่ทำเสร็จ (24 ชม.)" close={close} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <T size={typeSize.action} color={c.muted}>
          {tickets.length ? "อาหารไม่ครบ? แตะจานที่ขาด แล้วนำกลับมาทำ" : "ยังไม่มีบิลที่ทำเสร็จ"}
        </T>
        {tables.length > 1 && (
          <View style={[row, { flexWrap: "wrap" }]}>
            {[null, ...tables].map((name) => (
              <Btn
                key={name ?? "all"}
                selected={name === table}
                on={() => choose(name)}
                style={{ paddingHorizontal: spacing.lg }}
              >
                {name === null ? "ทั้งหมด" : tableLabel(name)}
              </Btn>
            ))}
          </View>
        )}
        {shown.map((ticket) => {
          const lines: Record<number, number> = picked.id === ticket.id ? picked.lines : {};
          const count = Object.keys(lines).length;
          const label = tableLabel(ticket.table);
          return (
            <View
              key={ticket.id}
              style={{
                borderWidth: 1,
                borderColor: count ? colors.primaryAction : c.line,
                borderRadius: radii.card,
                padding: spacing.md,
                gap: spacing.xs,
              }}
            >
              <View style={[spread, { flexWrap: "wrap" }]}>
                <T b shrink size={typeSize.title}>
                  {label}
                </T>
                <View style={[row, { gap: spacing.xs, flexShrink: 1 }]}>
                  <Check size={18} color={c.good} />
                  <T numeric shrink size={typeSize.action} color={c.muted}>
                    สั่ง {clock(ticket.createdAt)} · เสร็จ {clock(ticket.doneAt!)}
                  </T>
                </View>
              </View>
              {ticket.items.map((item, index) => {
                const missing = lines[index] ?? 0;
                const cancelled = ticket.cancelled?.[index] ?? 0;
                const made = item.qty - cancelled;
                const Box = missing ? SquareCheckBig : Square;
                return (
                  <View key={index}>
                    <Btn
                      plain
                      selected={!!missing}
                      disabled={!made}
                      label={[
                        made ? "ขาด" : "ยกเลิกแล้ว",
                        made || item.qty,
                        item.name,
                        item.detail,
                        item.note && "หมายเหตุ " + item.note,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      on={() => setMissing(ticket.id, index, missing ? 0 : 1)}
                      style={{ justifyContent: "flex-start", gap: spacing.md }}
                    >
                      <Box size={24} color={missing ? c.accent : c.muted} />
                      <T b numeric size={typeSize.heading}>
                        {made || item.qty}
                      </T>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <T b size={typeSize.heading}>
                          {item.name}
                        </T>
                        {!!cancelled && (
                          <T b numeric size={typeSize.action} color={colors.noteUrgent}>
                            ยกเลิก {cancelled}
                          </T>
                        )}
                        {!!item.detail && <T size={typeSize.action}>{item.detail}</T>}
                        {!!item.note && (
                          <T b size={typeSize.action} color={colors.noteUrgent}>
                            {item.note}
                          </T>
                        )}
                      </View>
                    </Btn>
                    {!!missing && made > 1 && (
                      <View
                        style={[row, { flexWrap: "wrap", padding: spacing.sm, gap: spacing.md }]}
                      >
                        <T b size={typeSize.action}>
                          ขาด
                        </T>
                        <Qty
                          value={missing}
                          max={made}
                          set={(qty) => setMissing(ticket.id, index, qty)}
                        />
                        <T numeric size={typeSize.action}>
                          จาก {made}
                        </T>
                        <Btn
                          label={"ขาดทั้งหมด " + made}
                          selected={missing === made}
                          on={() => setMissing(ticket.id, index, made)}
                        >
                          ทั้งหมด
                        </Btn>
                      </View>
                    )}
                  </View>
                );
              })}
              {!!count && (
                <Btn
                  active
                  label={"นำกลับมาทำ " + label}
                  disabled={busy}
                  on={() => recall(ticket, lines)}
                  style={{ minHeight: touch.primaryCtaHeight, gap: spacing.sm }}
                >
                  <Undo2 size={20} color={colors.surface} />
                  <T b size={typeSize.action} color={colors.surface}>
                    นำกลับมาทำ {count} รายการ
                  </T>
                </Btn>
              )}
            </View>
          );
        })}
      </ScrollView>
    </Dialog>
  );
}
