import { test } from "node:test";
import assert from "node:assert/strict";
import { workspace, menuGrid, tableGrid, stableHeight } from "../src/theme/layout.ts";

test("small windows give the menu the full width and keep the bill in reach", () => {
  for (const [w, h] of [
    [320, 568],
    [390, 844],
    [540, 768],
  ]) {
    const layout = workspace(w, h);
    assert.equal(layout.rail, 0);
    assert.equal(layout.docked, false);
    assert.equal(layout.menuWidth, w);
  }
  assert.equal(menuGrid(390).columns, 2);
  assert.equal(menuGrid(320).columns, 2);
});

test("rotation and split view move the bill without hiding the tablet navigation", () => {
  const wide = workspace(1024, 768);
  assert.ok(wide.docked && wide.rail && wide.cartWidth >= 340);
  assert.equal(menuGrid(wide.menuWidth).columns, 3);
  assert.equal(menuGrid(workspace(1194, 834).menuWidth).columns, 4);
  for (const [w, h] of [
    [768, 1024],
    [1024, 1366],
    [980, 720],
    [1024, 440],
  ]) {
    const layout = workspace(w, h);
    assert.ok(layout.rail);
    assert.equal(layout.docked, false);
    assert.equal(layout.menuWidth + layout.rail, w);
  }
});

test("menu and table grids fit the usable width at every breakpoint", () => {
  for (const scale of [1, 1.35, 2]) {
    for (let w = 280; w <= 2048; w += 3) {
      const l = workspace(w, 768, scale);
      assert.equal(l.menuWidth + l.rail + (l.docked ? l.cartWidth : 0), w);
      for (const [width, grid] of [
        [l.menuWidth, menuGrid(l.menuWidth, scale)],
        [w - l.rail, tableGrid(w - l.rail, scale)],
      ]) {
        const { columns, padding, gap, tile } = grid;
        assert.ok(columns >= 1 && tile >= 130);
        assert.ok(tile * columns + gap * (columns - 1) + padding * 2 <= width);
      }
    }
  }
  assert.ok(menuGrid(730, 1.6).columns < menuGrid(730).columns);
});

test("an on-screen keyboard in the browser does not remove the docked bill", () => {
  // iPad landscape: the visible height drops to 420, the page stays 820.
  assert.equal(workspace(1180, 420).docked, false);
  assert.equal(workspace(1180, stableHeight(420, 820)).docked, true);
  assert.equal(stableHeight(820), 820);
});

test("large menu cards give bigger pictures and still fit", () => {
  const usual = menuGrid(730);
  const large = menuGrid(730, 1, true);
  assert.equal(usual.columns, 3);
  assert.equal(large.columns, 2);
  assert.ok(large.imageHeight >= usual.imageHeight * 1.5);
  for (let w = 280; w <= 2048; w += 3) {
    const { columns, tile, gap, padding } = menuGrid(w, 1, true);
    assert.ok(columns >= 1 && tile * columns + gap * (columns - 1) + padding * 2 <= w);
  }
});

test("a computer screen shows at most five menu cards per row", () => {
  assert.equal(menuGrid(workspace(1536, 730).menuWidth).columns, 5);
  assert.equal(menuGrid(workspace(2560, 1300).menuWidth).columns, 5);
});
