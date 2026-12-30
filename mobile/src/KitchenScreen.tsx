import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";
import {
  Bell,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Hourglass,
  LogOut,
  MessageSquareWarning,
  TriangleAlert,
  Undo2,
  WifiOff,
} from "lucide-react-native";
import { API_BASE } from "./api";
import { tableLabel, updateTicket, type KitchenItem, type KitchenTicket } from "./kitchen";
import {
  dishTotals,
  keepStruck,
  minutesSince,
  packTickets,
  strikeKey,
  waitLevel,
} from "./kitchen-board";
import { SignOutDialog } from "./Login";
import { signOut } from "./session";
import { colors, radii, shadows, spacing, touch, typeSize } from "./theme/tokens";
import { bold, Btn, T, Theme, light, row, spread } from "./ui";
import { useTickets } from "./useTickets";

const c = light;
const GAP = spacing.md;
const TICKET_MIN_WIDTH = 264;
// One long name must not push every other dish off the line of totals.
const TOTAL_MAX_WIDTH = 240;
const STRUCK_KEY = "pos.kitchen.struck";
// A finished ticket keeps its place this long after the last tap, so several
// can be finished in a row without the buttons moving in between.
const HOLD_MS = 1200;
const MOVE_MS = 200;
// Taps this soon after a ticket moved were aimed at what was there before.
const SETTLE_MS = 400;
const ease = cubicBezier(0.23, 1, 0.32, 1);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Each state has its own icon and wording, not only its own color.
const waitLooks = {
  new: { word: "ใหม่", Icon: Bell, fill: colors.navbar, ink: colors.textOnDark },
  calm: { word: "รอ", Icon: Clock, fill: colors.borderLight, ink: colors.textPrimary },
  slow: { word: "เริ่มนาน", Icon: Hourglass, fill: colors.primaryBorder, ink: colors.textStrong },
  late: { word: "ช้าแล้ว", Icon: TriangleAlert, fill: colors.danger, ink: colors.textOnDark },
};
const finishedLook = {
  word: "เสร็จแล้ว",
  Icon: Check,
  fill: colors.successSoft,
  ink: colors.successText,
};

function Dish({
  item,
  struck,
  first,
  disabled,
  toggle,
}: {
  item: KitchenItem;
  struck: boolean;
  first: boolean;
  disabled: boolean;
  toggle: () => void;
}) {
  const many = item.qty > 1 && !struck;
  const ink = struck ? c.muted : colors.textStrong;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        struck ? "ทำแล้ว" : "ขีดออก",
        item.qty,
        item.name,
        item.detail,
        item.note && "หมายเหตุ " + item.note,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled}
      onPress={toggle}
      style={({ pressed }) => ({
        minHeight: touch.minSize,
        paddingTop: spacing.sm,
        paddingBottom: item.note ? 0 : spacing.sm,
        gap: spacing.xs,
        borderTopWidth: first ? 0 : 1,
        borderColor: c.divider,
        backgroundColor: pressed ? c.tint : struck ? c.bg : c.panel,
      })}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.sm }}>
        <View
          style={{
            alignSelf: "flex-start",
            minWidth: touch.minSize,
            alignItems: "center",
            paddingHorizontal: spacing.xs,
            borderRadius: radii.sm,
            // More than one is the easiest thing to miss, so it is the darkest.
            backgroundColor: many ? colors.navbar : "transparent",
          }}
        >
          <T b numeric struck={struck} size={typeSize.amount} color={many ? colors.textOnDark : ink}>
            {item.qty}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T b struck={struck} size={typeSize.screen} color={ink}>
            {item.name}
          </T>
          {!!item.detail && (
            <T b struck={struck} size={typeSize.heading} color={struck ? c.muted : c.ink}>
              {item.detail}
            </T>
          )}
        </View>
      </View>
      {!!item.note && (
        // Marked like a highlighter pen; no waiting state uses this yellow.
        <View
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            backgroundColor: struck ? "transparent" : colors.wonton,
          }}
        >
          <MessageSquareWarning size={24} color={ink} />
          <T b flex struck={struck} size={typeSize.title} color={ink}>
            {item.note}
          </T>
        </View>
      )}
    </Pressable>
  );
}

