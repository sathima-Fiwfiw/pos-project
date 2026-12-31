import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  ChevronDown,
  ChevronUp,
  History,
  Square,
  SquareCheckBig,
  Undo2,
} from "lucide-react-native";
import { Dialog, DialogActions, DialogTitle } from "./dialog";
import { tableLabel, type BoardTicket } from "./kitchen";
import { agoText, atTable, leftOf, ticketTables } from "./kitchen-board";
import { colors, radii, spacing, touch, typeSize } from "./theme/tokens";
import { Btn, Qty, T, row, spread, useTheme, useWorkspace } from "./ui";

const clock = (time: string) =>
  new Date(time).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

type Lines = Record<number, number>;
const NONE = { id: "", lines: {} as Lines };

function Bill({
  ticket,
  now,
  lines,
  setMissing,
}: {
  ticket: BoardTicket;
  now: number;
  /** How many are missing, by line. */
  lines: Lines;
  setMissing: (index: number, qty: number) => void;
}) {
  const c = useTheme();
  const picked = Object.keys(lines).length > 0;
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: picked ? colors.primaryAction : c.line,
        borderRadius: radii.card,
        backgroundColor: c.panel,
        overflow: "hidden",
      }}
    >
      <View
        style={[
          spread,
          {
            flexWrap: "wrap",
            columnGap: spacing.md,
            rowGap: 0,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            backgroundColor: picked ? c.tint : c.bg,
          },
        ]}
      >
        <T b shrink size={typeSize.title}>
          {tableLabel(ticket.table)}
        </T>
        <T b numeric shrink size={typeSize.action}>
          เสร็จ{agoText(ticket.doneAt!, now)}
        </T>
        <View style={[row, { flexBasis: "100%", flexWrap: "wrap", rowGap: 0 }]}>
          <T numeric color={c.muted}>
            สั่ง {clock(ticket.createdAt)} · เสร็จ {clock(ticket.doneAt!)}
          </T>
          {ticket.movedFrom !== undefined && (
            <T b color={colors.noteUrgent}>
              ย้ายจาก{tableLabel(ticket.movedFrom)}
            </T>
          )}
        </View>
      </View>
      <View style={{ padding: spacing.xs }}>
        {ticket.items.map((item, index) => {
          const missing = lines[index] ?? 0;
          const cancelled = ticket.cancelled?.[index] ?? 0;
          const made = leftOf(ticket, index);
          const text = (
            <>
              <T b numeric size={typeSize.heading} color={made ? c.ink : c.muted}>
                {made || item.qty}
              </T>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T b struck={!made} size={typeSize.heading} color={made ? c.ink : c.muted}>
                  {item.name}
                </T>
                {!!item.detail && (
                  <T size={typeSize.action} color={c.muted}>
                    {item.detail}
                  </T>
                )}
                {!!item.note && (
                  <T b size={typeSize.action} color={made ? colors.noteUrgent : c.muted}>
                    {item.note}
                  </T>
                )}
                {!!cancelled && (
                  <T b numeric color={colors.noteUrgent}>
                    {made ? "ยกเลิกไป " + cancelled : "ยกเลิกแล้ว"}
                  </T>
                )}
              </View>
            </>
          );
          const Box = missing ? SquareCheckBig : Square;
          return (
            <View key={index}>
              {made ? (
                <Btn
                  plain
                  selected={!!missing}
                  label={["ขาด", made, item.name, item.detail, item.note && "หมายเหตุ " + item.note]
                    .filter(Boolean)
                    .join(" ")}
                  on={() => setMissing(index, missing ? 0 : 1)}
                  style={{
                    minHeight: touch.primaryCtaHeight,
                    justifyContent: "flex-start",
                    paddingHorizontal: spacing.sm,
                    gap: spacing.md,
                  }}
                >
                  <Box size={28} color={missing ? c.accent : c.muted} />
                  {text}
                  {!!missing && (
                    <T b size={typeSize.action} color={c.accent}>
                      ขาด{made > 1 ? " " + missing : ""}
                    </T>
                  )}
                </Btn>
              ) : (
                // Nothing was made, so there is nothing to tick.
                <View
                  style={[
                    row,
                    {
                      minHeight: touch.primaryCtaHeight,
                      paddingVertical: spacing.sm,
                      paddingLeft: spacing.sm + 28 + spacing.md,
                      paddingRight: spacing.sm,
                      gap: spacing.md,
                    },
                  ]}
                >
                  {text}
                </View>
              )}
              {!!missing && made > 1 && (
                <View style={[row, { flexWrap: "wrap", padding: spacing.sm, gap: spacing.md }]}>
                  <T b size={typeSize.action}>
                    ขาด
                  </T>
                  <Qty value={missing} max={made} set={(qty) => setMissing(index, qty)} />
                  <T numeric size={typeSize.action}>
                    จาก {made}
                  </T>
                  <Btn
                    label={"ขาดทั้งหมด " + made}
                    selected={missing === made}
                    on={() => setMissing(index, made)}
                  >
                    ทั้งหมด
                  </Btn>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Finished tickets, to check against when a table says a dish never came. */
export function KitchenHistory({
  tickets,
  now,
  busy,
  recall,
  close,
}: {
  tickets: BoardTicket[];
  now: number;
  busy: boolean;
  recall: (ticket: BoardTicket, missing: Lines) => void;
  close: () => void;
}) {
  const c = useTheme();
  const { width, height } = useWorkspace();
  // How many are missing per line, on one ticket at a time.
  const [picked, setPicked] = useState(NONE);
  const [chosen, setChosen] = useState<string | null>(null);
  const [showGone, setShowGone] = useState(false);
  const tables = ticketTables(tickets);
  // The last ticket of a table can age out while the list is open.
  const table = chosen !== null && tables.includes(chosen) ? chosen : null;
  const shown = tickets.filter((ticket) => table === null || atTable(ticket, table));
  const made = shown.filter((ticket) => ticket.items.some((_, index) => leftOf(ticket, index)));
  // Cancelled before anything was made: no use when a dish is missing.
  const gone = shown.filter((ticket) => !made.includes(ticket));
  const target = made.find((ticket) => ticket.id === picked.id);
  const count = target ? Object.keys(picked.lines).length : 0;
  const columns = width >= 900 ? 2 : 1;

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
    <Dialog close={close} maxWidth={columns > 1 ? 1040 : 720}>
      <DialogTitle title="ประวัติบิลที่ทำเสร็จ (24 ชม.)" close={close} />
      {/* Stays in reach while the bills scroll. */}
      {tables.length > 1 && (
        <View
          style={[
            row,
            {
              flexWrap: "wrap",
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderBottomWidth: 1,
              borderColor: c.divider,
            },
          ]}
        >
          {[null, ...tables].map((name) => (
            <Btn
              key={name ?? "all"}
              label={name === null ? "ทุกโต๊ะ" : tableLabel(name)}
              selected={name === table}
              on={() => choose(name)}
              style={{ minWidth: 52, minHeight: 48, paddingHorizontal: spacing.lg }}
            >
              <T b size={typeSize.heading} color={name === table ? c.accent : c.ink}>
                {name === null ? "ทุกโต๊ะ" : /^\d/.test(name) ? name : tableLabel(name)}
              </T>
            </Btn>
          ))}
        </View>
      )}
      {/* One height whatever is chosen, so the table buttons stay put. */}
      <ScrollView
        style={{ height: height * 0.7, flexGrow: 0, flexShrink: 1, backgroundColor: c.panel }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, flexGrow: 1 }}
      >
        {!made.length && (
          <View
            style={{
              flexGrow: 1,
              minHeight: 160,
              alignItems: "center",
              justifyContent: "center",
              gap: spacing.sm,
            }}
          >
            <History size={48} color={c.muted} />
            <T b center size={typeSize.heading}>
              ยังไม่มีบิลที่ทำเสร็จ
            </T>
          </View>
        )}
        <View style={{ flexDirection: "row", gap: spacing.md, alignItems: "flex-start" }}>
          {Array.from({ length: columns }, (_, column) => (
            <View key={column} style={{ flex: 1, minWidth: 0, gap: spacing.md }}>
              {made
                .filter((_ticket, index) => index % columns === column)
                .map((ticket) => (
                  <Bill
                    key={ticket.id}
                    ticket={ticket}
                    now={now}
                    lines={picked.id === ticket.id ? picked.lines : NONE.lines}
                    setMissing={(index, qty) => setMissing(ticket.id, index, qty)}
                  />
                ))}
            </View>
          ))}
        </View>
        {!!gone.length && (
          <View style={{ borderTopWidth: 1, borderColor: c.divider, paddingTop: spacing.xs }}>
            <Btn
              plain
              label={(showGone ? "ซ่อน" : "ดู") + "ใบที่ยกเลิกทั้งใบ"}
              on={() => setShowGone(!showGone)}
              style={{ justifyContent: "space-between", paddingHorizontal: spacing.sm }}
            >
              <T b numeric size={typeSize.action} color={c.muted}>
                ยกเลิกทั้งใบ {gone.length} ใบ
              </T>
              {showGone ? (
                <ChevronUp size={22} color={c.muted} />
              ) : (
                <ChevronDown size={22} color={c.muted} />
              )}
            </Btn>
            {showGone &&
              gone.map((ticket) => (
                <View
                  key={ticket.id}
                  style={[row, { alignItems: "flex-start", padding: spacing.sm, gap: spacing.md }]}
                >
                  <T numeric color={c.muted} size={typeSize.action}>
                    {clock(ticket.createdAt)}
                  </T>
                  <T flex color={c.muted} size={typeSize.action}>
                    {tableLabel(ticket.table)} ·{" "}
                    {ticket.items.map((item) => item.name + " ×" + item.qty).join(", ")}
                  </T>
                </View>
              ))}
          </View>
        )}
      </ScrollView>
      {/* There from the start, so picking a dish does not move the list. */}
      {!!made.length && (
        <DialogActions>
          {target && count ? (
            <>
              <Btn on={() => setPicked(NONE)} style={{ minHeight: touch.primaryCtaHeight }}>
                ล้างที่เลือก
              </Btn>
              <Btn
                active
                label={"นำกลับมาทำ " + tableLabel(target.table)}
                disabled={busy}
                on={() => recall(target, picked.lines)}
                style={{ flex: 1, minHeight: touch.primaryCtaHeight, gap: spacing.sm }}
              >
                <Undo2 size={20} color={colors.surface} />
                <T b shrink center size={typeSize.heading} color={colors.surface}>
                  นำกลับมาทำ · {tableLabel(target.table)} · {count} รายการ
                </T>
              </Btn>
            </>
          ) : (
            <View style={{ flex: 1, minHeight: touch.primaryCtaHeight, justifyContent: "center" }}>
              <T center size={typeSize.action} color={c.muted}>
                ลูกค้าได้ไม่ครบ? แตะจานที่ขาด แล้วนำกลับมาทำ
              </T>
            </View>
          )}
        </DialogActions>
      )}
    </Dialog>
  );
}
