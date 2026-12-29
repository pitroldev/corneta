import { Title, type Copy, type DrawingProps } from "./parts";

type Item = readonly [what: string, where: string];

const COPY: Copy<{
  stays: string;
  leaves: string;
  staying: readonly Item[];
  leaving: readonly Item[];
}> = {
  "pt-BR": {
    stays: "Fica no seu PC",
    leaves: "Sai do seu PC",
    staying: [
      ["Chaves e logins", "no cofre do sistema"],
      ["Gravações e cortes", "na pasta que você escolher"],
      ["Chat e alertas das lives", "no histórico do app"],
      ["Relatórios e ajustes", "em arquivos do app"],
    ],
    leaving: [
      ["Imagem e som da live", "direto pras plataformas que você ligou"],
      [
        "Título, tags e o que você escreve no chat",
        "pra plataforma da conta conectada",
      ],
      ["Aviso de que a Corneta quebrou", "sem nada da live; dá pra desligar"],
      ["Como você usa o app", "só se você ligar"],
    ],
  },
  en: {
    stays: "Stays on your PC",
    leaves: "Leaves your PC",
    staying: [
      ["Keys and sign-ins", "in the system vault"],
      ["Recordings and clips", "in the folder you pick"],
      ["Chat and alerts from your streams", "in the app's history"],
      ["Reports and settings", "in the app's files"],
    ],
    leaving: [
      [
        "The stream's picture and sound",
        "straight to the platforms you turned on",
      ],
      [
        "Title, tags and what you type in chat",
        "to the platform of the connected account",
      ],
      [
        "A notice that Corneta crashed",
        "nothing from the stream; you can turn it off",
      ],
      ["How you use the app", "only if you turn it on"],
    ],
  },
  es: {
    stays: "Se queda en tu PC",
    leaves: "Sale de tu PC",
    staying: [
      ["Claves y sesiones", "en la bóveda del sistema"],
      ["Grabaciones y clips", "en la carpeta que elijas"],
      ["Chat y alertas de tus streams", "en el historial de la app"],
      ["Informes y ajustes", "en archivos de la app"],
    ],
    leaving: [
      ["Imagen y sonido del stream", "directo a las plataformas que activaste"],
      [
        "Título, etiquetas y lo que escribes en el chat",
        "a la plataforma de la cuenta conectada",
      ],
      [
        "Aviso de que Corneta falló",
        "sin nada del stream; lo puedes desactivar",
      ],
      ["Cómo usas la app", "solo si lo activas"],
    ],
  },
};

export function StaysOnPc({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <div className="d-stays">
      {(
        [
          [t.stays, t.staying],
          [t.leaves, t.leaving],
        ] as const
      ).map(([title, items]) => (
        <section key={title}>
          <Title>{title}</Title>
          <ul>
            {items.map(([what, where]) => (
              <li key={what}>
                <strong>{what}</strong>
                <span>{where}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
