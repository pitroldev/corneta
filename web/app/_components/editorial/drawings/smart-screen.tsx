import type { Copy, DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  text: string;
  more: string;
  app: string;
  run: string;
  stop: string;
}> = {
  "pt-BR": {
    title: "O Windows protegeu o computador",
    text: "O Microsoft Defender SmartScreen impediu a inicialização de um aplicativo não reconhecido.",
    more: "Mais informações",
    app: "Aplicativo",
    run: "Executar assim mesmo",
    stop: "Não executar",
  },
  en: {
    title: "Windows protected your PC",
    text: "Microsoft Defender SmartScreen prevented an unrecognized app from starting.",
    more: "More info",
    app: "App",
    run: "Run anyway",
    stop: "Don't run",
  },
  es: {
    title: "Windows protegió su PC",
    text: "Microsoft Defender SmartScreen impidió el inicio de una aplicación desconocida.",
    more: "Más información",
    app: "Aplicación",
    run: "Ejecutar de todas formas",
    stop: "No ejecutar",
  },
};

/** The blue Windows notice, before and after its small link is pressed. */
export function SmartScreen({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <ol className="d-smart">
      <li>
        <i className="d-number">1</i>
        <div>
          <b>{t.title}</b>
          <p>{t.text}</p>
          <p className="d-smart__link">{t.more}</p>
          <span className="d-smart__buttons">
            <span>{t.stop}</span>
          </span>
        </div>
      </li>
      <li>
        <i className="d-number">2</i>
        <div>
          <b>{t.title}</b>
          <p>{t.text}</p>
          <p>{t.app}: Corneta-setup.exe</p>
          <span className="d-smart__buttons">
            <span className="is-pick">{t.run}</span>
            <span>{t.stop}</span>
          </span>
        </div>
      </li>
    </ol>
  );
}
