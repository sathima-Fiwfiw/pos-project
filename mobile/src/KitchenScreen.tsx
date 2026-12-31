import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import Animated, { cubicBezier, useReducedMotion } from "react-native-reanimated";
import {
  ArrowRightLeft,
  Bell,
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Hourglass,
  LogOut,
  MessageSquareWarning,
  TriangleAlert,
  Undo2,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react-native";
import { API_BASE } from "./api";
import { tableLabel, updateTicket, type BoardTicket, type KitchenItem } from "./kitchen";
import {
  allMade,
  dishTotals,
  hasArrival,
  hasChange,
  keepStruck,
  leftOf,
  minutesSince,
  placeTickets,
  shortWith,
  strikeKey,
  strikeOthers,
  waitLevel,
  type Short,
} from "./kitchen-board";
import { KitchenHistory } from "./KitchenHistory";
import { SignOutDialog } from "./Login";
import { signOut } from "./session";
import { colors, radii, shadows, spacing, touch, typeSize } from "./theme/tokens";
import { bold, Btn, T, Theme, light, row, spread } from "./ui";
import { useChime } from "./useChime";
import { useTickets } from "./useTickets";

const c = light;
const GAP = spacing.xl;
// Leaves room for the pins, which stick out above the paper.
const ROW_GAP = 32;
const PIN = 26;
// Wide enough for text that is read from a step or two away.
const TICKET_MIN_WIDTH = 312;
// One long name must not push every other dish off the line of totals.
const TOTAL_MAX_WIDTH = 240;
const STRUCK_KEY = "pos.kitchen.struck";
const SHORT_KEY = "pos.kitchen.short";
const SOUND_KEY = "pos.kitchen.sound";
// A finished ticket keeps its place this long after the last tap, so several
// can be finished in a row without the buttons moving in between.
const HOLD_MS = 1200;
// Striking off the last dish finishes the ticket after this long, so a slip can be put right.
const CLOSE_SECONDS = 3;
const MOVE_MS = 200;
// Taps this soon after a ticket moved were aimed at what was there before.
const SETTLE_MS = 400;
const ease = cubicBezier(0.23, 1, 0.32, 1);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Gradients are drawn in the browser; elsewhere the plain background colour shows.
const drawn = (backgroundImage: string, backgroundSize?: string) =>
  ({ backgroundImage, backgroundSize }) as ViewStyle;
const sheet = (top: string, base: string): ViewStyle => ({
  backgroundColor: base,
  ...drawn(`linear-gradient(180deg, ${top}, ${base})`),
});

// Only a late ticket is on another paper, so it is the one that stands out.
// The others differ by icon and wording.
const yellow = sheet(colors.noteTop, colors.note);
const waitLooks = {
  new: { paper: yellow, word: "ใหม่", Icon: Bell, time: colors.textPrimary },
  calm: { paper: yellow, word: "รอ", Icon: Clock, time: colors.textPrimary },
  slow: { paper: yellow, word: "เริ่มนาน", Icon: Hourglass, time: colors.primaryPressed },
  late: {
    paper: sheet(colors.noteLateTop, colors.noteLate),
    word: "ช้าแล้ว",
    Icon: TriangleAlert,
    time: colors.noteUrgent,
  },
};
const finishedLook = {
  paper: sheet(colors.noteDoneTop, colors.noteDone),
  word: "เสร็จแล้ว",
  Icon: Check,
  time: colors.textPrimary,
};

function Pin() {
  return (
    <View
      style={[
        {
          position: "absolute",
          top: -PIN / 2,
          left: "50%",
          marginLeft: -PIN / 2,
          width: PIN,
          height: PIN,
          borderRadius: radii.pill,
          backgroundColor: colors.pin,
          pointerEvents: "none",
        },
        drawn(
          `radial-gradient(circle at 35% 30%, ${colors.pinLight} 0 12%, ${colors.pin} 48%, ${colors.pinDark})`,
        ),
        shadows.pin,
      ]}
    />
  );
}

function Dish({
  item,
  left,
  short,
  cancelled,
  struck: crossed,
  first,
  disabled,
  toggle,
}: {
  item: KitchenItem;
  /** How many are still to be made. */
  left: number;
  cancelled: number;
  /** How many are missing, when only part of the line has to be made again. */
  short?: number;
  struck: boolean;
  first: boolean;
  disabled: boolean;
  toggle: () => void;
}) {
  // Nothing left of it reads the same as cooked; the red line says why.
  const struck = crossed || !left;
  const ink = struck ? c.muted : colors.textStrong;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        !left ? "ยกเลิกแล้ว" : struck ? "ทำแล้ว" : "ขีดออก",
        short ? "ขาด " + left + " จาก " + item.qty : left || item.qty,
        item.name,
        !!cancelled && !!left && "ยกเลิก " + cancelled,
        item.detail,
        item.note && "หมายเหตุ " + item.note,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled || !left}
      onPress={toggle}
      style={({ pressed }) => ({
        minHeight: touch.minSize,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
        gap: spacing.xs,
        borderTopWidth: first ? 0 : 1,
        borderColor: colors.noteLine,
        backgroundColor: pressed ? colors.notePressed : "transparent",
      })}
    >
      <View style={{ flexDirection: "row", gap: spacing.sm, paddingHorizontal: spacing.sm }}>
        <View
          style={{
            minWidth: 36,
            alignItems: "center",
          }}
        >
          <T b numeric struck={struck} size={typeSize.large} color={ink}>
            {left || item.qty}
          </T>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <T b struck={struck} size={typeSize.amount} color={ink}>
            {item.name}
          </T>
          {!!cancelled && (
            <T b numeric size={typeSize.screen} color={colors.noteUrgent}>
              {left ? "ยกเลิก " + cancelled + " เหลือ " + left : "ยกเลิก ไม่ต้องทำ"}
            </T>
          )}
          {!!short && !!left && (
            <T
              b
              numeric
              struck={struck}
              size={typeSize.screen}
              color={struck ? ink : colors.noteUrgent}
            >
              ขาด {left} จาก {item.qty}
            </T>
          )}
          {!!item.detail && (
            <T b struck={struck} size={typeSize.screen} color={struck ? c.muted : c.ink}>
              {item.detail}
            </T>
          )}
        </View>
      </View>
      {!!item.note && (
        // A white label in red pen; nothing else on the board is white.
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
            marginHorizontal: spacing.md,
            paddingHorizontal: spacing.sm,
            paddingVertical: spacing.xs,
            borderRadius: spacing.xs,
            backgroundColor: struck ? "transparent" : colors.surface,
          }}
        >
          <MessageSquareWarning size={24} color={struck ? ink : colors.noteUrgent} />
          <T b flex struck={struck} size={typeSize.screen} color={struck ? ink : colors.noteUrgent}>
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
  short,
  finished,
  width,
  x,
  y,
  moving,
  measured,
  strike,
  done,
}: {
  ticket: BoardTicket;
  position: number;
  minutes: number;
  struck: string[];
  short: Short;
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
  const allGone = ticket.items.every((_, index) => !leftOf(ticket, index, short));
  const allStruck = allMade(ticket, struck, short);
  // Only a tap here starts the count. A cancellation or a move that comes in
  // stops it, so the kitchen sees the change before the ticket goes.
  const changes = ticket.notices?.length ?? 0;
  const [count, setCount] = useState({ left: 0, changes: 0 });
  const closing = count.left > 0 && count.changes === changes && allStruck && !finished;
  const stop = () => setCount({ left: 0, changes });
  const finish = () => {
    stop();
    done();
  };
  const tick = useEffectEvent(() =>
    count.left > 1 ? setCount({ ...count, left: count.left - 1 }) : finish(),
  );
  useEffect(() => {
    if (!closing) return;
    const timer = setInterval(() => tick(), 1000);
    return () => clearInterval(timer);
  }, [closing]);
  function toggle(index: number) {
    const key = strikeKey(ticket.id, index);
    const last = !struck.includes(key) && allMade(ticket, [...struck, key], short);
    setCount({ left: last ? CLOSE_SECONDS : 0, changes });
    strike(index);
  }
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
          { borderRadius: 3, paddingTop: spacing.sm },
          look.paper,
          shadows.note,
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
              minHeight: 60,
              paddingHorizontal: spacing.lg,
              paddingTop: spacing.xs,
            },
          ]}
        >
          <T
            b
            flex
            color={colors.textStrong}
            size={table.length > 8 ? typeSize.screen : typeSize.large}
          >
            {table}
          </T>
          <View
            accessible
            accessibilityLabel={look.word + " " + minutes + " นาที"}
            style={[row, { gap: spacing.xs }]}
          >
            <look.Icon size={24} color={look.time} />
            <T b numeric color={look.time} size={typeSize.screen}>
              {finished || level === "new" ? look.word : minutes + " นาที"}
            </T>
          </View>
        </View>
        {ticket.movedFrom !== undefined && (
          <View style={[row, { paddingHorizontal: spacing.lg, paddingBottom: spacing.xs }]}>
            <ArrowRightLeft size={24} color={colors.noteUrgent} />
            <T b flex size={typeSize.screen} color={colors.noteUrgent}>
              ย้ายจาก{tableLabel(ticket.movedFrom)}
            </T>
          </View>
        )}
        <View style={{ opacity: finished ? 0.4 : 1 }}>
          {ticket.items.map((item, index) => (
            <Dish
              key={index}
              item={item}
              left={leftOf(ticket, index, short)}
              cancelled={ticket.cancelled?.[index] ?? 0}
              short={short[strikeKey(ticket.id, index)]}
              first={!index}
              struck={struck.includes(strikeKey(ticket.id, index))}
              disabled={finished}
              toggle={settled(() => toggle(index))}
            />
          ))}
        </View>
        {/* The same size loud or not, so a change of queue moves no button. */}
        <View
          style={{
            flexDirection: "row",
            gap: spacing.sm,
            marginTop: spacing.xs,
            padding: spacing.sm,
            borderTopWidth: 2,
            borderStyle: "dashed",
            borderColor: loud ? "transparent" : colors.noteLine,
          }}
        >
          <Btn
            active={loud}
            label={(allGone ? "รับทราบ " : "เสร็จแล้ว ") + table}
            disabled={finished}
            on={settled(finish)}
            style={{
              flex: 1,
              minHeight: 56,
              gap: spacing.sm,
              borderWidth: 0,
              borderRadius: radii.sm,
              ...(!loud && { backgroundColor: "transparent" }),
            }}
          >
            <Check size={24} color={loud ? colors.surface : c.ink} />
            <T b color={loud ? colors.surface : c.ink} size={typeSize.title}>
              {allGone
                ? "รับทราบ ยกเลิกทั้งใบ"
                : closing
                  ? "เสร็จแล้วใน " + count.left
                  : "เสร็จแล้ว"}
            </T>
          </Btn>
          {closing && (
            <Btn
              label={"ยังไม่เสร็จ " + table}
              on={stop}
              style={{ minHeight: 56, paddingHorizontal: spacing.md, borderRadius: radii.sm }}
            >
              <T b size={typeSize.heading}>
                ยังไม่เสร็จ
              </T>
            </Btn>
          )}
        </View>
        {/* Finished: the pin is pulled out. */}
        {!finished && <Pin />}
      </Animated.View>
    </Animated.View>
  );
}