function Ticket({
  ticket,
  position,
  minutes,
  struck,
  finished,
  width,
  x,
  y,
  moving,
  measured,
  strike,
  done,
}: {
  ticket: KitchenTicket;
  position: number;
  minutes: number;
  struck: string[];
  finished: boolean;
  width: number;
  x: number;
  y: number;
  moving: boolean;
  measured: (height: number) => void;
  strike: (index: number) => void;
  done: () => void;
}) {
  const reduce = useReducedMotion();
  const movedAt = useRef(0);
  useEffect(() => {
    movedAt.current = Date.now();
  }, [x, y]);
  const settled = (act: () => void) => () => {
    if (Date.now() - movedAt.current > SETTLE_MS) act();
  };
  const table = tableLabel(ticket.table);
  const level = waitLevel(minutes);
  const look = finished ? finishedLook : waitLooks[level];
  const allStruck = ticket.items.every((_, index) =>
    struck.includes(strikeKey(ticket.id, index)),
  );
  // Only the ticket to finish next gets the loud button.
  const loud = !finished && (position === 1 || allStruck);
  return (
    <Animated.View
      onLayout={(event) => measured(event.nativeEvent.layout.height)}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width,
        transform: [{ translateX: x }, { translateY: y }],
        transitionProperty: "transform",
        transitionDuration: moving && !reduce ? MOVE_MS : 0,
        transitionTimingFunction: ease,
      }}
    >
      <Animated.View
        style={[
          {
            overflow: "hidden",
            borderRadius: radii.sm,
            borderWidth: 1,
            borderColor: c.line,
            backgroundColor: c.panel,
          },
          shadows.card,
          !reduce && {
            animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
            animationDuration: 260,
            animationTimingFunction: ease,
          },
        ]}
      >
        <View
          style={[
            spread,
            {
              minHeight: 64,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
              backgroundColor: look.fill,
            },
          ]}
        >
          <T b flex color={look.ink} size={table.length > 8 ? typeSize.screen : typeSize.large}>
            {table}
          </T>
          <View style={{ alignItems: "flex-end" }}>
            <View style={[row, { gap: spacing.xs }]}>
              <look.Icon size={20} color={look.ink} />
              <T b numeric color={look.ink} size={typeSize.title}>
                {finished || level === "new" ? look.word : minutes + " นาที"}
              </T>
            </View>
            {!finished && (
              <T b numeric color={look.ink} size={typeSize.label}>
                {level === "new" ? "" : look.word + " · "}คิว {position}
              </T>
            )}
          </View>
        </View>
        <View style={{ opacity: finished ? 0.4 : 1 }}>
          {ticket.items.map((item, index) => (
            <Dish
              key={index}
              item={item}
              first={!index}
              struck={struck.includes(strikeKey(ticket.id, index))}
              disabled={finished}
              toggle={settled(() => strike(index))}
            />
          ))}
        </View>
        <Btn
          active={loud}
          label={"เสร็จแล้ว " + table}
          disabled={finished}
          on={settled(done)}
          style={{
            minHeight: 56,
            gap: spacing.sm,
            borderRadius: 0,
            borderWidth: 0,
            borderTopWidth: loud ? 0 : 1,
            borderStyle: "dashed",
          }}
        >
          <Check size={24} color={loud ? colors.surface : c.ink} />
          <T b color={loud ? colors.surface : c.ink} size={typeSize.title}>
            เสร็จแล้ว
          </T>
        </Btn>
      </Animated.View>
    </Animated.View>
  );
}

/** One line of what is left to make, so a batch can be cooked in one go. */
function Totals({ tickets, struck }: { tickets: KitchenTicket[]; struck: string[] }) {
  const [open, setOpen] = useState(false);
  const totals = dishTotals(tickets, struck);
  const count = totals.reduce((sum, dish) => sum + dish.qty, 0);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View
      style={{
        flexDirection: "row",
        gap: spacing.lg,
        paddingHorizontal: GAP,
        paddingBottom: spacing.sm,
      }}
    >
      <Btn
        plain
        label={"ต้องทำทั้งหมด " + (open ? "ย่อ" : "ดูทุกเมนู")}
        on={() => setOpen(!open)}
        style={{ alignSelf: "flex-start", paddingHorizontal: spacing.xs, paddingVertical: 0 }}
      >
        <View>
          <T b size={typeSize.action}>
            ต้องทำทั้งหมด
          </T>
          <T b numeric color={c.muted} size={typeSize.label}>
            {count} จาน · {totals.length} เมนู
          </T>
        </View>
        <Chevron size={24} color={c.ink} />
      </Btn>
      {/* Closed, it shows only the dishes that fit whole on one line. */}
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap: spacing.xxl,
          height: open ? undefined : touch.minSize,
          overflow: "hidden",
        }}
      >
        {totals.map((dish) => (
          <View
            key={dish.name}
            style={[row, { height: touch.minSize, maxWidth: open ? "100%" : TOTAL_MAX_WIDTH }]}
          >
            <T b numeric size={typeSize.amount}>
              {dish.qty}
            </T>
            <Text
              numberOfLines={1}
              style={{
                flexShrink: 1,
                fontFamily: bold,
                fontSize: typeSize.heading,
                lineHeight: Math.ceil(typeSize.heading * 1.4),
                color: c.ink,
              }}
            >
              {dish.name}
            </Text>
          </View>
        ))}
        {!totals.length && (
          <View style={[row, { height: touch.minSize }]}>
            <Check size={24} color={c.good} />
            <T b color={c.good} size={typeSize.heading}>
              ทำครบทุกจานแล้ว
            </T>
          </View>
        )}
      </View>
    </View>
  );
}

