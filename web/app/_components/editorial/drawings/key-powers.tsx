import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  can: string;
  cannot: string;
  does: readonly string[];
  doesNot: readonly string[];
}> = {
  "pt-BR": {
    title: "Se alguém pegar a sua chave",
    can: "Essa pessoa consegue",
    cannot: "Ela não consegue",
    does: [
      "Entrar ao vivo no seu canal.",
      "Passar qualquer vídeo em seu nome.",
      "Fazer isso de qualquer lugar.",
    ],
    doesNot: [
      "Entrar na sua conta.",
      "Trocar a sua senha.",
      "Ler as suas mensagens.",
    ],
  },
  en: {
    title: "If someone gets your key",
    can: "They can",
    cannot: "They can't",
    does: [
      "Go live on your channel.",
      "Show any video in your name.",
      "Do it from anywhere.",
    ],
    doesNot: [
      "Sign in to your account.",
      "Change your password.",
      "Read your messages.",
    ],
  },
  es: {
    title: "Si alguien consigue tu clave",
    can: "Esa persona puede",
    cannot: "No puede",
    does: [
      "Salir en vivo en tu canal.",
      "Mostrar cualquier video en tu nombre.",
      "Hacerlo desde cualquier lugar.",
    ],
    doesNot: [
      "Entrar en tu cuenta.",
      "Cambiar tu contraseña.",
      "Leer tus mensajes.",
    ],
  },
};

export function KeyPowers({ locale }: DrawingProps) {
  const t = COPY[locale];
  const list = (title: string, items: readonly string[], mark: string) => (
    <section>
      <b>{title}</b>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={mark} />
            </svg>
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="d-powers">
      <Title>{t.title}</Title>
      <div>
        {list(t.can, t.does, "m5 12.5 5 5L20 7")}
        {list(t.cannot, t.doesNot, "m6 6 12 12M18 6 6 18")}
      </div>
    </div>
  );
}
