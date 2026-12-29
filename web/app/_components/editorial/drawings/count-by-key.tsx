import { SCENE, Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  name: string;
  before: string;
  press: string;
  after: string;
}> = {
  "pt-BR": {
    title: "Um toque, e o número muda na live",
    name: "Mortes",
    before: "Na live, o contador marca 12.",
    press: "Você morre de novo e aperta as teclas que escolheu.",
    after: "Quem assiste já vê 13.",
  },
  en: {
    title: "One press, and the number changes on stream",
    name: "Deaths",
    before: "On stream, the counter says 12.",
    press: "You die again and press the keys you chose.",
    after: "Viewers already see 13.",
  },
  es: {
    title: "Una pulsación, y el número cambia en el stream",
    name: "Muertes",
    before: "En el stream, el contador marca 12.",
    press: "Mueres otra vez y pulsas las teclas que elegiste.",
    after: "Tu público ya ve 13.",
  },
};

export function CountByKey({ locale }: DrawingProps) {
  const t = COPY[locale];
  const scene = (count: number, says: string) => (
    <figure>
      <div
        className="d-count__scene"
        style={{ backgroundImage: `url(${SCENE})` }}
      >
        <span>
          {t.name} <b>{count}</b>
        </span>
      </div>
      <figcaption>{says}</figcaption>
    </figure>
  );
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-count">
        {scene(12, t.before)}
        <figure>
          <div className="d-count__keys" aria-hidden="true">
            <kbd>Ctrl</kbd>
            <kbd>Alt</kbd>
            <kbd className="is-pressed">↑</kbd>
          </div>
          <figcaption>{t.press}</figcaption>
        </figure>
        {scene(13, t.after)}
      </div>
    </>
  );
}
