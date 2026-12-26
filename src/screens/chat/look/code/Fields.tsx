/** What a Streamlabs theme leaves to whoever uses it, as controls instead of code. */
import { ImagePlus } from "lucide-react";
import { useMemo, useState } from "react";
import { Select } from "../../../../components/Select";
import { Button, Input } from "../../../../components/ui";
import { api } from "../../../../lib/api";
import { useT } from "../../../../lib/i18n";
import { toast } from "../../../../lib/toast";
import { draftInputProps, useDraft } from "../../../../lib/useDraft";
import { errMsg } from "../../../../lib/utils";
import { textOf, withText } from "../../../../overlay/code/edit";
import {
  readFields,
  withField,
  type Field as ThemeOption,
} from "../../../../overlay/code/fields";
import { areaOf, MOTION, type Motion } from "../../../../overlay/code/options";
import { HEX } from "../../../../overlay/color";
import { keepFile } from "../../../../overlay/rules";
import type { OwnCode } from "../../../../overlay/saved";
import { colorName } from "../../../../overlay/surprise";
import { Field, Group, GroupTitle } from "../controls";
import { Amount, Paint } from "../Options";
import { useStudio } from "../studio";

export function ThemeFields() {
  const t = useT();
  const { writing } = useStudio();
  const json = textOf(writing.now, "fields");
  const fields = useMemo(() => readFields(json) ?? [], [json]);
  if (!fields.length) return null;
  return (
    <Group>
      <GroupTitle>{t("look.code.fields")}</GroupTitle>
      {fields.map((field) => (
        <ThemeField
          key={field.key}
          field={field}
          onChange={(value) =>
            writing.edit((code) =>
              withText(
                code,
                "fields",
                withField(textOf(code, "fields"), field.key, value),
              ),
            )
          }
        />
      ))}
    </Group>
  );
}

interface Props {
  field: ThemeOption;
  onChange: (value: string) => void;
}
const nothing = () => {};

function ThemeField({ field, onChange }: Props) {
  const t = useT();
  const { look } = useStudio();
  const { kind, label, value, options = [], min = 0, max = 100 } = field;
  switch (kind) {
    case "color":
      return HEX.test(value) ? (
        <Paint
          label={label}
          value={value.toLowerCase()}
          tokens={[
            ...new Set([look.accent, look.accent2, "#ffffff", "#000000"]),
          ]}
          named={(hex) => t(`chat.color.${colorName(hex)}`)}
          onPreview={nothing}
          onChange={onChange}
        />
      ) : (
        <Typed field={field} onChange={onChange} />
      );
    case "slider":
      return (
        <Amount
          label={label}
          value={parseFloat(value) || 0}
          min={min}
          max={max}
          step={field.step}
          text={String}
          onPreview={nothing}
          onChange={(next) => onChange(String(next))}
        />
      );
    case "choice":
      return (
        <Field label={label}>
          <Select
            size="sm"
            // A value may be empty, which this list keeps for itself.
            value={String(options.findIndex((one) => one.value === value))}
            options={options.map((one, i) => ({
              value: String(i),
              label: one.label,
            }))}
            onChange={(at) => onChange(options[Number(at)]!.value)}
            aria-label={label}
          />
        </Field>
      );
    default:
      return <Typed field={field} onChange={onChange} />;
  }
}

function Typed({ field, onChange }: Props) {
  const { kind, label, value } = field;
  const draft = useDraft(value, onChange);
  return (
    <Field label={label}>
      <div className="flex gap-1.5">
        <Input
          {...draftInputProps(draft)}
          spellCheck={false}
          aria-label={label}
          className="h-9 min-w-0 flex-1"
        />
        {(kind === "image" || kind === "sound") && (
          <OwnFile sound={kind === "sound"} onPicked={onChange} />
        )}
      </div>
    </Field>
  );
}

