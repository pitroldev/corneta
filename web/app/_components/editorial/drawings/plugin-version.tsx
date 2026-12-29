import { Puzzle } from "lucide-react";
import { Steps, type Told } from "./in-three-steps";
import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<Told> = {
  "pt-BR": {
    title: "Por que um plugin pode parar do nada",
    steps: [
      ["O plugin mora dentro do OBS.", "Ele foi feito pra uma versão."],
      ["O OBS se atualiza.", "A peça pode não encaixar mais."],
      ["O autor atualiza o plugin.", "Até lá, ele pode não mandar a sua live."],
    ],
  },
  en: {
    title: "Why a plugin can stop out of nowhere",
    steps: [
      ["The plugin lives inside OBS.", "It was made for one version."],
      ["OBS updates.", "The piece may no longer fit."],
      [
        "The author updates the plugin.",
        "Until then, it may not send your stream.",
      ],
    ],
  },
  es: {
    title: "Por qué un plugin puede parar de la nada",
    steps: [
      ["El plugin vive dentro de OBS.", "Se hizo para una versión."],
      ["OBS se actualiza.", "La pieza puede dejar de encajar."],
      [
        "El autor actualiza el plugin.",
        "Hasta entonces, puede no mandar tu stream.",
      ],
    ],
  },
};

export function PluginVersion({ locale }: DrawingProps) {
  const obs = (version: number, fits: boolean) => (
    <span key={`${version}${fits}`} className="d-steps__plugin">
      <b className="d-program">OBS {version}</b>
      <span className={fits ? undefined : "is-out"}>
        <Puzzle />
      </span>
    </span>
  );
  return (
    <Steps
      {...COPY[locale]}
      pictures={[obs(32, true), obs(33, false), obs(33, true)]}
    />
  );
}
