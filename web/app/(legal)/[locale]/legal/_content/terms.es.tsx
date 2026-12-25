import Link from "next/link";
import {
  Callout,
  Contact,
  LegalSection,
  Todo,
} from "../_components/legal-chrome";
import {
  LEGAL_AUTHOR,
  LEGAL_CNPJ,
  LEGAL_OPERATOR,
  LEGAL_VENUE,
  TERMS_UPDATED_LABEL_ES,
  legalHref,
} from "@/lib/legal";

// Spanish translation; terms.pt.tsx is binding. Preserve published anchors and legal names.

const L = "es" as const;

export const termsHeroEs = {
  kicker: "Términos de uso",
  title: "Las reglas del juego, en lenguaje claro.",
  intro:
    "Corneta es software libre que corre en tu equipo. Estos términos dicen qué puedes hacer con ella, qué es responsabilidad tuya al transmitir y hasta dónde llega la nuestra, sin letra pequeña.",
};

export const termsSectionsEs = [
  { id: "aceitacao", title: "Aceptación de estos términos" },
  { id: "oque-e", title: "Qué es Corneta (y qué no es)" },
  { id: "licenca", title: "Licencia de uso del software" },
  { id: "terceiros", title: "Componentes de terceros" },
  { id: "login", title: "Servicio de inicio de sesión" },
  { id: "responsabilidades", title: "Tus responsabilidades" },
  { id: "plataformas", title: "Reglas de las plataformas" },
  { id: "experimental", title: "Funciones experimentales" },
  { id: "requisitos", title: "Requisitos y rendimiento" },
  { id: "garantia", title: "Ausencia de garantía" },
  { id: "responsabilidade", title: "Limitación de responsabilidad" },
  { id: "marcas", title: "Marcas y no afiliación" },
  { id: "mudancas", title: "Cambios en el software y en los términos" },
  { id: "encerramento", title: "Terminación" },
  { id: "lei", title: "Ley aplicable y jurisdicción" },
  { id: "contato", title: "Contacto" },
];

export const termsTldrEs = {
  points: [
    "El núcleo de Corneta es de código abierto con licencia MIT: puedes usarlo, estudiarlo, modificarlo y distribuirlo.",
    "No cobramos suscripción y no hay cuenta que crear; la app corre en tu equipo.",
    "Sigues siendo responsable de lo que transmites y de cumplir las reglas de cada plataforma.",
    "Las funciones marcadas como experimentales pueden fallar, cambiar o desaparecer.",
    "El software se ofrece “tal cual”, sin garantía, pero tus derechos de consumidor según la ley brasileña siguen vigentes.",
  ],
  note: "Este resumen es una cortesía de lectura y no reemplaza el texto completo de abajo.",
};