export function KitchenScreen() {
  const { tickets, offline, reload } = useTickets();
  const [now, setNow] = useState(() => Date.now());
  const [undoing, setUndoing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Finished here a moment ago and still holding their place.
  const [held, setHeld] = useState<string[]>([]);
  const [moving, setMoving] = useState(false);
  const taps = useRef(0);
  const [struck, setStruck] = useState<string[]>([]);
  // The hook replaces this first list once the server answers.
  const [unloaded] = useState(() => tickets);
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    // Kept on the tablet, so a reload in the middle of cooking loses nothing.
    AsyncStorage.getItem(STRUCK_KEY)
      .then((raw) => raw && setStruck(JSON.parse(raw) as string[]))
      .catch(() => undefined);
  }, []);

  const shown = tickets
    .filter((ticket) => !ticket.doneAt || held.includes(ticket.id))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const waiting = shown.filter((ticket) => !held.includes(ticket.id));
  const level = (ticket: KitchenTicket) => waitLevel(minutesSince(ticket.createdAt, now));
  const late = waiting.filter((ticket) => level(ticket) === "late").length;
  const fresh = waiting.filter((ticket) => level(ticket) === "new");

  const inner = measured || windowWidth - GAP * 2;
  const columns = Math.max(
    1,
    Math.floor((inner + GAP) / (TICKET_MIN_WIDTH * Math.max(1, fontScale) + GAP)),
  );
  const ticketWidth = Math.floor((inner - GAP * (columns - 1)) / columns);
  const { spots, height } = packTickets(
    shown.map((ticket) => heights[ticket.id] ?? 0),
    columns,
    GAP,
  );
  // The latest one marked done can be taken back for a while.
  const lastDone = tickets
    .filter((ticket) => ticket.doneAt)
    .sort((a, b) => Date.parse(b.doneAt!) - Date.parse(a.doneAt!))[0];

  // Lets the tickets slide to their new places, for this change only.
  function slide() {
    setMoving(true);
    setTimeout(() => setMoving(false), MOVE_MS + 100);
  }

  async function finish(ticket: KitchenTicket) {
    taps.current += 1;
    setHeld((ids) => [...ids, ticket.id]);
    try {
      await updateTicket(ticket.id, { done: true });
      setFailed(false);
      await reload();
      let seen: number;
      do {
        seen = taps.current;
        await sleep(HOLD_MS);
      } while (seen !== taps.current);
      slide();
    } catch {
      setFailed(true);
    } finally {
      setHeld((ids) => ids.filter((id) => id !== ticket.id));
    }
  }

  async function undo(ticket: KitchenTicket) {
    setUndoing(true);
    try {
      await updateTicket(ticket.id, { done: false });
      setFailed(false);
      slide();
      await reload();
      setHeld((ids) => ids.filter((id) => id !== ticket.id));
    } catch {
      setFailed(true);
    } finally {
      setUndoing(false);
    }
  }

  function strike(ticket: KitchenTicket, index: number) {
    const key = strikeKey(ticket.id, index);
    const next = struck.includes(key)
      ? struck.filter((other) => other !== key)
      : [...keepStruck(struck, tickets), key];
    setStruck(next);
    AsyncStorage.setItem(STRUCK_KEY, JSON.stringify(next)).catch(() => undefined);
  }

  function showNewest() {
    const index = shown.indexOf(fresh[0]);
    scroller.current?.scrollTo({ y: spots[index]?.top ?? 0, animated: true });
  }

  return (
    <Theme.Provider value={c}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={{ backgroundColor: c.panel, borderBottomWidth: 1, borderColor: c.line }}>
          <View
            style={[
              spread,
              { flexWrap: "wrap", paddingHorizontal: GAP, paddingVertical: spacing.sm },
            ]}
          >
            <View style={[row, { flexWrap: "wrap", columnGap: spacing.lg, flexShrink: 1 }]}>
              <T b numeric size={typeSize.amount}>
                ครัว · รอทำ {waiting.length}
              </T>
              {!!late && (
                <View style={[row, { gap: spacing.xs }]}>
                  <TriangleAlert size={24} color={c.danger} />
                  <T b numeric color={c.danger} size={typeSize.title}>
                    ช้าแล้ว {late} ใบ
                  </T>
                </View>
              )}
              {!!fresh.length && (
                <Btn
                  label={"ดูใบใหม่ " + fresh.length + " ใบ"}
                  on={showNewest}
                  style={{ gap: spacing.xs, backgroundColor: colors.navbar }}
                >
                  <Bell size={20} color={colors.textOnDark} />
                  <T b numeric color={colors.textOnDark} size={typeSize.heading}>
                    ใหม่ {fresh.length}
                  </T>
                </Btn>
              )}
            </View>
            <View style={[row, { gap: spacing.md }]}>
              {lastDone && (
                <Btn
                  label="ย้อนกลับใบล่าสุด"
                  disabled={undoing}
                  on={() => void undo(lastDone)}
                  style={{ minHeight: touch.primaryCtaHeight, maxWidth: 240, gap: spacing.sm }}
                >
                  <Undo2 size={20} color={c.ink} />
                  <T b shrink size={typeSize.action}>
                    ย้อน {tableLabel(lastDone.table)}
                  </T>
                </Btn>
              )}
              <Btn
                label="ออกจากระบบ"
                on={() => setLeaving(true)}
                style={{
                  width: touch.primaryCtaHeight,
                  minHeight: touch.primaryCtaHeight,
                  paddingHorizontal: 0,
                }}
              >
                <LogOut size={20} color={c.ink} />
              </Btn>
            </View>
          </View>
          {!!waiting.length && <Totals tickets={waiting} struck={struck} />}
        </View>
        <ScrollView ref={scroller} contentContainerStyle={{ flexGrow: 1, padding: GAP }}>
          {/* Measured inside the scroll area, so a scrollbar is already taken off. */}
          <View
            onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
            style={shown.length ? { height } : { flexGrow: 1 }}
          >
            {!shown.length && (
              <View
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: spacing.sm,
                }}
              >
                {offline ? (
                  <T b center color={c.muted} size={typeSize.screen}>
                    ยังโหลดใบสั่งไม่ได้ กำลังลองใหม่…
                  </T>
                ) : tickets === unloaded ? (
                  <T center color={c.muted} size={typeSize.heading}>
                    กำลังโหลดรายการ…
                  </T>
                ) : (
                  <>
                    <ChefHat size={72} color={c.muted} />
                    <T b center size={typeSize.screen}>
                      ยังไม่มีรายการรอทำ
                    </T>
                    <T center color={c.muted} size={typeSize.heading}>
                      ออเดอร์ใหม่จะขึ้นที่นี่เอง
                    </T>
                  </>
                )}
              </View>
            )}
            {shown.map((ticket, index) => (
              <Ticket
                key={ticket.id}
                ticket={ticket}
                position={waiting.indexOf(ticket) + 1}
                minutes={minutesSince(ticket.createdAt, now)}
                struck={struck}
                finished={held.includes(ticket.id)}
                width={ticketWidth}
                x={spots[index].column * (ticketWidth + GAP)}
                y={spots[index].top}
                moving={moving}
                measured={(size) => setHeights((all) => ({ ...all, [ticket.id]: size }))}
                strike={(line) => strike(ticket, line)}
                done={() => void finish(ticket)}
              />
            ))}
          </View>
        </ScrollView>
        {/* At the bottom, so losing the signal does not push the tickets down. */}
        {(offline || failed) && (
          <View
            accessibilityRole="alert"
            style={[
              row,
              {
                gap: spacing.md,
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.md,
                backgroundColor: c.danger,
              },
            ]}
          >
            <WifiOff size={28} color={colors.textOnDark} />
            <T b flex color={colors.textOnDark} size={typeSize.title}>
              {offline
                ? "เชื่อมต่อไม่ได้ ใบสั่งอาจไม่ใช่ล่าสุด"
                : "บันทึกไม่สำเร็จ ลองกดอีกครั้ง"}
            </T>
          </View>
        )}
        {leaving && (
          <SignOutDialog confirm={() => void signOut(API_BASE)} close={() => setLeaving(false)} />
        )}
      </View>
    </Theme.Provider>
  );
}
