import { useEffect, useRef, useState, type ComponentRef } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import {
  Ban,
  Check,
  PackageX,
  Plus,
  Search,
  ZoomIn,
  ZoomOut,
  SearchX,
  X,
} from "lucide-react-native";
import { categoryFilters, isMeal } from "./catalog";
import { Dialog, DialogTitle } from "./dialog";
import Food from "./Food";
import { type Line, money } from "./model";
import { Feedback } from "./Motion";
import { menuGrid } from "./theme/layout";
import {
  colors,
  radii,
  shadows,
  spacing,
  touch,
  typeSize,
} from "./theme/tokens";
import { Btn, T, orange, regular, row, useTheme, useWorkspace } from "./ui";

type Props = {
  catalog: Line[];
  categories: string[];
  categoryColors?: string[];
  categoryOf: (productId: number) => number;
  items: Line[];
  soldOut: number[];
  loading: boolean;
  toggleSold: (productId: number) => void;
  edit: (line: Line) => void;
  add: (line: Line) => void;
};

export default function ProductGrid(p: Props) {
  const c = useTheme();
  const { menuWidth, fontScale, height } = useWorkspace();
  // Picture size is remembered on this device.
  const [large, setLarge] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem("pos.menu.large")
      .then((saved) => setLarge(saved === "1"))
      .catch(() => {});
  }, []);
  const resize = () => {
    setLarge(!large);
    AsyncStorage.setItem("pos.menu.large", large ? "0" : "1").catch(() => {});
    top();
  };
  const sizeLabel = large ? "รูปเล็ก" : "รูปใหญ่";
  const grid = menuGrid(menuWidth, fontScale, large);
  const { padding, gap, columns } = grid;
  const compact = menuWidth < 530 * fontScale;
  const short = height < 500;
  const counts = menuWidth >= 704 * fontScale;
  const list = useRef<FlatList<Line>>(null);
  const chips = useRef<ComponentRef<typeof ScrollView>>(null);
  const [query, search] = useState("");
  const [category, select] = useState("");
  const [marking, setMarking] = useState(false);
  const [status, setStatus] = useState<"all" | "sold" | "open">("all");
  // The card held down to change whether it is sold out.
  const [held, hold] = useState<Line | null>(null);
  const heldSold = !!held && p.soldOut.includes(held.productId);
  const soldTotal = p.catalog.filter((line) =>
    p.soldOut.includes(line.productId),
  ).length;
  const soldLabel = soldTotal ? "ของหมด (" + soldTotal + ")" : "ตั้งของหมด";
  const filters = categoryFilters(
    p.categories,
    p.catalog.map((line) => p.categoryOf(line.productId)),
  );
  const term = query.trim().toLocaleLowerCase();
  const current =
    (!term && filters.find((f) => f.label === category)) || filters[0];
  const matches = p.catalog.filter(
    (line) =>
      (!current.members.length ||
        current.members.includes(p.categoryOf(line.productId))) &&
      line.name.toLocaleLowerCase().includes(term),
  );
  const soldCount = matches.filter((line) =>
    p.soldOut.includes(line.productId),
  ).length;
  const products =
    !marking || status === "all"
      ? matches
      : matches.filter(
          (line) => p.soldOut.includes(line.productId) === (status === "sold"),
        );
  const quantity = new Map<number, number>();
  for (const line of p.items)
    quantity.set(
      line.productId,
      (quantity.get(line.productId) ?? 0) + line.qty,
    );
  const top = () =>
    list.current?.scrollToOffset({ offset: 0, animated: false });
  function reset() {
    search("");
    select("");
    setStatus("all");
    chips.current?.scrollTo({ x: 0, animated: false });
    top();
  }
  return (
    <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}>
      <View
        style={{
          paddingTop: short ? spacing.xs : padding,
          paddingBottom: short ? spacing.xs : spacing.md,
          gap: short ? spacing.xs : spacing.sm,
        }}
      >
        <View
          style={[
            row,
            {
              paddingHorizontal: padding,
              gap: compact ? spacing.sm : spacing.md,
            },
          ]}
        >
          {!compact && (
            <T b size={typeSize.screen}>
              เมนูอาหาร
            </T>
          )}
          <View
            style={[
              row,
              {
                flex: 1,
                minWidth: 0,
                backgroundColor: c.panel,
                borderRadius: radii.lg,
                borderColor: c.line,
                borderWidth: 1,
                paddingLeft: spacing.md,
                paddingRight: query ? 0 : spacing.sm,
              },
            ]}
          >
            <Search size={19} color={c.muted} />
            <TextInput
              accessibilityLabel="ค้นหาเมนู"
              style={{
                flex: 1,
                minWidth: 0,
                fontFamily: regular,
                fontSize: typeSize.action,
                color: c.ink,
                minHeight: touch.minSize,
              }}
              value={query}
              onChangeText={(next) => {
                if (next && !query)
                  chips.current?.scrollTo({ x: 0, animated: false });
                search(next);
                top();
              }}
              placeholder="ค้นหาเมนูอาหาร"
              returnKeyType="search"
              placeholderTextColor={c.muted}
            />
            {!!query && (
              <Btn
                plain
                label="ล้างคำค้นหา"
                style={{ width: touch.minSize, paddingHorizontal: 0 }}
                on={() => {
                  search("");
                  top();
                }}
              >
                <X size={19} color={c.muted} />
              </Btn>
            )}
          </View>
          <Btn
            label={sizeLabel}
            style={{
              gap: spacing.xs,
              paddingHorizontal: compact ? spacing.sm : spacing.md,
              minHeight: touch.minSize + 2,
            }}
            on={resize}
          >
            {large ? (
              <ZoomOut size={18} color={c.muted} />
            ) : (
              <ZoomIn size={18} color={c.muted} />
            )}
            {counts && (
              <T b size={typeSize.label}>
                {sizeLabel}
              </T>
            )}
          </Btn>
          <Btn
            active={marking}
            disabled={p.loading}
            label={marking ? "เสร็จสิ้น" : soldLabel}
            style={{
              gap: spacing.xs,
              paddingHorizontal: compact ? spacing.sm : spacing.md,
              minHeight: touch.minSize + 2,
              ...(!marking && { borderColor: c.danger }),
            }}
            on={() => {
              setStatus("all");
              setMarking(!marking);
              top();
            }}
          >
            {marking ? (
              <Check size={18} color={colors.surface} />
            ) : (
              <PackageX size={18} color={c.danger} />
            )}
            {menuWidth >= 340 * fontScale && (
              <T
                b
                size={typeSize.label}
                color={marking ? colors.surface : c.danger}
              >
                {marking ? "เสร็จสิ้น" : soldLabel}
              </T>
            )}
          </Btn>
        </View>
        <ScrollView
          horizontal
          ref={chips}
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0 }}
          contentContainerStyle={{
            gap: spacing.sm,
            paddingHorizontal: padding,
          }}
        >
          {filters.map((filter, i) => {
            const selected = filter === current;
            const tint = p.categoryColors?.[filter.members[0]];
            return (
              <Btn
                key={filter.label}
                label={filter.label}
                selected={selected}
                active={selected}
                style={{
                  borderRadius: radii.pill,
                  paddingHorizontal: menuWidth < 630 ? spacing.sm : spacing.md,
                  gap: spacing.sm,
                }}
                on={() => {
                  select(filter.label);
                  search("");
                  top();
                }}
              >
                {!!tint && (
                  <View
                    style={{
                      width: spacing.md,
                      height: spacing.md,
                      borderRadius: radii.pill,
                      backgroundColor: tint,
                      borderWidth: selected ? 2 : 0,
                      borderColor: colors.surface,
                    }}
                  />
                )}
                <T
                  b
                  size={typeSize.label}
                  color={selected ? colors.surface : c.ink}
                >
                  {filter.label}
                </T>
                {counts && (
                  <T
                    numeric
                    b
                    size={typeSize.small}
                    color={selected ? colors.surface : c.muted}
                  >
                    {i
                      ? p.catalog.filter((line) =>
                          filter.members.includes(p.categoryOf(line.productId)),
                        ).length
                      : p.catalog.length}
                  </T>
                )}
              </Btn>
            );
          })}
        </ScrollView>
        {marking && (
          <View style={[row, { paddingHorizontal: padding, gap: spacing.xs }]}>
            {(
              [
                ["all", "ทั้งหมด", matches.length],
                ["open", "เปิดขาย", matches.length - soldCount],
                ["sold", "ของหมด", soldCount],
              ] as const
            ).map(([id, label, count]) => (
              <Btn
                key={id}
                selected={status === id}
                style={{
                  flex: compact ? 1 : undefined,
                  paddingHorizontal: spacing.sm,
                }}
                on={() => {
                  setStatus(id);
                  top();
                }}
              >
                <T
                  b
                  center
                  shrink
                  size={typeSize.label}
                  color={status === id ? c.accent : c.ink}
                >
                  {label} {count}
                </T>
              </Btn>
            ))}
          </View>
        )}
      </View>
      <FlatList
        key={columns}
        ref={list}
        data={p.loading ? [] : products}
        numColumns={columns}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={(line) => String(line.productId)}
        style={{ flex: 1, minHeight: 0 }}
        contentContainerStyle={{
          paddingHorizontal: padding,
          paddingTop: spacing.xs,
          paddingBottom: padding,
          gap,
          flexGrow: 1,
        }}
        columnWrapperStyle={columns > 1 ? { gap } : undefined}
        ListEmptyComponent={
          <View
            style={{
              flex: 1,
              paddingVertical: spacing.xxl,
              justifyContent: "center",
              alignItems: "center",
              gap: spacing.sm,
            }}
          >
            {p.loading ? (
              <ActivityIndicator color={c.accent} />
            ) : (
              <SearchX color={c.muted} size={32} />
            )}
            <T b center size={typeSize.heading}>
              {p.loading
                ? "กำลังโหลดเมนู…"
                : !p.catalog.length
                  ? "ยังไม่มีเมนูที่เปิดแสดง"
                  : marking && status === "sold" && matches.length
                    ? "ไม่มีเมนูที่หมด"
                    : "ไม่พบเมนู"}
            </T>
            {!p.loading && !!p.catalog.length && (
              <Btn on={reset}>แสดงเมนูทั้งหมด</Btn>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <ProductTile
            line={item}
            grid={grid}
            qty={quantity.get(item.productId) ?? 0}
            sold={p.soldOut.includes(item.productId)}
            marking={marking}
            toggleSold={p.toggleSold}
            hold={hold}
            edit={p.edit}
            add={p.add}
          />
        )}
      />
      {held && (
        <Dialog close={() => hold(null)} maxWidth={360}>
          <DialogTitle title={held.name} close={() => hold(null)} />
          <View style={{ padding: spacing.lg }}>
            <Btn
              active={!heldSold}
              style={{
                minHeight: touch.primaryCtaHeight,
                ...(heldSold && {
                  backgroundColor: c.goodBg,
                  borderColor: c.good,
                }),
              }}
              on={() => {
                p.toggleSold(held.productId);
                hold(null);
              }}
            >
              <T b color={heldSold ? c.good : colors.surface}>
                {heldSold ? "กลับมาขาย" : "ตั้งเป็นของหมด"}
              </T>
            </Btn>
          </View>
        </Dialog>
      )}
    </View>
  );
}