export function TermsBodyEs() {
  return (
    <>
      <LegalSection id="aceitacao" n={1} title="Aceptación de estos términos">
        <p>
          Estos términos rigen el uso de la aplicación Corneta, de este sitio y
          del servicio de inicio de sesión descrito abajo, todos ofrecidos por{" "}
          <strong>{LEGAL_OPERATOR}</strong>, inscrita en Brasil en el CNPJ con
          el nº <strong>{LEGAL_CNPJ}</strong>. Si no estás de acuerdo con ellos,
          no instales la aplicación; y si ya la instalaste, desinstálala.
        </p>
        <p>
          Aceptas estos términos al completar o cerrar la pantalla de bienvenida
          de la aplicación, donde este documento y la Política de privacidad
          aparecen como enlaces antes de cualquier uso. El instalador también
          muestra las dos referencias, y siempre están disponibles en la
          pantalla <strong>Acerca de</strong>. El registro de que pasaste por
          ese aviso se queda solo en tu equipo: no existe registro de usuario,
          cuenta ni servidor nuestro que guarde ese dato.
        </p>
        <p>
          Si usas Corneta en nombre de una empresa, un canal o un equipo,
          declaras tener poderes para aceptar estos términos en su nombre. Si
          tienes menos de 18 años, usa la aplicación con la asistencia de quien
          responde legalmente por ti.
        </p>
      </LegalSection>

      <LegalSection id="oque-e" n={2} title="Qué es Corneta (y qué no es)">
        <p>
          Corneta es una aplicación de escritorio que recibe una sola señal de
          video producida por tu OBS y la distribuye a varios destinos de
          transmisión al mismo tiempo, con seguimiento, chat unificado, alertas,
          informes y protecciones que corren en tu propio equipo.
        </p>
        <ul>
          <li>
            <strong>No reemplaza a OBS.</strong> Las escenas, la cámara, el
            audio y la composición se siguen haciendo ahí.
          </li>
          <li>
            <strong>No es un servicio de relay en la nube.</strong> No hay un
            servidor nuestro en medio de tu video: quien envía es tu equipo, con
            tu subida.
          </li>
          <li>
            <strong>No proporciona las plataformas.</strong> Tu cuenta, tus
            derechos de transmisión y tu reputación en cada servicio son tu
            relación con ese servicio.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="licenca" n={3} title="Licencia de uso del software">
        <p>
          El código del núcleo de Corneta se distribuye con la{" "}
          <strong>licencia MIT</strong>, cuyo texto acompaña al repositorio y al
          instalador, con derechos de autor de <strong>{LEGAL_AUTHOR}</strong>.
          Permite usar, copiar, modificar, combinar, publicar, distribuir,
          sublicenciar y vender copias del software, siempre que se conserven el
          aviso de derechos de autor y el aviso de permiso.
        </p>
        <p>
          Si estos términos y la licencia MIT no coinciden en lo que se refiere
          al <em>código</em>, prevalece la licencia MIT. Estos términos tratan
          del uso de la aplicación distribuida, del sitio y del servicio de
          inicio de sesión.
        </p>
      </LegalSection>

      <LegalSection id="terceiros" n={4} title="Componentes de terceros">
        <p>
          El instalador incluye programas de terceros que Corneta ejecuta como
          procesos separados, cada uno con su propia licencia, en especial{" "}
          <strong>FFmpeg</strong> (compilación con licencia GPL) y{" "}
          <strong>MediaMTX</strong>. La licencia MIT de nuestro código no
          reemplaza esas obligaciones.
        </p>
        <p>
          Si redistribuyes el instalador o una versión modificada, es
          responsabilidad tuya cumplir las licencias de esos componentes,
          incluida la publicación de los avisos y del código correspondiente
          cuando se exija. Los avisos de terceros acompañan al proyecto en el
          archivo de notices.
        </p>
      </LegalSection>

      <LegalSection id="login" n={5} title="Servicio de inicio de sesión">
        <p>
          Para que entres con tu cuenta de Kick o de Instagram, la aplicación
          usa un servicio mínimo alojado en este dominio, que completa el
          intercambio de credenciales con la plataforma. Ese servicio se ofrece
          gratis, en el estado en que se encuentra, sin compromiso de
          disponibilidad, tiempo de respuesta ni continuidad.
        </p>
        <ul>
          <li>
            Existe para el uso normal de la aplicación. Está prohibido
            automatizar llamadas en volumen, usarlo como proxy para otros
            programas, intentar extraer secretos o evadir los límites de uso.
          </li>
          <li>
            Hay un límite de intentos por dirección IP. El uso abusivo se puede
            bloquear sin aviso.
          </li>
          <li>
            Podemos cambiar, suspender o descontinuar ese servicio. Si eso pasa,
            el resto de la aplicación sigue funcionando con las claves que ya
            configuraste.
          </li>
        </ul>
        <p>
          El tratamiento de datos de ese servicio se describe en la{" "}
          <Link href={legalHref(L, "privacy")}>Política de privacidad</Link>.
        </p>
      </LegalSection>

      <LegalSection id="responsabilidades" n={6} title="Tus responsabilidades">
        <p>Al usar Corneta, te comprometes a:</p>
        <ul>
          <li>
            <strong>Tener derecho sobre lo que transmites</strong>: imagen, voz,
            música, juegos, marcas y cualquier contenido de terceros que
            aparezca en tu stream.
          </li>
          <li>
            <strong>No usar la aplicación para contenido ilícito</strong>, para
            violar los derechos de otra persona ni para transmitir desde cuentas
            que no son tuyas.
          </li>
          <li>
            <strong>Cuidar tus credenciales.</strong> Las claves y los tokens se
            quedan en la bóveda de tu sistema operativo; proteger el acceso a tu
            equipo es parte de tu papel.
          </li>
          <li>
            <strong>Cuidar los datos de quienes te ven.</strong> El nombre, el
            mensaje y el importe de una donación aparecen en tu pantalla y
            pueden aparecer en tu stream si usas el overlay. Esa decisión es
            tuya.
          </li>
          <li>
            <strong>Mantener tu entorno.</strong> El sistema, los controladores,
            OBS y la conexión son requisitos que están de tu lado.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="plataformas" n={7} title="Reglas de las plataformas">
        <p>
          Transmitir en varios servicios al mismo tiempo está permitido en
          algunas plataformas y restringido en otras, y esas reglas cambian con
          el tiempo, a veces según tu tipo de cuenta o un contrato de
          exclusividad.
        </p>
        <Callout>
          Antes de salir a transmitir por todas partes, revisa los términos de
          cada plataforma que piensas usar. Que una herramienta haga algo
          técnicamente posible no lo vuelve contractualmente permitido, y la
          consecuencia de incumplir esos términos recae sobre tu cuenta.
        </Callout>
        <p>
          Corneta no vigila, no interpreta y no garantiza que tu uso cumpla las
          reglas de terceros. Tampoco tenemos cómo restablecer las cuentas que
          ellos suspendan.
        </p>
      </LegalSection>

      <LegalSection id="experimental" n={8} title="Funciones experimentales">
        <p>
          Algunas funciones se identifican en la aplicación como{" "}
          <strong>experimentales</strong> justamente porque dependen de terceros
          o todavía no tienen una validación amplia. Pueden fallar, cambiar de
          comportamiento o desaparecer:
        </p>
        <ul>
          <li>
            <strong>TikTok, Instagram y X</strong> dependen de una habilitación
            y de flujos de las propias plataformas, que pueden no estar
            disponibles para tu cuenta.
          </li>
          <li>
            <strong>Las protecciones automáticas</strong>, como “YA VUELVO” y
            auto-bitrate, reaccionan a condiciones que se pueden detectar; aun
            así, un fallo fuera de lo previsto puede cortar tu stream.
          </li>
        </ul>
        <p>
          Que una plataforma esté en la app no garantiza que acepte la
          transmisión de tu cuenta. Haz una prueba previa con cada destino y con
          la configuración que piensas usar.
        </p>
      </LegalSection>

      <LegalSection id="requisitos" n={9} title="Requisitos y rendimiento">
        <p>
          Corneta corre en <strong>Windows, macOS y Linux</strong>. La
          aplicación recibe la señal de OBS o de otro programa compatible con
          RTMP. La configuración automática y las estadísticas integradas son
          específicas de OBS. Cada destino consume una parte de tu subida, y
          recodificar video consume CPU o GPU. La aplicación estima esas cuentas
          antes de que salgas en vivo, pero las estimaciones son estimaciones:
          el resultado depende de tu equipo, de tu red y de las propias
          plataformas.
        </p>
      </LegalSection>

      <LegalSection id="garantia" n={10} title="Ausencia de garantía">
        <p>
          Conforme a la licencia MIT, el software se proporciona{" "}
          <strong>“tal cual”</strong>, sin garantías de ningún tipo, expresas ni
          implícitas, incluidas, sin limitación, las garantías de
          comerciabilidad, idoneidad para un fin determinado y no infracción.
        </p>
        <p>
          No garantizamos que la transmisión ocurra sin interrupciones, que las
          protecciones eviten todo incidente, que las integraciones sigan
          funcionando después de cambios de terceros ni que los informes estén
          libres de imprecisiones.
        </p>
      </LegalSection>

      <LegalSection
        id="responsabilidade"
        n={11}
        title="Limitación de responsabilidad"
      >
        <p>
          En la máxima medida que permita la ley aplicable, no responderemos por
          daños indirectos, lucro cesante, pérdida de audiencia, pérdida de
          ingresos por suscripciones o donaciones, pérdida de datos, suspensión
          de cuentas en plataformas ni interrupción de la transmisión que
          deriven del uso o de la imposibilidad de usar el software.
        </p>
        <Callout>
          Esta limitación no elimina derechos que la ley no permite eliminar. Si
          usas Corneta como consumidor, el Código de Defensa del Consumidor de
          Brasil sigue siendo aplicable, igual que los supuestos legales de dolo
          y culpa grave.
        </Callout>
      </LegalSection>

      <LegalSection id="marcas" n={12} title="Marcas y no afiliación">
        <p>
          Twitch, YouTube, Kick, Facebook, TikTok, Instagram, X, OBS,
          Streamlabs, StreamElements y los demás nombres citados son marcas de
          sus respectivos titulares, usadas aquí solo para identificar
          compatibilidad. Corneta{" "}
          <strong>no está afiliada, patrocinada ni respaldada</strong> por
          ninguna de esas empresas.
        </p>
        <p>
          El nombre “Corneta”, el símbolo de la corneta y la identidad visual
          del proyecto son de {LEGAL_OPERATOR}. La licencia MIT cubre el código,
          no la marca: si distribuyes una versión modificada, no la presentes
          como si fuera la Corneta oficial.
        </p>
      </LegalSection>

      <LegalSection
        id="mudancas"
        n={13}
        title="Cambios en el software y en los términos"
      >
        <p>
          Corneta está en desarrollo activo. Se pueden agregar, cambiar o quitar
          funciones, y las versiones nuevas pueden exigir pasos de
          reconfiguración. Estos términos se pueden actualizar para acompañar
          esos cambios; la fecha de revisión del inicio indica la versión
          vigente, hoy la del {TERMS_UPDATED_LABEL_ES}.
        </p>
        <p>
          Las correcciones de redacción valen desde su publicación. En cambio,
          un cambio <strong>material</strong> (empezar a cobrar por algo que hoy
          es gratis, pedir un permiso nuevo en tus cuentas o restringir el
          servicio de inicio de sesión) hace que la aplicación te avise de
          nuevo, con estos documentos a mano, antes de continuar. Seguir
          usándola después de ese aviso significa que aceptas la versión
          publicada.
        </p>
      </LegalSection>

      <LegalSection id="encerramento" n={14} title="Terminación">
        <p>
          Puedes terminar la relación en cualquier momento desinstalando la
          aplicación: no hay cuenta que cancelar ni suscripción que interrumpir.
          Podemos suspender el acceso al servicio de inicio de sesión en caso de
          abuso, y podemos descontinuar el sitio o el servicio. Los derechos que
          concede la licencia MIT sobre las versiones que ya tienes se
          mantienen.
        </p>
      </LegalSection>

      <LegalSection id="lei" n={15} title="Ley aplicable y jurisdicción">
        <p>
          Estos términos se rigen por las leyes de la República Federativa de
          Brasil. Para resolver controversias se eligen los tribunales de{" "}
          {LEGAL_VENUE ? (
            <strong>{LEGAL_VENUE}</strong>
          ) : (
            <Todo locale={L}>sede de los tribunales</Todo>
          )}
          , sin perjuicio del derecho del consumidor a demandar en los
          tribunales de su domicilio.
        </p>
      </LegalSection>

      <LegalSection id="contato" n={16} title="Contacto">
        <p>
          Si tienes dudas sobre estos términos, sobre las licencias o sobre el
          uso de la marca, escríbenos a <Contact locale={L} />. Para asuntos de
          datos personales, consulta la{" "}
          <Link href={legalHref(L, "privacy")}>Política de privacidad</Link>.
        </p>
      </LegalSection>
    </>
  );
}
