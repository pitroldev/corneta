"use client";

import { useEffect, useRef, type RefObject } from "react";
import { clips, filmOf, lend, type Lent, type Plate } from "./clips";

export type Ink = CanvasRenderingContext2D;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Stage {
  w: number;
  h: number;
  /** The part of the picture in front of the visitor: the wall, or what `data-view` marks in it. */
  view: Box;
}

export interface Scene {
  /** Footage it is made from, like "game.win". */
  needs?: readonly string[];
  /** Changes whenever what is drawn over the footage does. */
  key?: () => string;
  /** For a picture that does not take the size of its frame. */
  size?: readonly [w: number, h: number];
  paint(ink: Ink, stage: Stage): void;
}

/** Sharp enough for lettering without painting more than the bars can show. */
const DENSITY = 1.5;
const LONGEST = 2400;

class Painted implements Lent {
  private readonly plate: Plate = {
    source: document.createElement("canvas"),
    stamp: 0,
  };
  private readonly ink = this.plate.source.getContext("2d", { alpha: false })!;
  private drawn = "";

  constructor(
    private readonly scene: () => Scene,
    private readonly frame: () => HTMLElement | null,
  ) {}

  get needs() {
    return this.scene().needs ?? [];
  }

  private stage(): Stage | null {
    const { size } = this.scene();
    if (size) {
      const [w, h] = size;
      return { w, h, view: { x: 0, y: 0, w, h } };
    }
    const frame = this.frame();
    const wall = frame?.parentElement;
    if (!frame?.offsetWidth || !frame.offsetHeight || !wall) return null;
    const { offsetLeft, offsetTop } = frame;
    const part = wall.querySelector<HTMLElement>("[data-view]");
    return {
      w: frame.offsetWidth,
      h: frame.offsetHeight,
      view: {
        x: (part?.offsetLeft ?? 0) - offsetLeft,
        y: (part?.offsetTop ?? 0) - offsetTop,
        w: part?.offsetWidth ?? wall.clientWidth,
        h: part?.offsetHeight ?? wall.clientHeight,
      },
    };
  }

  /** Paints again only when the footage, the drawing or the room for it changed. */
  get() {
    const { key, size, paint } = this.scene();
    const stage = this.stage();
    const frames = this.needs.map(
      (clip) => clips()?.film(filmOf(clip)![0]).get()?.stamp,
    );
    const { plate, ink } = this;
    if (!stage || frames.includes(undefined)) return plate.stamp ? plate : null;
    const { w, h, view } = stage;
    const density = size
      ? 1
      : Math.min(devicePixelRatio || 1, DENSITY, LONGEST / Math.max(w, h));
    const drawn = [
      w,
      h,
      density,
      ...Object.values(view),
      document.fonts.status,
      key?.(),
      ...frames,
    ].join("|");
    if (drawn === this.drawn) return plate;
    this.drawn = drawn;
    const [cw, ch] = [Math.round(w * density), Math.round(h * density)];
    if (plate.source.width !== cw || plate.source.height !== ch) {
      plate.source.width = cw;
      plate.source.height = ch;
    }
    ink.setTransform(density, 0, 0, density, 0, 0);
    paint(ink, stage);
    plate.stamp++;
    return plate;
  }
}

/** Lends the bars a picture that takes the size of `frame`, the `data-frame` of a dock. */
export function useScene(
  name: string,
  frame: RefObject<HTMLElement | null>,
  scene: Scene,
) {
  const latest = useRef(scene);
  useEffect(() => {
    latest.current = scene;
  });
  useEffect(
    () =>
      lend(
        name,
        new Painted(
          () => latest.current,
          () => frame.current,
        ),
      ),
    [name, frame],
  );
}
