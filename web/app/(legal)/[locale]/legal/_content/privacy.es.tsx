import Link from "next/link";
import { TelemetryPreference } from "@/app/_components/telemetry-preference";
import {
  Callout,
  Contact,
  LegalSection,
  LegalTable,
  Todo,
} from "../_components/legal-chrome";
import {
  LEGAL_AUTHOR,
  LEGAL_CNPJ,
  LEGAL_HOST,
  LEGAL_OPERATOR,
  LEGAL_UPDATED_LABEL_ES,
  legalHref,
} from "@/lib/legal";

// Spanish translation; privacy.pt.tsx is binding. Preserve published anchors and legal names.

const L = "es" as const;

export const privacyHeroEs = {
  kicker: "Política de privacidad",
  title: "El contenido de tu stream se queda donde estás: en tu PC.",
  intro:
    "Corneta es una app de escritorio que corre en tu equipo. Esta política explica, en detalle y sin rodeos, qué pasa con los datos en el sitio, en la API de inicio de sesión y dentro de la aplicación, incluido lo que decidimos no recopilar.",
};

export const privacySectionsEs = [
  { id: "responsavel", title: "Quién es el responsable" },
  { id: "escopo", title: "A qué se aplica esta política" },
  { id: "principio", title: "El principio: Corneta es local" },
  { id: "site", title: "Datos en el sitio" },
  { id: "api", title: "Datos en la API de inicio de sesión" },
  { id: "app", title: "Datos en tu equipo" },
  { id: "bases", title: "Bases legales" },
  { id: "google", title: "Datos de Google y de YouTube" },
  { id: "terceiros", title: "Terceros y conexiones de la app" },
  { id: "internacional", title: "Transferencia internacional" },
  { id: "retencao", title: "Cuánto tiempo guardamos los datos" },
  { id: "seguranca", title: "Seguridad" },
  { id: "direitos", title: "Tus derechos" },
  { id: "espectadores", title: "Datos de tus espectadores" },
  { id: "criancas", title: "Niños y adolescentes" },
  { id: "cookies", title: "Cookies y preferencias locales" },
  { id: "mudancas", title: "Cambios en esta política" },
];

export const privacyTldrEs = {
  points: [
    "Corneta no crea cuentas ni pide registro. En la app, los datos de uso solo se envían si los activas. Los informes de fallos vienen activados cuando no hay una elección anterior y se pueden desactivar. Tus elecciones anteriores se mantienen.",
    "Las claves de transmisión y los tokens se quedan en la bóveda de credenciales de tu sistema operativo, nunca en nuestros servidores.",
    "Los ajustes, el chat, las alertas y los informes del stream se quedan en archivos en tu equipo.",
    "Solo los inicios de sesión de Kick y de Instagram pasan por nuestros servidores, de paso y sin guardarse. Twitch y YouTube hablan directo con tu app.",
    "Este sitio mide solo la ruta, el idioma, los clics de descarga y los errores técnicos, sin cookies de analítica, repetición de sesión, texto de la página ni vínculo con la aplicación; puedes desactivar esas métricas más abajo.",
  ],
  note: "Este resumen es una cortesía de lectura y no reemplaza el texto completo de abajo.",
};