function OwnFile({
  sound,
  onPicked,
}: {
  sound: boolean;
  onPicked: (address: string) => void;
}) {
  const t = useT();
  const { settings, save } = useStudio();
  const [asking, setAsking] = useState(false);
  const pick = async () => {
    setAsking(true);
    try {
      const own = await api.overlayMediaPick(sound);
      if (!own) return;
      save({ overlayMedia: keepFile(settings, own) });
      onPicked(`/media/${own.file}`);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setAsking(false);
    }
  };
  return (
    <Button
      size="sm"
      className="h-9 px-2.5"
      loading={asking}
      title={t(sound ? "look.code.sound" : "look.code.image")}
      onClick={() => void pick()}
    >
      <ImagePlus className="size-4" aria-hidden />
    </Button>
  );
}

const pixels = (n: number) => `${n} px`;

/** The room the theme was drawn for, which on Streamlabs is the size of the source in OBS. */
export function ThemeSize() {
  const t = useT();
  const { surface, writing } = useStudio();
  const area = areaOf(surface, writing.now);
  const put = (patch: OwnCode) =>
    writing.edit((code) => ({ ...code, ...patch }));
  const amount = (id: "width" | "height", min: number, max: number) => (
    <Amount
      label={t(`look.code.${id}`)}
      value={area[id]}
      min={min}
      max={max}
      step={10}
      text={pixels}
      onReset={
        writing.now[id] === undefined
          ? undefined
          : () => put({ [id]: undefined })
      }
      onPreview={nothing}
      onChange={(next) => put({ [id]: next })}
    />
  );
  return (
    <Group>
      <GroupTitle>{t("look.code.area")}</GroupTitle>
      {amount("width", 100, 1920)}
      {amount("height", 50, 1080)}
    </Group>
  );
}

const from = (name: string, ends: string) =>
  ends.split(" ").map((end) => name + end);
const SIDES = " Down Left Right Up";
/** The ones Streamlabs lists, which its themes also count on. */
const MOVES: Record<keyof Motion, readonly string[]> = {
  show: [
    ...["fadeIn", "bounceIn", "zoomIn"].flatMap((name) => from(name, SIDES)),
    ...from("slideIn", SIDES.trim()),
    ...from("fadeIn", "DownBig LeftBig RightBig UpBig"),
    ...["rotateIn", "flipInX", "flipInY", "lightSpeedIn", "rollIn"],
    ...["jackInTheBox", "flip", "tada", "rubberBand", "swing", "wobble"],
    ...["jello", "shake", "heartBeat", "bounce", "flash", "pulse"],
  ],
  hide: [
    ...["fadeOut", "bounceOut", "zoomOut"].flatMap((name) => from(name, SIDES)),
    ...from("slideOut", SIDES.trim()),
    ...from("fadeOut", "DownBig LeftBig RightBig UpBig"),
    ...["rotateOut", "flipOutX", "flipOutY", "lightSpeedOut", "rollOut"],
    "hinge",
  ],
  letters: [
    ...["bounce", "pulse", "rubberBand", "tada", "wave", "wiggle", "wobble"],
  ],
};
/** `fadeInDown` as people read it, and as Streamlabs writes it. */
const spaced = (name: string) =>
  name
    .replace(/(?=[A-Z])/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase());

export function ThemeMotion() {
  const t = useT();
  const { writing, play, leave } = useStudio();
  return (
    <Group>
      <GroupTitle>{t("look.code.motion")}</GroupTitle>
      {(Object.keys(MOVES) as (keyof Motion)[]).map((id) => (
        <Field key={id} label={t(`look.code.${id}`)}>
          <Select
            size="sm"
            value={writing.now[id] ?? MOTION[id]}
            options={["none", ...MOVES[id]].map((value) => ({
              value,
              label:
                value === "none" ? t("look.code.letters.none") : spaced(value),
            }))}
            onChange={(next) => {
              writing.edit((code) => ({
                ...code,
                [id]: next === MOTION[id] ? undefined : next,
              }));
              if (id === "hide") leave();
              else play({ quiet: true });
            }}
            aria-label={t(`look.code.${id}`)}
          />
        </Field>
      ))}
    </Group>
  );
}
