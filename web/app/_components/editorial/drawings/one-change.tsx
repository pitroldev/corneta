import { cn } from "../../ui";
import { Steps, type Told } from "./in-three-steps";
import { SCENE, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<Told & { test: string; before: string; after: string }> = {
  "pt-BR": {
    title: "Uma mudança por vez, pra saber o que resolveu",
    steps: [
      ["Mude uma coisa só.", "Deixe as outras como estão."],
      ["Faça uma live curta.", "Repita a cena que travou."],
      [
        "Compare o mesmo número.",
        "Melhorou? Fica assim. Não melhorou? Volte e tente a próxima.",
      ],
    ],
    test: "TESTE",
    before: "antes",
    after: "depois",
  },
  en: {
    title: "One change at a time, so you know what fixed it",
    steps: [
      ["Change just one thing.", "Leave the others as they are."],
      ["Do a short stream.", "Repeat the scene that froze."],
      [
        "Compare the same number.",
        "Better? Keep it. Not better? Undo it and try the next one.",
      ],
    ],
    test: "TEST",
    before: "before",
    after: "after",
  },
  es: {
    title: "Un cambio a la vez, para saber qué lo resolvió",
    steps: [
      ["Cambia una sola cosa.", "Deja las demás como están."],
      ["Haz un stream corto.", "Repite la escena que se trabó."],
      [
        "Compara el mismo número.",
        "¿Mejoró? Déjalo así. ¿No mejoró? Vuelve atrás y prueba lo siguiente.",
      ],
    ],
    test: "PRUEBA",
    before: "antes",
    after: "después",
  },
};

/** Which frames went missing in the example, before the change. */
const LOST = [2, 3, 6];

export function OneChange({ locale }: DrawingProps) {
  const t = COPY[locale];
  const belt = (says: string, lost: readonly number[]) => (
    <span key={says}>
      {says}
      <span className="d-line__belt">
        {Array.from({ length: 8 }, (_, frame) => (
          <i key={frame} className={cn(lost.includes(frame) && "is-lost")} />
        ))}
      </span>
    </span>
  );
  return (
    <Steps
      {...t}
      pictures={[
        <span key="settings" className="d-steps__sliders">
          <i />
          <i className="is-moved" />
          <i />
        </span>,
        <span key="stream" className="d-steps__card">
          <span style={{ backgroundImage: `url(${SCENE})` }}>
            <b>{t.test}</b>
          </span>
        </span>,
        <span key="numbers" className="d-steps__belts">
          {belt(t.before, LOST)}
          {belt(t.after, [])}
        </span>,
      ]}
    />
  );
}
