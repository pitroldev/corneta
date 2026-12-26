import { afterEach, expect, it, vi } from "vitest";
import { el } from "./dom";
import { fakePage } from "./fakeDom";
import { completeLook } from "./look";
import { idle } from "./motion";

afterEach(() => vi.unstubAllGlobals());

it("ends the loop of a box that left the page, or hours of chat would stay in memory", () => {
  const { host } = fakePage();
  const look = completeLook({ idle: "float" }, "chat");
  const moving = () => {
    const box = el("div");
    host.append(box);
    const played = vi.spyOn(box, "animate");
    idle(box, look);
    const loop = played.mock.results[0]!.value as Animation;
    return { box, ended: vi.spyOn(loop, "cancel") };
  };
  const [stays, leaves] = [moving(), moving()];
  leaves.box.remove();
  expect(leaves.ended).not.toHaveBeenCalled();
  idle(el("div"), completeLook({}, "chat"));
  expect(leaves.ended).toHaveBeenCalledOnce();
  expect(stays.ended).not.toHaveBeenCalled();
});
