import { Unbroken } from "../unbroken";
import { SCENE, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  obs: string;
  viewers: string;
  gone: string;
  card: string;
  marks: readonly [string, string, string];
  notes: readonly [string, string, string];
}> = {
  "pt-BR": {
    obs: "O que o OBS manda",
    viewers: "O que chega nas plataformas",
    gone: "nada",
    card: "JÁ VOLTO",
    marks: ["O OBS para.", "O OBS volta.", "Sua imagem volta."],
    notes: [
      "Depois de 0,6 s sem imagem, a tela JÁ VOLTO entra sozinha.",
      "A Corneta espera o próximo quadro-chave, pra não mandar imagem quebrada.",
      "A live nunca caiu: foi uma só do começo ao fim.",
    ],
  },
  en: {
    obs: "What OBS sends",
    viewers: "What reaches the platforms",
    gone: "nothing",
    card: "BE RIGHT BACK",
    marks: ["OBS stops.", "OBS is back.", "Your picture is back."],
    notes: [
      "After 0.6 s without a picture, the BE RIGHT BACK screen comes in by itself.",
      "Corneta waits for the next keyframe, so it never sends a broken picture.",
      "The stream never dropped: it was a single one from start to finish.",
    ],
  },
  es: {
    obs: "Lo que manda OBS",
    viewers: "Lo que llega a las plataformas",
    gone: "nada",
    card: "YA VUELVO",
    marks: ["OBS se detiene.", "OBS vuelve.", "Tu imagen vuelve."],
    notes: [
      "Después de 0,6 s sin imagen, la pantalla YA VUELVO entra sola.",
      "Corneta espera el siguiente fotograma clave, para no mandar una imagen rota.",
      "El stream nunca se cayó: fue uno solo de principio a fin.",
    ],
  },
};

const picture = { backgroundImage: `url(${SCENE})` };

export function PauseTakeover({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-pause">
      <div className="d-pause__lines">
        <p>{t.obs}</p>
        <div className="d-pause__line">
          <span style={picture} />
          <span className="is-gone">{t.gone}</span>
          <span style={picture} />
        </div>
        <p>{t.viewers}</p>
        <div className="d-pause__line is-viewers">
          <span style={picture} />
          <span className="is-card">{t.card}</span>
          <span style={picture} />
        </div>
        <div className="d-pause__marks" aria-hidden="true">
          <b>1</b>
          <b>2</b>
          <b>3</b>
        </div>
      </div>
      <ol className="d-pause__notes">
        {t.marks.map((mark, index) => (
          <li key={mark}>
            <strong>{mark}</strong> <Unbroken>{t.notes[index]}</Unbroken>
          </li>
        ))}
      </ol>
    </div>
  );
}