/** One line of what is left to make, so a batch can be cooked in one go. */
function Totals({
  tickets,
  struck,
  short,
}: {
  tickets: BoardTicket[];
  struck: string[];
  short: Short;
}) {
  const [open, setOpen] = useState(false);
  const totals = dishTotals(tickets, struck, short);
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
        <T b size={typeSize.heading}>
          ต้องทำทั้งหมด
        </T>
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
  const { tickets, finished, loaded, offline, reload } = useTickets();
  const [history, setHistory] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [undoing, setUndoing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Finished here a moment ago and still holding their place.
  const [held, setHeld] = useState<string[]>([]);
  const [moving, setMoving] = useState(false);
  const taps = useRef(0);
  const [struck, setStruck] = useState<string[]>([]);
  const [short, setShort] = useState<Short>({});
  const { ready, play } = useChime();
  const [sound, setSound] = useState(true);
  // Every ticket seen since the screen opened; null until the first list.
  const known = useRef<Set<string> | null>(null);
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
    AsyncStorage.getItem(SHORT_KEY)
      .then((raw) => raw && setShort(JSON.parse(raw) as Short))
      .catch(() => undefined);
    AsyncStorage.getItem(SOUND_KEY)
      .then((raw) => setSound(raw !== "off"))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    // One ring however many came in together. A change goes first: food is being
    // made that nobody wants, while a new ticket shows on the board anyway.
    if (sound && known.current) {
      if (hasChange(known.current, tickets)) play("change");
      else if (hasArrival(known.current, tickets)) play("order");
    }
    known.current = new Set([
      ...(known.current ?? []),
      ...tickets.flatMap((ticket) => [ticket.id, ...(ticket.notices ?? [])]),
    ]);
  }, [tickets, loaded, sound, play]);

  const shown = tickets
    .filter((ticket) => !ticket.doneAt || held.includes(ticket.id))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const waiting = shown.filter((ticket) => !held.includes(ticket.id));
  const level = (ticket: BoardTicket) => waitLevel(minutesSince(ticket.createdAt, now));
  const late = waiting.filter((ticket) => level(ticket) === "late").length;
  const fresh = waiting.filter((ticket) => level(ticket) === "new");

  const inner = measured || windowWidth - GAP * 2;
  const columns = Math.max(
    1,
    Math.floor((inner + GAP) / (TICKET_MIN_WIDTH * Math.max(1, fontScale) + GAP)),
  );
  const ticketWidth = Math.floor((inner - GAP * (columns - 1)) / columns);
  const { spots, height } = placeTickets(
    shown.map((ticket) => heights[ticket.id] ?? 0),
    columns,
    ROW_GAP,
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

  async function finish(ticket: BoardTicket) {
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

  async function undo(ticket: BoardTicket) {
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

  function toggleSound() {
    // Still blocked by the browser: this tap is what lets it play.
    const next = sound && !ready ? true : !sound;
    setSound(next);
    if (next) play("order");
    AsyncStorage.setItem(SOUND_KEY, next ? "on" : "off").catch(() => undefined);
  }

  function saveStruck(next: string[]) {
    setStruck(next);
    AsyncStorage.setItem(STRUCK_KEY, JSON.stringify(next)).catch(() => undefined);
  }

  /** Puts a finished ticket back on the board with only the missing dishes to make. */
  async function recall(ticket: BoardTicket, missing: Record<number, number>) {
    setHistory(false);
    saveStruck(strikeOthers(struck, ticket, Object.keys(missing).map(Number)));
    const next = shortWith(short, ticket, missing, [...tickets, ...finished]);
    setShort(next);
    AsyncStorage.setItem(SHORT_KEY, JSON.stringify(next)).catch(() => undefined);
    await undo(ticket);
  }

  function strike(ticket: BoardTicket, index: number) {
    // Tickets close by themselves; none may slide away under a busy finger.
    taps.current += 1;
    const key = strikeKey(ticket.id, index);
    const next = struck.includes(key)
      ? struck.filter((other) => other !== key)
      : [...keepStruck(struck, tickets), key];
    saveStruck(next);
  }

  function showNewest() {
    const index = shown.indexOf(fresh[0]);
    scroller.current?.scrollTo({ y: spots[index]?.top ?? 0, animated: true });
  }

  return (
    <Theme.Provider value={c}>
      <View
        style={[
          { flex: 1, backgroundColor: colors.board },
          drawn(`radial-gradient(${colors.boardDot} 1px, transparent 1.5px)`, "14px 14px"),
        ]}
      >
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
                  style={{ gap: spacing.xs }}
                >
                  <Bell size={20} color={c.ink} />
                  <T b numeric size={typeSize.heading}>
                    ใหม่ {fresh.length}
                  </T>
                </Btn>
              )}
            </View>
            <View style={[row, { flexWrap: "wrap", flexShrink: 1, gap: spacing.md }]}>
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
                label={!sound ? "เปิดเสียงเตือน" : ready ? "ปิดเสียงเตือน" : "แตะเพื่อเปิดเสียงเตือน"}
                on={toggleSound}
                active={sound && !ready}
                style={{ minHeight: touch.primaryCtaHeight, gap: spacing.sm }}
              >
                {sound && ready ? (
                  <Volume2 size={20} color={c.ink} />
                ) : (
                  <VolumeX size={20} color={sound ? colors.surface : c.muted} />
                )}
                <T
                  b
                  size={typeSize.action}
                  color={!sound ? c.muted : ready ? c.ink : colors.surface}
                >
                  {!sound ? "ปิดเสียง" : ready ? "เสียง" : "แตะเปิดเสียง"}
                </T>
              </Btn>
              <Btn
                label="ประวัติบิลที่ทำเสร็จ"
                on={() => setHistory(true)}
                style={{ minHeight: touch.primaryCtaHeight, gap: spacing.sm }}
              >
                <History size={20} color={c.ink} />
                <T b size={typeSize.action}>
                  ประวัติ
                </T>
              </Btn>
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
          {!!waiting.length && <Totals tickets={waiting} struck={struck} short={short} />}
        </View>
        <ScrollView
          ref={scroller}
          contentContainerStyle={{ flexGrow: 1, padding: GAP, paddingTop: ROW_GAP }}
        >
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
                ) : !loaded ? (
                  <T center color={c.muted} size={typeSize.heading}>
                    กำลังโหลดรายการ…
                  </T>
                ) : (
                  <>
                    <ChefHat size={72} color={c.muted} />
                    <T b center size={typeSize.screen}>
                      ยังไม่มีรายการรอทำ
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
                short={short}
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
              {offline ? "เชื่อมต่อไม่ได้ ใบสั่งอาจไม่ใช่ล่าสุด" : "บันทึกไม่สำเร็จ ลองกดอีกครั้ง"}
            </T>
          </View>
        )}
        {history && (
          <KitchenHistory
            tickets={finished}
            now={now}
            busy={undoing}
            recall={(ticket, missing) => void recall(ticket, missing)}
            close={() => setHistory(false)}
          />
        )}
        {leaving && (
          <SignOutDialog confirm={() => void signOut(API_BASE)} close={() => setLeaving(false)} />
        )}
      </View>
    </Theme.Provider>
  );
}