function ProductTile({
  line,
  grid,
  qty,
  sold,
  marking,
  toggleSold,
  hold,
  edit,
  add,
}: Pick<Props, "toggleSold" | "edit" | "add"> & {
  line: Line;
  grid: ReturnType<typeof menuGrid>;
  qty: number;
  sold: boolean;
  marking: boolean;
  hold: (line: Line) => void;
}) {
  const c = useTheme();
  const configurable = line.options.length > 0 || isMeal(line);
  const Icon = sold ? Ban : Plus;
  const pad = grid.tile < 185 ? spacing.sm : spacing.md;
  return (
    <View
      style={{
        width: grid.tile,
        flexShrink: 1,
        backgroundColor: c.panel,
        borderRadius: radii.card,
        borderWidth: 1,
        borderColor: qty ? orange : c.divider,
        ...(qty ? shadows.cardActive : shadows.card),
      }}
    >
      <Feedback
        card
        accessibilityRole={marking ? undefined : "button"}
        accessibilityLabel={line.name + (sold ? " ของหมด" : "")}
        accessibilityHint={
          money(line.price) + " แตะเพื่อดูรายละเอียด กดค้างเพื่อตั้งของหมด"
        }
        // A sold-out card stays pressable so holding it can bring it back.
        disabled={marking}
        onPress={() => !sold && edit(line)}
        onLongPress={() => hold(line)}
        style={({ pressed }) => ({
          flexGrow: 1,
          backgroundColor: c.panel,
          borderRadius: radii.card,
          overflow: "hidden",
          opacity: pressed ? 0.78 : 1,
        })}
      >
        <View
          style={{
            height: grid.imageHeight,
            backgroundColor: line.imageUrl ? colors.surface : colors.thumbBg,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <View
            style={{
              width: "100%",
              height: "100%",
              opacity: sold ? 0.32 : 1,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Food
              id={line.productId}
              iconId={line.iconId}
              imageUrl={line.imageUrl}
              fill
              size={Math.min(
                grid.imageHeight > 180 ? 190 : 120,
                grid.imageHeight - spacing.lg,
              )}
            />
          </View>
          {sold && (
            <View
              style={{
                position: "absolute",
                bottom: spacing.sm,
                borderRadius: radii.sm,
                backgroundColor: colors.danger,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs,
              }}
            >
              <T b size={typeSize.label} color={colors.textOnDark}>
                ของหมด
              </T>
            </View>
          )}
          {!!qty && (
            <View
              style={[
                row,
                {
                  position: "absolute",
                  left: spacing.sm,
                  top: spacing.sm,
                  gap: spacing.xs,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  backgroundColor: colors.badge,
                },
              ]}
            >
              <Check size={14} color={colors.surface} />
              <T numeric b size={typeSize.small} color={colors.surface}>
                ×{qty}
              </T>
            </View>
          )}
        </View>
        <View
          style={{
            flexGrow: 1,
            justifyContent: "space-between",
            gap: spacing.xs,
            paddingTop: spacing.sm,
            paddingHorizontal: pad,
            paddingBottom: spacing.sm,
            borderTopWidth: 1,
            borderColor: c.divider,
          }}
        >
          <T b size={grid.tile < 165 ? typeSize.body : typeSize.action}>
            {line.name}
          </T>
          <View
            style={{
              minHeight: marking ? 24 : touch.menuAdd,
              paddingRight: marking ? 0 : touch.menuAdd + spacing.xs,
              justifyContent: "center",
            }}
          >
            <T
              b
              numeric
              size={grid.tile < 165 ? typeSize.heading : typeSize.title}
              color={sold ? c.muted : c.ink}
            >
              {money(line.price)}
            </T>
          </View>
        </View>
      </Feedback>
      {marking ? (
        <Btn
          label={
            sold ? line.name + " กลับมาขาย" : "ตั้ง " + line.name + " เป็นของหมด"
          }
          on={() => toggleSold(line.productId)}
          style={{
            margin: spacing.sm,
            marginTop: 0,
            paddingHorizontal: spacing.xs,
            borderColor: sold ? c.good : c.line,
            ...(sold && { backgroundColor: c.goodBg }),
          }}
        >
          <T
            b
            shrink
            center
            size={typeSize.label}
            color={sold ? c.good : c.danger}
          >
            {sold ? "กลับมาขาย" : "ตั้งเป็นของหมด"}
          </T>
        </Btn>
      ) : (
        <Feedback
          accessibilityRole="button"
          accessibilityLabel={
            (configurable ? "เลือกตัวเลือก " : "เพิ่ม ") + line.name
          }
          accessibilityState={{ disabled: sold }}
          disabled={sold}
          onPress={() => (configurable ? edit(line) : add(line))}
          style={({ pressed }) => ({
            position: "absolute",
            right: pad,
            bottom: spacing.sm,
            width: touch.menuAdd,
            height: touch.menuAdd,
            borderRadius: radii.lg,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: sold
              ? c.bg
              : pressed
                ? colors.primaryPressed
                : qty
                  ? colors.primaryAction
                  : c.tint,
            borderWidth: 1,
            borderColor: sold
              ? c.line
              : qty
                ? colors.primaryAction
                : colors.primaryBorder,
          })}
        >
          {({ pressed }) => (
            <Icon
              size={22}
              color={
                sold ? c.muted : pressed || qty ? colors.surface : c.accent
              }
            />
          )}
        </Feedback>
      )}
    </View>
  );
}
