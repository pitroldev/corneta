import { Title, type Copy, type DrawingProps } from "./parts";

const COPY: Copy<{
  title: string;
  window: string;
  macs: readonly [field: string, value: string, get: string][];
}> = {
  "pt-BR": {
    title: "Menu da maçã, no canto da tela, e Sobre Este Mac",
    window: "Sobre Este Mac",
    macs: [
      ["Chip", "Apple M4", "Baixe o de Apple Silicon"],
      ["Processador", "Intel Core i5", "Baixe o de Intel"],
    ],
  },
  en: {
    title: "The Apple menu, in the corner of the screen, then About This Mac",
    window: "About This Mac",
    macs: [
      ["Chip", "Apple M4", "Get the Apple Silicon one"],
      ["Processor", "Intel Core i5", "Get the Intel one"],
    ],
  },
  es: {
    title: "El menú de la manzana, en la esquina, y Acerca de este Mac",
    window: "Acerca de este Mac",
    macs: [
      ["Chip", "Apple M4", "Descarga el de Apple Silicon"],
      ["Procesador", "Intel Core i5", "Descarga el de Intel"],
    ],
  },
};

export function MacChip({ locale }: DrawingProps) {
  const t = COPY[locale];
  return (
    <>
      <Title>{t.title}</Title>
      <div className="d-macs">
        {t.macs.map(([field, value, get]) => (
          <figure key={field}>
            <div>
              <p>
                <i />
                <i />
                <i />
                {t.window}
              </p>
              <dl>
                <dt>{field}</dt>
                <dd>{value}</dd>
              </dl>
            </div>
            <figcaption>{get}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}