export function PrivacyBodyEs() {
  return (
    <>
      <LegalSection id="responsavel" n={1} title="Quién es el responsable">
        <p>
          El responsable del tratamiento de los datos descritos aquí (el
          “controlador”, en el lenguaje de la Ley General de Protección de Datos
          de Brasil, la Lei nº 13.709/2018, o LGPD) es{" "}
          <strong>{LEGAL_OPERATOR}</strong>, inscrita en el CNPJ con el nº{" "}
          <strong>{LEGAL_CNPJ}</strong>, que opera este sitio y la API de inicio
          de sesión.
        </p>
        <p>
          El software Corneta se distribuye con licencia MIT y sus derechos de
          autor pertenecen a <strong>{LEGAL_AUTHOR}</strong>, autor del
          proyecto. La autoría del código y la operación del servicio son cosas
          distintas: quien responde por los datos tratados aquí es la empresa de
          arriba.
        </p>
        <p>
          Para cualquier asunto de privacidad, incluido el ejercicio de tus
          derechos, el canal de atención al titular es <Contact locale={L} />.
        </p>
        <Callout>
          Dicho claro: la empresa es lo bastante pequeña como para que la ley no
          le exija nombrar un delegado de protección de datos (en Brasil, el
          “encarregado de dados”), siempre que exista un canal abierto contigo,
          que es el correo de arriba. Eso está en la Resolución CD/ANPD nº
          2/2022. Si algún día se nombra un delegado, su nombre aparecerá aquí.
        </Callout>
      </LegalSection>

      <LegalSection id="escopo" n={2} title="A qué se aplica esta política">
        <p>
          Esta política cubre tres cosas distintas, y la diferencia importa:
        </p>
        <ul>
          <li>
            <strong>Este sitio</strong>: las páginas públicas que presentan
            Corneta y ofrecen la descarga, y la página que usa tu teléfono como
            cámara.
          </li>
          <li>
            <strong>La API de inicio de sesión</strong>: un servicio mínimo en
            este mismo dominio que ayuda a la aplicación a completar los inicios
            de sesión de Kick y de Instagram y a descubrir qué proveedores están
            disponibles.
          </li>
          <li>
            <strong>La aplicación Corneta</strong>: el programa que instalas en
            Windows, macOS o Linux y ejecutas en tu propio equipo.
          </li>
        </ul>
        <p>
          No cubrimos las plataformas de transmisión (Twitch, YouTube, Kick,
          Facebook y otras), los agregadores de alertas (Streamlabs,
          StreamElements) ni OBS. Cada uno tiene su propia política, y es con
          ellos con quienes tratas los datos que quedan bajo su cuidado.
        </p>
      </LegalSection>

      <LegalSection id="principio" n={3} title="El principio: Corneta es local">
        <p>
          Corneta se construyó para distribuir tu transmisión desde tu equipo,
          sin pasar el video por una nube propia. No es una promesa de
          marketing: es la arquitectura. El video sale de OBS, entra en Corneta
          y va directo de tu equipo a cada plataforma de destino.
        </p>
        <p>
          Como consecuencia, <strong>no recibimos</strong> tu video, tu audio,
          tus claves de transmisión, tu chat, tus alertas ni tus informes. No
          existe un panel nuestro donde aparezcan esos datos, porque nunca
          llegan hasta nosotros.
        </p>
        <Callout>
          En la aplicación,{" "}
          <strong>los datos de uso dependen de que los actives</strong>, por
          separado de la aceptación de los términos. Sin una elección anterior,
          esa finalidad queda desactivada. Los informes de fallos quedan
          activados cuando no hay una elección anterior y se pueden desactivar.
          La base prevista para el uso es el consentimiento (art. 7º, I); para
          los fallos, la hipótesis es el interés legítimo (art. 7º, IX), sujeta
          a la evaluación del controlador y no a una aprobación automática del
          software. Puedes revocar la activación del uso u oponerte al envío de
          fallos en Ajustes, sin perder funciones de Corneta. Tus elecciones
          anteriores se mantienen; cerrar el aviso no activa los datos de uso.
          En el primer uso con alguna finalidad activa se crea un UUID aleatorio
          de instalación. Desactivar las dos detiene los envíos nuevos, pero no
          borra los datos ya recibidos por el operador. Copia el UUID antes de
          regenerar el identificador o de reiniciar la app con las dos
          desactivadas, si quieres pedir su eliminación. Puedes comprobar este
          comportamiento en el código fuente.
        </Callout>
      </LegalSection>

      <LegalSection id="site" n={4} title="Datos en el sitio">
        <p>
          Las páginas de este sitio no tienen formulario de registro, boletín,
          chat de atención, píxel de publicidad ni perfil de usuario. Las
          fuentes tipográficas las sirve el propio sitio, así que tu visita no
          genera peticiones a servicios de fuentes de terceros.
        </p>
        <p>
          Usamos PostHog en modo sin cookies para medir solo la ruta y el idioma
          visitados, qué botón de descarga se usó y los fallos técnicos con los
          datos sensibles eliminados, junto con el entorno y la versión de la
          compilación. No recopilamos la query string, el fragmento de la URL,
          texto visible, campos escritos, repetición de sesión, mapas de calor,
          captura automática ni rendimiento de red. El navegador no recibe un
          identificador persistente de analítica, no creamos perfiles y no
          vinculamos la visita al UUID opcional de la instalación de la
          aplicación.
        </p>
        <p>
          La conexión revela la IP al proveedor durante el transporte, como toda
          petición de internet, pero el proyecto está configurado para
          descartarla al recibirla y no usar geolocalización. Respetamos Do Not
          Track y Global Privacy Control. También puedes detener las métricas
          nuevas en cualquier momento con el control de la sección 16.
        </p>
        <p>
          Como en cualquier sitio, el servidor que lo entrega registra datos
          técnicos de acceso: dirección IP, fecha y hora, página solicitada,
          código de respuesta e información del navegador. Esos registros los
          genera y mantiene el proveedor de alojamiento,{" "}
          {LEGAL_HOST ? (
            <strong>{LEGAL_HOST}</strong>
          ) : (
            <Todo locale={L}>proveedor de alojamiento</Todo>
          )}
          , en calidad de operador, y sirven para entregar el sitio, mantener la
          seguridad y diagnosticar fallos.
        </p>
        <p>
          Solo la página de la cámara del teléfono pide acceso a tu cámara. La
          imagen va del teléfono directo a tu equipo, por la red local, sin
          pasar por nuestros servidores: no la vemos ni la guardamos. Esa página
          no tiene métricas, y la clave que viene en el enlace del QR no llega
          al servidor del sitio.
        </p>
        <p>
          El botón de descarga apunta al instalador. Al descargarlo, el
          proveedor que aloja el archivo puede registrar el mismo tipo de dato
          técnico de acceso.
        </p>
      </LegalSection>

      <LegalSection id="api" n={5} title="Datos en la API de inicio de sesión">
        <p>
          Para que entres con tu cuenta y uses el chat, las alertas y la
          creación automática de la transmisión, la aplicación necesita
          completar un flujo de inicio de sesión (OAuth) con cada plataforma.
          Twitch y YouTube hablan <strong>directamente</strong> con tu equipo;
          Kick e Instagram exigen un secreto de servidor, y por eso pasan por
          aquí.
        </p>

        <LegalTable>
          <table>
            <thead>
              <tr>
                <th scope="col">Ruta</th>
                <th scope="col">Qué recibe</th>
                <th scope="col">Qué hacemos</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>GET /api/v1/bootstrap</code>
                </td>
                <td>Nada más que la propia petición.</td>
                <td>
                  Responde qué proveedores de inicio de sesión están activos y
                  sus identificadores públicos de cliente. Sin datos personales.
                </td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/health</code>
                </td>
                <td>Nada más que la propia petición.</td>
                <td>Responde si el servicio está en pie.</td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/exchange</code>
                </td>
                <td>
                  El código de autorización temporal de Kick, el verificador
                  PKCE y la dirección de retorno.
                </td>
                <td>
                  Lo reenvía a <code>id.kick.com</code> junto con el secreto del
                  cliente y devuelve los tokens a tu aplicación.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/refresh</code>
                </td>
                <td>El token de renovación de Kick.</td>
                <td>
                  Pide un token nuevo a Kick y lo devuelve a tu aplicación.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/revoke</code>
                </td>
                <td>El token de Kick, cuando cierras sesión.</td>
                <td>Le pide a Kick que cancele el token.</td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/oauth/instagram/start</code>
                </td>
                <td>El desafío PKCE creado por tu aplicación.</td>
                <td>
                  Lleva tu navegador a la pantalla de inicio de sesión de Meta.
                </td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/oauth/instagram/callback</code>
                </td>
                <td>
                  El código de autorización temporal de Meta y el desafío PKCE.
                </td>
                <td>
                  Firma el código y devuelve el navegador a tu aplicación.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/instagram/exchange</code>
                </td>
                <td>El código firmado y el verificador PKCE.</td>
                <td>
                  Reenvía el código a <code>graph.facebook.com</code> junto con
                  el secreto del cliente y devuelve el token a tu aplicación.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/instagram/refresh</code>
                </td>
                <td>El token actual de Instagram.</td>
                <td>
                  Pide un token nuevo a Meta y lo devuelve a tu aplicación.
                </td>
              </tr>
            </tbody>
          </table>
        </LegalTable>

        <h3>Qué no hace esta API</h3>
        <ul>
          <li>
            <strong>No guarda tokens.</strong> El código y los tokens existen
            solo en la memoria durante la petición y siguen hacia tu aplicación,
            que los guarda en la bóveda de tu sistema. No hay base de datos,
            archivo ni caché con esos valores.
          </li>
          <li>
            <strong>No crea cuentas ni sesiones.</strong> No hay registro,
            inicio de sesión en el sitio, cookie de sesión ni perfil de usuario.
          </li>
          <li>
            <strong>No registra el contenido de las peticiones.</strong> Cuando
            ocurre un fallo, el servidor puede enviar a PostHog solo el
            identificador aleatorio de la petición, la ruta y el proveedor en
            categorías, el código del error, la clase de la respuesta y la
            duración por rangos. Un fallo inesperado incluye el tipo y la pila
            de llamadas con los datos sensibles eliminados. El cuerpo, la
            respuesta de la plataforma, la query string, los tokens y las
            cabeceras de autenticación no entran en ese evento. El UUID de
            telemetría y el identificador de la operación solo acompañan la
            petición cuando la aplicación tiene activa la finalidad
            correspondiente; si no, la correlación es efímera y se limita a la
            petición.
          </li>
        </ul>

        <h3>Protección contra abusos</h3>
        <p>
          Para reducir abusos, cada instancia del servidor limita los intentos
          según la IP. Por ventana de 60 segundos son 20 intercambios de código,
          60 renovaciones y 30 cancelaciones de token, además de 20 aperturas y
          20 retornos del inicio de sesión de Instagram. Los contadores no se
          comparten entre instancias. En la memoria del limitador, la clave es
          un identificador derivado de la IP con un secreto temporal (HMAC), no
          la IP en sí. El limitador no guarda esos contadores ni los envía a una
          base de datos remota; los registros de acceso del alojamiento se
          tratan por separado.
        </p>
        <Callout>
          El inicio de sesión de Twitch usa el flujo de código de dispositivo y
          el de YouTube usa PKCE directo con Google. En esos dos casos, ningún
          dato del inicio de sesión pasa por nuestros servidores.
        </Callout>
      </LegalSection>

      <LegalSection id="app" n={6} title="Datos en tu equipo">
        <p>
          La aplicación guarda, en tu equipo, lo que necesita para trabajar. El
          contenido descrito abajo no se nos envía. Solo los datos técnicos que
          se enumeran expresamente más adelante pueden enviarse cuando la
          recopilación está configurada y la finalidad correspondiente está
          activa. Antes de una elección en el primer uso, solo pueden enviarse
          los informes de fallos y su marcador mínimo de apertura, nunca datos
          de uso.
        </p>
        <ul>
          <li>
            <strong>Las claves de transmisión y los tokens de acceso</strong> se
            quedan en la bóveda de credenciales del sistema operativo
            (Administrador de credenciales de Windows, Llavero de macOS o un
            llavero con Secret Service en Linux). El archivo de configuración
            guarda solo el dato de que existe una clave, nunca la clave.
          </li>
          <li>
            <strong>Los ajustes</strong> (destinos, calidad por plataforma,
            preferencias, perfiles, título y etiquetas del stream) se quedan en
            un archivo de configuración local, que puedes exportar e importar
            cuando quieras. La miniatura que elijas para el stream se queda en
            una carpeta junto a él.
          </li>
          <li>
            <strong>El chat, las alertas y la audiencia</strong> llegan de las
            plataformas directo a tu aplicación y se muestran en la interfaz. El
            historial no se envía a ningún servidor nuestro.
          </li>
          <li>
            <strong>Los informes del stream</strong> (estabilidad, audiencia,
            ritmo del chat, alertas, momentos marcados) se guardan en archivos
            locales.
          </li>
          <li>
            <strong>La grabación del stream</strong> viene desactivada. Si la
            activas, la aplicación graba el video que salió al aire (y, en una
            opción aparte, los mensajes del chat con el nombre de quien habló)
            en archivos en la carpeta que elijas, en tu equipo. Nada de eso se
            nos envía a nosotros ni a ningún otro lugar. Los mensajes de
            terceros que decidas grabar quedan bajo tu responsabilidad: tú
            decides cuánto tiempo guardarlos y puedes borrarlos en cualquier
            momento, desde el propio informe o desde la carpeta.
          </li>
          <li>
            <strong>Diagnóstico de soporte</strong>: si pides la exportación, la
            aplicación genera un archivo solo con un resumen técnico
            estructurado y los eventos operativos permitidos. No incluye
            registros sin procesar, nombres de canal o de destino, títulos,
            rutas, URL ni credenciales. Los registros se pueden abrir por
            separado en tu equipo; tú decides si envías el diagnóstico y a
            quién.
          </li>
          <li>
            <strong>Telemetría con controles independientes</strong>: “datos de
            uso” solo envía después de que lo actives de forma explícita:
            versión, idioma, familia del sistema, arquitectura y GPU por
            categorías, etapas y resultado de las operaciones, plataformas de
            una lista cerrada, cantidad de destinos y duraciones por rangos.
            “Informes de fallos” puede enviar el código y la etapa del error, el
            tipo, la pila de llamadas con los datos sensibles eliminados e
            identificadores aleatorios de error y de operación, además de un
            marcador mínimo de apertura con la versión y si la salida anterior
            fue limpia, para dar contexto a los fallos sin activar métricas de
            uso. Sin una elección anterior, el uso queda desactivado y los
            fallos quedan activados. Activar el uso no envía eventos anteriores
            a la activación, incluidas las etapas de la configuración inicial.
            Las elecciones explícitas anteriores, activadas o desactivadas, se
            conservan cuando el aviso cambia. Aunque estén activas, nunca
            enviamos video, audio, chat, alertas, título del stream, canal,
            clave, token, URL RTMP, nombre de host, ruta local completa,
            registro sin procesar ni configuración.
          </li>
          <li>
            <strong>La preferencia y el UUID de telemetría</strong> se quedan en
            un archivo local propio, que no acompaña la exportación ni la
            importación de la configuración. El UUID nace en el primer uso con
            alguna finalidad activa, incluso antes de una elección en el primer
            uso si los informes de fallos están activos. Eso no activa los datos
            de uso. Desactivar las dos detiene los envíos nuevos y limpia lo que
            el SDK tenía guardado. El identificador sigue disponible en la
            sesión actual para copiarlo y pedir la eliminación de lo que ya se
            envió; cópialo antes de reiniciar o de regenerarlo. Regenerarlo no
            elimina los datos que tiene el operador.
          </li>
          <li>
            <strong>Overlay para OBS</strong>: cuando está activado, la
            aplicación levanta un servidor que responde solo en tu equipo (
            <code>127.0.0.1</code>), para que OBS lea las alertas y el chat como
            fuente de navegador (Browser Source). No queda expuesto a internet.
          </li>
          <li>
            <strong>Cámara del teléfono</strong>: cuando está activada, la
            aplicación atiende en la red local al teléfono que leyó el QR, y la
            imagen va de ese teléfono a OBS sin pasar por nosotros. La clave del
            QR se queda en la bóveda de credenciales del sistema.
          </li>
          <li>
            <strong>Tu aceptación de estos documentos</strong>: la fecha y la
            versión de los términos que viste en la pantalla de bienvenida se
            guardan localmente, solo para que la aplicación sepa cuándo tiene
            que avisarte de nuevo. Ese registro no acompaña la exportación de la
            configuración y nunca se nos envía.
          </li>
        </ul>
        <p>
          Sin un token o un host válidos, o con el bloqueo de telemetría de la
          compilación activo, la aplicación no envía esos eventos. Los fallos de
          red de la telemetría no impiden usar la app ni empezar y terminar el
          stream; algunos eventos pueden perderse. Desactivarla no deshace una
          petición ya iniciada.
        </p>
        <p>
          Desinstalar la aplicación no garantiza que se eliminen las
          credenciales ni todos los datos locales. Antes de desinstalar,
          desconecta tus cuentas en Corneta y revoca el acceso en las
          plataformas. Para revisar las credenciales que queden, abre la bóveda
          de credenciales de tu sistema y elimina solo las entradas
          identificadas como Corneta (servicio{" "}
          <code>br.com.pitroldev.corneta</code>). Usa el Administrador de
          credenciales de Windows, Acceso a Llaveros en macOS o el gestor de
          claves en Linux. No borres credenciales de otras aplicaciones. Si la
          app avisa de un fallo al desconectar, la limpieza puede estar
          incompleta.
        </p>
        <p>
          Los ajustes, los informes, las grabaciones y las copias exportadas son
          datos separados: revisa los lugares que usas antes de eliminarlos. Los
          eventos de telemetría enviados antes de eso siguen el plazo de la
          sección 11; para pedir la eliminación anticipada, anota el UUID que se
          muestra en Ajustes antes de borrar los datos y usa el canal de la
          sección 13.
        </p>
      </LegalSection>

      <LegalSection id="bases" n={7} title="Bases legales">
        <p>
          Para los pocos tratamientos que realizamos, las bases legales de la
          LGPD son:
        </p>
        <ul>
          <li>
            <strong>Ejecución de un contrato</strong> (art. 7º, V): procesar el
            código y los tokens de Kick y de Instagram es lo que permite
            entregar la función de inicio de sesión que pediste al hacer clic en
            entrar.
          </li>
          <li>
            <strong>Interés legítimo</strong> (art. 7º, IX): los registros
            técnicos de acceso, el límite por IP, el diagnóstico de fallos de la
            API y las métricas sin cookies, estrictamente agregadas, del sitio
            existen para mantener el servicio disponible, seguro y comprensible,
            con el mínimo necesario. El sitio ofrece una forma directa de
            desactivarlas y respeta las señales de privacidad del navegador.
          </li>
          <li>
            <strong>Consentimiento para los datos de uso</strong> (art. 7º, I):
            esa finalidad solo envía después de una activación explícita y se
            puede desactivar en cualquier momento, sin afectar las funciones de
            Corneta. Sirve para entender etapas y resultados de uso y orientar
            mejoras. No recuperamos eventos anteriores a la activación. Aceptar
            los términos o cerrar el aviso no reemplaza esa elección.
          </li>
          <li>
            <strong>Interés legítimo para los informes de fallos</strong> (art.
            7º, IX): la hipótesis para el envío automático de fallos es
            encontrar defectos y orientar correcciones. Sin una elección
            anterior, esa finalidad queda activada. El tratamiento debe
            limitarse a lo necesario (art. 10, §1): una lista cerrada de
            propiedades técnicas, sin contenido de tu stream, sin
            geolocalización y sin pedir un perfil identificado. Puedes oponerte
            al envío de fallos en cualquier momento en Ajustes (art. 18, §2),
            con efecto inmediato y sin afectar el funcionamiento de Corneta. El
            borrador de la evaluación de equilibrio está publicado en el
            repositorio; que la base legal sea adecuada depende de una revisión
            jurídica, no de que exista el interruptor.
          </li>
          <li>
            <strong>
              Cumplimiento de una obligación legal o reglamentaria
            </strong>{" "}
            (art. 7º, II): cuando la ley exija guardar registros de acceso.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="google" n={8} title="Datos de Google y de YouTube">
        <p>
          Si conectas tu cuenta de YouTube, Corneta pide el permiso{" "}
          <strong>“administrar tu cuenta de YouTube”</strong> (el alcance{" "}
          <code>https://www.googleapis.com/auth/youtube</code>). Se usa
          exclusivamente para:
        </p>
        <ul>
          <li>
            <strong>Crear, retomar y terminar tu transmisión en vivo</strong>,
            obtener la clave de transmisión correspondiente y definir el título,
            la categoría y la miniatura que elegiste en la aplicación, para que
            no tengas que abrir YouTube Studio en cada stream. Esos cambios
            afectan solo a la transmisión en curso: no se modifica ningún video
            ya publicado en tu canal.
          </li>
          <li>
            <strong>Leer y enviar mensajes en el chat en vivo</strong>, que es
            lo que permite el chat unificado y responder desde la aplicación.
          </li>
          <li>
            <strong>Leer la cantidad de espectadores</strong> de la transmisión
            en curso, para mostrar la audiencia sumada.
          </li>
        </ul>
        <p>
          Esos datos los pide la aplicación instalada en tu equipo, directamente
          a Google, y se quedan en él. El inicio de sesión de YouTube usa el
          flujo PKCE oficial para aplicaciones instaladas y{" "}
          <strong>no pasa por nuestros servidores</strong>: ni el código de
          autorización, ni el token, ni la renovación. Los tokens se guardan en
          la bóveda de credenciales del sistema operativo.
        </p>

        <h3>Uso limitado (Limited Use)</h3>
        <p>
          El uso y la transferencia, por parte de Corneta, de la información
          recibida de las API de Google cumplen la{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            rel="noreferrer noopener"
            target="_blank"
          >
            Política de Datos del Usuario de los Servicios de API de Google
          </a>
          , incluidos los requisitos de Uso Limitado. En la práctica, eso
          significa que Corneta:
        </p>
        <ul>
          <li>
            <strong>no transfiere</strong> datos de Google a terceros, salvo
            cuando es necesario para ofrecer la propia función que pediste o por
            exigencia legal;
          </li>
          <li>
            <strong>no usa</strong> esos datos para publicidad, elaboración de
            perfiles ni venta;
          </li>
          <li>
            <strong>no usa</strong> esos datos para entrenar modelos de
            inteligencia artificial, generalizados o no;
          </li>
          <li>
            <strong>no permite</strong> que personas lean esos datos, salvo con
            tu consentimiento explícito, por seguridad, para cumplir la ley o
            sobre datos agregados y anonimizados.
          </li>
        </ul>
        <Callout>
          Puedes revocar el acceso en cualquier momento en{" "}
          <a
            href="https://myaccount.google.com/permissions"
            rel="noreferrer noopener"
            target="_blank"
          >
            myaccount.google.com/permissions
          </a>
          . Revocar el acceso en la plataforma y borrar las credenciales locales
          son acciones distintas. Desconecta también la cuenta en Corneta;
          desinstalar no garantiza que se borre lo que hay en la bóveda.
          Consulta las indicaciones de limpieza local en la sección 6.
        </Callout>
      </LegalSection>

      <LegalSection
        id="terceiros"
        n={9}
        title="Terceros y conexiones de la app"
      >
        <p>
          No vendemos, alquilamos ni compartimos datos con terceros para
          publicidad: no tenemos anuncios, patrocinadores de datos ni acuerdos
          de marketing. Lo que sí existe son conexiones que hace{" "}
          <strong>tu equipo</strong> para que la app funcione. Salen de tu
          equipo, no del nuestro:
        </p>
        <ul>
          <li>
            <strong>Plataformas de destino</strong>: los servidores de ingesta
            de video (RTMP/RTMPS) a los que se envía tu stream.
          </li>
          <li>
            <strong>API de las plataformas</strong>: Twitch, YouTube/Google,
            Kick e Instagram/Meta, para el inicio de sesión, el chat, la
            cantidad de espectadores, las alertas, el título, las etiquetas, la
            categoría y la miniatura del stream y la creación de la transmisión.
            Cuando OBS captura la ventana de un juego, la aplicación busca su
            categoría en Twitch y en Kick por el título de esa ventana o por el
            nombre del juego.
          </li>
          <li>
            <strong>Servicios de emotes</strong>: BetterTTV, FrankerFaceZ y 7TV,
            para mostrar los emotes del chat, además de las CDN de imágenes de
            las propias plataformas.
          </li>
          <li>
            <strong>Agregadores de alertas</strong>: Streamlabs y
            StreamElements, solo si configuras esas fuentes; el token se queda
            en tu bóveda.
          </li>
          <li>
            <strong>Prueba de velocidad</strong>: el medidor de subida envía
            datos desechables a un endpoint público de Cloudflare (
            <code>speed.cloudflare.com</code>) para estimar tu ancho de banda.
            En esa prueba no se transmite ningún contenido tuyo.
          </li>
        </ul>
        <h3>Datos de Instagram</h3>
        <p>
          Si conectas tu cuenta profesional de Instagram, Corneta le pide a Meta
          permiso para ver las Páginas de Facebook que elijas, leer lo básico de
          ellas y de la cuenta de Instagram vinculada, y publicar en esa cuenta.
          Eso se usa exclusivamente para:
        </p>
        <ul>
          <li>
            <strong>Encontrar tu cuenta</strong>: el identificador y el nombre
            de usuario del Instagram vinculado a la Página.
          </li>
          <li>
            <strong>Crear, poner al aire y terminar tu stream</strong>, con el
            título que escribiste, y seguir su estado.
          </li>
        </ul>
        <p>
          Corneta no lee comentarios, mensajes, seguidores ni publicaciones de
          Instagram. La aplicación habla directo con Meta; solo el inicio de
          sesión y su renovación pasan por nuestros servidores, como se describe
          en la sección 5. El token dura unos 60 días y se queda en la bóveda de
          tu sistema. Cuando cierras sesión en Corneta, la aplicación borra el
          token y le pide a Meta que retire los permisos. También puedes
          retirarlos en la configuración de tu cuenta de Facebook.
        </p>
        <h3>Operadores de nuestro lado</h3>
        <p>
          De nuestro lado, actúan como operadores el proveedor de alojamiento
          del sitio y de la API, ya indicado arriba, y{" "}
          <strong>PostHog Inc.</strong>. PostHog recibe solo los eventos
          técnicos y las excepciones, con los datos sensibles eliminados, que se
          describen en esta política, para métricas de producto, operación y
          diagnóstico; no recibe el contenido de tu transmisión y no se usa para
          publicidad.
        </p>
      </LegalSection>

      <LegalSection
        id="internacional"
        n={10}
        title="Transferencia internacional"
      >
        <p>
          El sitio y la API están alojados en{" "}
          {LEGAL_HOST ? (
            <strong>{LEGAL_HOST}</strong>
          ) : (
            <Todo locale={L}>proveedor de alojamiento</Todo>
          )}
          , empresa con sede en Estados Unidos, que puede procesar las
          peticiones en servidores fuera de Brasil. La telemetría la procesa{" "}
          <strong>PostHog Cloud US, en Virginia, Estados Unidos</strong>. Las
          plataformas de transmisión, los agregadores de alertas y los servicios
          de emotes citados arriba también operan en el exterior.
        </p>
        <p>
          Al usar esas funciones, los datos necesarios para la comunicación
          circulan internacionalmente, según las políticas de cada servicio y lo
          dispuesto en los arts. 33 y siguientes de la LGPD. Ningún contenido de
          tu transmisión pasa por esos servidores: el video sale de tu equipo
          directo a cada plataforma.
        </p>
      </LegalSection>

      <LegalSection
        id="retencao"
        n={11}
        title="Cuánto tiempo guardamos los datos"
      >
        <LegalTable>
          <table>
            <thead>
              <tr>
                <th scope="col">Dato</th>
                <th scope="col">Plazo</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Código de autorización y tokens de Kick y de Instagram</td>
                <td>Solo durante la petición, en memoria. No se guardan.</td>
              </tr>
              <tr>
                <td>Contador de intentos por IP</td>
                <td>
                  En la memoria de cada instancia. La cuenta caduca en 60
                  segundos; las entradas caducadas se eliminan durante
                  peticiones posteriores o cuando la instancia se cierra. Sin
                  peticiones nuevas, pueden permanecer en la memoria hasta ese
                  cierre.
                </td>
              </tr>
              <tr>
                <td>Registros técnicos de acceso</td>
                <td>
                  Por el plazo que aplica el proveedor de alojamiento y por los
                  plazos legales que correspondan.
                </td>
              </tr>
              <tr>
                <td>
                  Eventos técnicos y excepciones, con los datos sensibles
                  eliminados, del sitio, la aplicación y la API
                </td>
                <td>
                  Hasta 90 días en PostHog. La IP se descarta al recibirla y no
                  se usa como dimensión.
                </td>
              </tr>
              <tr>
                <td>Preferencias y UUID de telemetría de la aplicación</td>
                <td>
                  Las preferencias se quedan en tu equipo hasta que las cambies
                  o las borres. El UUID se puede regenerar con las dos
                  desactivadas; también deja de estar disponible en la app al
                  reiniciar con las dos desactivadas.
                </td>
              </tr>
              <tr>
                <td>Preferencias del sitio</td>
                <td>
                  La elección de idioma se queda en una cookie funcional hasta
                  por un año; la desactivación de las métricas se queda en el
                  almacenamiento local hasta que vuelvas a activarlas o borres
                  los datos del navegador.
                </td>
              </tr>
              <tr>
                <td>Enlace del QR y ajustes de la cámara del teléfono</td>
                <td>
                  En el almacenamiento local del teléfono, hasta que borres los
                  datos del navegador.
                </td>
              </tr>
              <tr>
                <td>Tus ajustes, claves e informes</td>
                <td>
                  Todo el tiempo que quieras: están en tu equipo, bajo tu
                  cuidado.
                </td>
              </tr>
            </tbody>
          </table>
        </LegalTable>
      </LegalSection>

      <LegalSection id="seguranca" n={12} title="Seguridad">
        <p>
          Adoptamos medidas técnicas proporcionales a lo que hace el servicio:
          las credenciales sensibles se quedan en la bóveda del sistema
          operativo en vez de en archivos de texto; las respuestas de la API no
          se guardan en caché; el tamaño de las peticiones está limitado; las
          direcciones de retorno del inicio de sesión se validan contra una
          lista fija; y hay un límite de intentos por IP. El overlay para OBS
          responde solo en la dirección local. Antes de cada evento de
          telemetría, una lista cerrada de propiedades y un filtro eliminan
          secretos, texto libre, parámetros de URL y rutas locales; un evento
          fuera del esquema se descarta.
        </p>
        <p>
          Ningún sistema es infalible. Si identificamos un incidente de
          seguridad con riesgo relevante, avisaremos a los titulares y a la
          Autoridad Nacional de Protección de Datos de Brasil (ANPD) como manda
          la ley.
        </p>
        <Callout>
          ¿Encontraste un fallo? Escríbenos a <Contact locale={L} /> antes de
          divulgarla públicamente. Respondemos y damos crédito a quien la
          informa.
        </Callout>
      </LegalSection>

      <LegalSection id="direitos" n={13} title="Tus derechos">
        <p>
          La LGPD te garantiza, entre otros, el derecho a confirmar que existe
          un tratamiento, acceder a los datos, corregir datos incompletos o
          desactualizados, pedir la anonimización, el bloqueo o la eliminación
          de datos innecesarios, solicitar la portabilidad, obtener información
          sobre los datos compartidos, revocar el consentimiento y oponerte a
          tratamientos basados en el interés legítimo.
        </p>
        <p>
          Para ejercer cualquiera de ellos, escribe a <Contact locale={L} />.
          Responderemos en el plazo legal. Como no tenemos registro de usuarios,
          la mayor parte de los datos que se refieren a ti ya está bajo tu
          control directo. Para los datos de telemetría enviados por la
          aplicación, incluye el UUID que puedes copiar en Ajustes para que
          localicemos y eliminemos los eventos. La telemetría sin cookies del
          sitio no crea un identificador persistente que permita aislar una
          visita anterior; el control de abajo impide nuevos envíos en este
          navegador.
        </p>
      </LegalSection>

      <LegalSection id="espectadores" n={14} title="Datos de tus espectadores">
        <p>
          Al usar el chat y las alertas, tu equipo recibe datos de otras
          personas: apodos, mensajes, importes de donaciones, avisos de
          suscripción. Esos datos llegan de las plataformas directo a tu
          aplicación y <strong>no pasan por nosotros</strong>.
        </p>
        <p>
          En ese tratamiento, quien decide qué hacer con esos datos eres tú,
          incluso si van a aparecer en el overlay dentro de tu transmisión.
          Recomendamos atención al mostrar el nombre y el importe de quien te
          apoya, y cuidado al compartir grabaciones y capturas de pantalla.
        </p>
      </LegalSection>

      <LegalSection id="criancas" n={15} title="Niños y adolescentes">
        <p>
          Corneta es una herramienta de producción para quienes transmiten en
          vivo y no está dirigida a niños. Las plataformas de transmisión tienen
          su propia edad mínima, y tu uso debe respetarla. Si eres adolescente,
          usa la aplicación con el conocimiento y la asistencia de quien
          responde por ti.
        </p>
      </LegalSection>

      <LegalSection id="cookies" n={16} title="Cookies y preferencias locales">
        <p>
          PostHog funciona en modo sin cookies: no guarda cookies ni
          identificadores persistentes de analítica, no toma la huella digital
          del navegador y no crea perfiles de personas. Existe una cookie
          funcional, <code>corneta.locale</code>, que guarda hasta por un año el
          idioma que elegiste.
        </p>
        <p>
          La página de la cámara del teléfono guarda en el almacenamiento local
          del teléfono el enlace del QR, la cámara que elegiste y la posición de
          la imagen, para volver como la dejaste. Nada de eso se nos envía, y
          todo desaparece cuando borras los datos del sitio en el navegador.
        </p>
        <p>
          Si desactivas las métricas, el navegador guarda solo el valor
          “disabled” en la clave <code>corneta:site-telemetry:v1</code> del
          almacenamiento local. Esa preferencia no se envía a PostHog. Do Not
          Track y Global Privacy Control también mantienen la captura
          desactivada. Como no hay cookies de publicidad ni de analítica,
          ofrecemos el control directo de abajo en lugar de un banner de
          cookies.
        </p>
        <TelemetryPreference locale={L} />
      </LegalSection>

      <LegalSection id="mudancas" n={17} title="Cambios en esta política">
        <p>
          Si el producto cambia de una forma que altere el tratamiento de datos
          (por ejemplo, si algún día existe una función opcional que dependa de
          un servidor), esta política se actualizará antes de que el cambio te
          llegue, con una nueva fecha de revisión al inicio de la página. La
          versión actual es del {LEGAL_UPDATED_LABEL_ES}.
        </p>
        <p>
          Los <Link href={legalHref(L, "terms")}>Términos de uso</Link>{" "}
          complementan esta política y explican las reglas de uso del software y
          del servicio de inicio de sesión.
        </p>
      </LegalSection>
    </>
  );
}
