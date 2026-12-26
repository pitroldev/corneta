import type { main as pt } from "./main-pt";
export const main: Record<keyof typeof pt, string> = {
  "encoding.hw.ready": "Aceleración de video disponible",
  "encoding.hw.none": "Usando el procesador",
  "encoding.hw.list": "Ver codificadores",
  "settings.record.terms":
    "grabación grabar video carpeta almacenamiento espacio",
  "settings.deck.terms": "celular teléfono móvil emparejar control remoto",
  "settings.log.terms": "registros logs diagnóstico registro de errores",
  "settings.hotkey.terms": "marcador marcar momento atajo tecla",
  "overlay.install": "Instalación y URL",
  "overlay.update": "Actualizar en OBS",
  "overlay.test": "Enviar prueba a OBS",
  "overlay.warn":
    "La prueba puede aparecer ante el público en la escena actual.",
  "overlay.back": "Cancelar",
  "overlay.confirm": "Enviar de todos modos",
  "chat.send.to": "Para",
  "chat.send.every": "Todos los canales ({n})",
  "chat.feed.see": "Ver",
  "chat.mod.manage": "Moderar",
  "chat.mod.more": "Acciones del mensaje",
  "chat.mod.close": "Cerrar acciones",
  "chat.mod.confirmAction": "Confirmar · {action}",
  "chat.menu": "Opciones del chat",
  "chat.stopAll": "Desconectar el chat y las alertas en todas las ventanas",
  "chat.stopExplain":
    "Esto interrumpe el chat y las alertas en todas las ventanas. La transmisión sigue.",
  "chat.stay": "Seguir conectado",
  "chat.clearchat": "Limpiar el chat en esta ventana",
  "chat.compactHint":
    "Los emotes y las insignias no se muestran en el modo compacto.",
  "chat.thank": "Ya agradecí",
  "chat.thankUndo": "Deshacer",
  "chat.fresh": "Nuevas · {n}",
  "chat.pending": "Por agradecer · {n}",
  "chat.history": "Historial · {n}",
  "chat.historyCount": "{n} recientes de {total} recibidas",
  "chat.alertSeen": "Marcar como vistas",
  "chat.nonePending": "No hay agradecimientos pendientes.",
  "chat.noNew": "No hay alertas nuevas.",
  "chat.disabled": "Canal no disponible. Elige otro destino.",
  "lives.leaving.allow": "Puede borrarse",
  "lives.leaving.allowMany": "Pueden borrarse",
  "lives.leaving.both":
    "El informe y la grabación del {day} se borran al hacer el próximo stream",
  "lives.leaving.count":
    "Corneta guarda los últimos 50 informes. El resumen del stream se queda.",
  "lives.leaving.keep": "Guardar",
  "lives.leaving.keep.aria": "Guardar el stream del {day}",
  "lives.leaving.many.one": "1 stream se borra al hacer el próximo",
  "lives.leaving.many.other": "{count} streams se borran al hacer el próximo",
  "lives.leaving.more": "y {n} más",
  "lives.leaving.recording":
    "La grabación del {day} se borra al hacer el próximo stream",
  "lives.leaving.recordings.one":
    "1 grabación se borra al hacer el próximo stream",
  "lives.leaving.recordings.other":
    "{count} grabaciones se borran al hacer el próximo stream",
  "lives.leaving.report":
    "El informe del {day} se borra al hacer el próximo stream",
  "lives.leaving.space":
    "Las grabaciones superaron el espacio que reservaste. El informe se queda.",
  "lives.pin.done": "Guardado. Ya no se borra solo.",
  "lives.pin.undone": "Liberado. Se puede borrar cuando haga falta espacio.",
  "live.issue.blackScreen": "Pantalla negra",
  "live.issue.frozenScreen": "Imagen congelada",
  "live.issue.silentAudio": "Sin audio",
  "live.issue.signal": "Sin señal",
  "live.issue.failed": "Destino con error",
  "live.issue.open": "Ver en la pantalla En vivo",
  "live.issue.check": "Revisar",
  "live.issue.dismiss": "Es a propósito",
  "live.markFail": "No se pudo marcar este momento.",
  "live.stats": "Datos técnicos",
  "live.markQuick": "Mostrar el botón de marcar momento",
  "questions.moreOutputs": "¿No aparecen tus auriculares?",
  "questions.permission":
    "Para mostrar las salidas, el sistema puede pedir acceso al micrófono. Corneta cierra la entrada de inmediato, sin grabar.",
  "questions.list": "Mostrar dispositivos",
  "questions.denied":
    "No se pudo acceder a los dispositivos. Revisa los permisos de audio.",
  "questions.title": "Preguntas y auriculares",
  "questions.active": "Auriculares activos",
  "questions.listen": "Preguntas en los auriculares",
  "questions.default": "Salida predeterminada del sistema",
  "questions.output": "Elige la salida",
  "questions.outputN": "Salida {n}",
  "questions.stop": "Apagar auriculares",
  "questions.private": "Usa unos auriculares fuera de la captura de OBS.",
  "questions.enable": "Activar auriculares",
  "questions.headphones": "Auriculares",
  "questions.autoShort": "Auto",
  "questions.back": "Volver",
  "questions.dismissError": "Cerrar aviso",
  "questions.noMembers":
    "No hay preguntas de suscriptores o miembros en este filtro.",
  "questions.everyone": "Mostrar a todos",
  "questions.volume": "Volumen",
  "questions.auto": "Lectura automática",
  "questions.moreGroups": "Más preguntas",
  "questions.rule":
    "Lee solo las preguntas nuevas, una vez por tema cada 20 minutos. Sigue aunque cambies de pestaña.",
  "questions.idle": "En espera",
  "questions.loading": "Preparando la voz",
  "questions.playing": "Leyendo en los auriculares",
  "questions.paused": "En pausa",
  "questions.queued": "En cola · {n}",
  "questions.pause": "Pausar",
  "questions.resume": "Reanudar",
  "questions.skip": "Saltar",
  "questions.clear": "Vaciar cola",
  "questions.problem.device":
    "La salida de audio cambió o dejó de estar disponible. Elige los auriculares otra vez.",
  "questions.problem.voice":
    "La lectura necesita la app de Corneta y una voz en español. En Linux, instala el paquete espeak-ng. En Windows o Mac, agrega la voz en los ajustes del sistema.",
  "questions.problem.playback":
    "La reproducción se detuvo. Revisa la salida y vuelve a activar los auriculares.",
  "questions.problem.full":
    "Cola llena. Salta una pregunta o espera a que termine la lectura.",
  "questions.people": "{n} personas",
  "questions.less": "Contraer",
  "questions.more": "Ver mensajes",
  "questions.pin": "Destacar en el stream",
  "questions.unpin": "Quitar destacado",
  "questions.error": "No pude actualizar el destacado.",
  "questions.hear": "Escuchar",
  "questions.done": "Respondida",
  "questions.join": "Reagrupar",
  "questions.split": "Separar",
  "questions.hide": "Ocultar",
  "questions.close": "Cerrar preguntas",
  "questions.all": "Todas · {n}",
  "questions.repeated": "Repetidas · {n}",
  "questions.undo": "Deshacer",
  "questions.members": "Solo suscriptores y miembros",
  "questions.noRepeats": "Todavía no hay preguntas repetidas.",
  "questions.empty": "Esperando preguntas con signo de interrogación.",
  "core.video.stalled":
    "La salida de video se congeló. Corneta va a reiniciar el codificador automáticamente.",
  "chat.send.partial":
    "Aceptado en {accepted} de {total}. Falló en {channels}.",
  "chat.send.retry": "Reintentar en los canales que fallaron",
  "settings.record.checking": "Revisando la carpeta…",
  "settings.record.checkAgain": "Revisar otra vez la carpeta actual",
  "chat.send.unavailable":
    "Canal no disponible. Elige otro destino o espera la reconexión.",
  "brb.slate.subtitle": "vuelvo enseguida — que no pare la corneta 📣",
  "brb.slate.title": "YA VUELVO",
  "chat.account.brokerError":
    "El inicio de sesión oficial de Corneta no responde: {error}. Puedes entrar con tus propias credenciales en las opciones avanzadas.",
  "chat.account.byok.hide": "ocultar opciones avanzadas",
  "chat.account.byok.show": "usar mis propias credenciales",
  "chat.account.desktopOnly": "Disponible en la app instalada.",
  "chat.account.footer":
    "Sin iniciar sesión, Corneta lee el chat, pero no envía mensajes ni aplica timeout.",
  "chat.account.kick.forgot.toast": "Olvidé tus credenciales de Kick",
  "chat.account.kick.official.toast":
    "Volviste al inicio de sesión oficial de Kick",
  "chat.account.kick.ownCreds.toast": "Usando tus credenciales de Kick 🔒",
  "chat.account.needChannel":
    "Agrega un canal de **Twitch**, **YouTube** o **Kick** en la pestaña Canales para iniciar sesión.",
  "chat.account.privacy.link": "Política de privacidad",
  "chat.account.privacy.text":
    "Corneta usa tu cuenta solo para lo que dice la {link}. Puedes desconectarla cuando quieras.",
  "chat.account.youtube.forgot.toast": "Olvidé tus credenciales de YouTube",
  "chat.account.youtube.official.toast":
    "Volviste al inicio de sesión oficial de YouTube",
  "chat.account.youtube.ownCreds.toast":
    "Usando tus credenciales de YouTube 🔒",
  "chat.action.configure": "Configurar",
  "chat.action.connect": "Conectar",
  "chat.action.connect.needChannel": "Agrega un canal primero",
  "chat.action.disconnect": "Desconectar",
  "chat.action.popout": "Ventana flotante",
  "chat.action.popout.title":
    "Una ventanita del chat que queda por encima de todo.",
  "chat.action.reconnect": "Reconectar",
  "chat.action.reconnect.title":
    "Vuelve a conectar las fuentes que se cayeron.",
  "chat.alerts.button": "Alertas",
  "chat.alerts.button.count": "Alertas · {n} sin ver",
  "chat.alerts.clear.confirmLabel": "¿Limpiar?",
  "chat.alerts.clear.confirmTitle": "Haz clic para confirmar",
  "chat.alerts.clear.title": "Limpiar las alertas en esta ventana",
  "chat.alerts.newPulse": "¡Llegó una alerta nueva!",
  "chat.alerts.sourceDown":
    "{source} se cayó: revisa el token en Configurar → Fuentes de alertas",
  "chat.alertsrc.add": "Agregar fuente",
  "chat.alertsrc.collapse": "Contraer fuente",
  "chat.alertsrc.empty":
    "No hay fuentes de alertas. Agrega **Streamlabs** o **StreamElements** para ver las donaciones.",
  "chat.alertsrc.expand": "Expandir fuente",
  "chat.alertsrc.hint.streamelements":
    'StreamElements → tu perfil → Channels → "Show secrets" → JWT Token. ⚠️ Vence cada ~2 semanas: solo hay que pegarlo de nuevo.',
  "chat.alertsrc.hint.streamlabs":
    'Streamlabs → Account Settings → API Settings → "Your Socket API Token". Trae donaciones, follows, subs y bits.',
  "chat.alertsrc.lede":
    "Pega el token de **Streamlabs** o **StreamElements** y las donaciones llegan al feed de Alertas.",
  "chat.alertsrc.noToken": "sin token",
  "chat.alertsrc.remove": "Quitar fuente",
  "chat.alertsrc.replace": "Cambiar",
  "chat.alertsrc.section": "Fuentes de alertas",
  "chat.alertsrc.status.dropped": "caída",
  "chat.alertsrc.status.error": "error",
  "chat.alertsrc.status.invalidToken": "token no válido",
  "chat.alertsrc.status.live": "en línea",
  "chat.alertsrc.tokenSaved": "token guardado",
  "chat.alertsrc.tokenStored.chip": "Token en la bóveda",
  "chat.alertsrc.tokenStored.toast": "Guardé el token en la bóveda 🔒",
  "chat.autoconnect.hint": "Sin hacer clic en Conectar en cada stream.",
  "chat.autoconnect.label": "Conectar el chat automáticamente al salir al aire",
  "chat.byok.forget": "olvidar mis credenciales",
  "chat.byok.officialDown":
    "(el oficial no respondió en la última revisión; tus credenciales quedan guardadas de todos modos)",
  "chat.byok.useOfficial": "Volver al inicio de sesión oficial de Corneta",
  "chat.byok.useSaved": "Usar las credenciales que ya guardé",
  "chat.channels.add": "Agregar canal",
  "chat.channels.empty":
    "Todavía no hay canales. Agrega uno de **Twitch**, **Kick**, **YouTube** o **Cinefy (experimental)**. Puedes repetir la plataforma (por ejemplo, 2 canales de Twitch).",
  "chat.channels.fromAccounts": "De tus cuentas conectadas",
  "chat.channels.fromAccounts.add": "Agregar el chat",
  "chat.channels.section": "Canales",
  "chat.channels.which": "¿De cuál?",
  "chat.clear": "Limpiar en esta ventana",
  "chat.clear.confirm": "¿Limpiar de verdad?",
  "chat.common.cancel": "Cancelar",
  "chat.common.copied": "Copiado",
  "chat.common.copy": "Copiar",
  "chat.common.paste": "Pegar",
  "chat.common.removeConfirm": "¿Quitar de verdad?",
  "chat.common.save": "Guardar",
  "chat.common.test": "Probar",
  "chat.common.testing": "Probando…",
  "chat.config.tab.account": "Cuenta",
  "chat.config.tab.alerts": "Alertas",
  "chat.config.tab.channels": "Canales",
  "chat.config.tab.display": "Vista",
  "chat.config.tab.overlays": "Overlays",
  "chat.config.title": "Configurar el chat",
  "chat.display.alertFontSize": "Tamaño de letra de las alertas",
  "chat.display.badges": "Insignias",
  "chat.display.badges.hint": "de sub, mod y VIP",
  "chat.display.chatFontSize": "Tamaño de letra del chat",
  "chat.display.emotes": "Emotes",
  "chat.display.emotes.hint": "imágenes en lugar del :código:",
  "chat.display.platform": "Plataforma",
  "chat.display.platform.hint": "de qué plataforma viene",
  "chat.display.section": "Qué mostrar en el feed",
  "chat.display.source": "Canal",
  "chat.display.source.hint": "útil con 2 o más canales en la misma plataforma",
  "chat.display.timestamps": "Hora",
  "chat.display.timestamps.hint": "hora del mensaje",
  "chat.display.viewers": "Espectadores",
  "chat.display.viewers.hint": "cuánta gente está viendo",
  "chat.error.connect": "No pude conectar el chat: revisa los canales.",
  "chat.alerts.empty":
    "Las suscripciones, los regalos, los bits, las raids y los Super Chats de todas las plataformas aparecen aquí.",
  "chat.alerts.detail.bits": "{n} bits",
  "chat.alerts.detail.months.one": "1 mes",
  "chat.alerts.detail.months.other": "{count} meses",
  "chat.alerts.detail.raidViewers": "{n} espectadores",
  "chat.alerts.detail.subs.one": "1 sub",
  "chat.alerts.detail.subs.other": "{count} subs",
  "chat.alerts.detail.jewels": "{n} Jewels",
  "chat.alerts.detail.kicks": "{n} KICKs",
  "chat.alerts.detail.streak.one": "1 stream seguido",
  "chat.alerts.detail.streak.other": "{count} streams seguidos",
  "chat.alerts.verb.bits": "envió bits",
  "chat.alerts.verb.follow": "te siguió",
  "chat.alerts.verb.member": "se hizo miembro",
  "chat.alerts.verb.raid": "llegó con una raid",
  "chat.alerts.verb.resub": "renovó la suscripción",
  "chat.alerts.verb.sub": "se suscribió",
  "chat.alerts.verb.subgift": "regaló",
  "chat.alerts.verb.superchat": "envió un Super Chat",
  "chat.alerts.verb.tip": "donó",
  "chat.alerts.verb.charity": "donó a una causa benéfica",
  "chat.alerts.verb.gift": "envió un regalo",
  "chat.alerts.verb.kicks": "envió KICKs",
  "chat.alerts.verb.milestone": "alcanzó un hito",
  "chat.alerts.verb.payforward": "le pasó el regalo a alguien más",
  "chat.alerts.verb.reward": "canjeó",
  "chat.alerts.verb.streak": "lleva una racha",
  "chat.alerts.verb.upgrade": "continuó la suscripción de regalo",
  "chat.feed.accounts.connect": "Conectar el chat",
  "chat.feed.accounts.other": "Agregar otro canal",
  "chat.feed.empty.disconnected.body":
    "Agrega un canal (Twitch, Kick, YouTube o Cinefy experimental) y haz clic en Conectar para traer el chat.",
  "chat.feed.empty.disconnected.title": "Chat desconectado",
  "chat.feed.empty.filtered.body":
    "Apagaste todas las plataformas. Enciende una ahí arriba para volver a ver el chat.",
  "chat.feed.empty.filtered.title": "El filtro ocultó todo",
  "chat.feed.empty.waiting.body":
    "Cuando la gente empiece a escribir, aparece aquí.",
  "chat.feed.empty.waiting.title": "Esperando mensajes…",
  "chat.feed.deleted.body": "mensaje borrado",
  "chat.feed.deleted.stamp": "borrado",
  "chat.feed.follow": "Seguir el chat",
  "chat.feed.highlight.announcement": "Anuncio",
  "chat.feed.highlight.celebration": "Celebración",
  "chat.feed.highlight.effect": "Efecto en el mensaje",
  "chat.feed.highlight.error": "Aviso de la plataforma",
  "chat.feed.highlight.first": "Primer mensaje",
  "chat.feed.highlight.highlighted": "Mensaje destacado",
  "chat.feed.highlight.paid": "Mensaje de pago",
  "chat.feed.highlight.pinned": "Fijado",
  "chat.feed.highlight.redeemed": "Canje de puntos",
  "chat.feed.highlight.returning": "Volvió al chat",
  "chat.feed.hint.accounts":
    "Ya iniciaste sesión en estas cuentas. Traigo el chat de cada una y lo junto todo aquí.",
  "chat.feed.openLink": "Abrir en el navegador: {url}",
  "chat.feed.reply": "respondiendo a {author}",
  "chat.feed.shared": "Viene del chat compartido",
  "chat.modes.emoteOnly": "Solo emotes",
  "chat.modes.followersOnly": "Solo seguidores",
  "chat.modes.followersOnlyFor": "Seguidores desde hace {n} min",
  "chat.modes.membersOnly": "Solo miembros",
  "chat.modes.slow": "Modo lento: {n}s",
  "chat.modes.subsOnly": "Solo suscriptores",
  "chat.modes.uniqueChat": "Sin mensajes repetidos",
  "chat.pin.label": "Fijado",
  "chat.poll.ended": "terminada",
  "chat.poll.poll": "Encuesta",
  "chat.poll.prediction": "Predicción",
  "chat.poll.votes.one": "1 voto",
  "chat.poll.votes.other": "{count} votos",
  "chat.feed.hint.ready":
    "Hasta que lo conectes, Corneta no lee nada de tu chat.",
  "chat.feed.hint.setup":
    "Agrega un canal (Twitch, Kick, YouTube o Cinefy experimental) y haz clic en Conectar.",
  "chat.header.subtitle":
    "Twitch, Kick, YouTube y Cinefy experimental en el mismo feed, incluso con 2 canales de Twitch.",
  "chat.header.title": "Chat unificado",
  "chat.highlight.action.clear": "Quitar el destacado de la pantalla de OBS",
  "chat.highlight.action.show": "Mostrar el mensaje en la pantalla de OBS",
  "chat.highlight.bar.clear": "Quitar de la pantalla",
  "chat.highlight.bar.label": "En la pantalla de OBS: {author}",
  "chat.kick.creds.openDeveloper": "abrir Developer",
  "chat.kick.creds.redirect":
    "Usa el redirect **http://localhost:7395/callback**. El secreto queda solo en la bóveda del sistema.",
  "chat.kick.creds.saved.toast": "Credenciales de Kick en la bóveda 🔒",
  "chat.login.prompt": "Entra en tu cuenta para **enviar** y **moderar**",
  "chat.login.prompt.cta": "Configurar →",
  "chat.loginrow.browser.note":
    "Abrí la autorización en el navegador: solo tienes que confirmar.",
  "chat.loginrow.browser.openAgain": "Abrir de nuevo",
  "chat.loginrow.device.note":
    "Ya copié el código y abrí la página de Google: solo tienes que pegarlo y autorizar.",
  "chat.loginrow.device.openPage": "Abrir la página",
  "chat.loginrow.device.step1": "Copia el código",
  "chat.loginrow.device.step2": "Pégalo en la página que abrí",
  "chat.loginrow.device.step3": "Autoriza y listo: Corneta entra sola.",
  "chat.loginrow.device.title": "Falta 1 paso, autorizar en el navegador:",
  "chat.loginrow.device.waitingParens": "(esperando…)",
  "chat.loginrow.signedIn": "sesión iniciada",
  "chat.loginrow.signedInAs": "sesión iniciada como @{login}",
  "chat.loginrow.missingScopes":
    "Esta sesión es anterior a los permisos nuevos. Reconéctala para tener las alertas de seguidores y la clave desde tu cuenta.",
  "chat.loginrow.reconnect": "Reconectar",
  "chat.loginrow.signin": "Entrar",
  "chat.loginrow.signout": "Salir",
  "chat.loginrow.signout.confirmed":
    "Cerraste sesión. El acceso terminó aquí y en {platform}.",
  "chat.loginrow.signout.unconfirmed":
    "Cerré tu sesión de {label} en este equipo, pero no pude confirmar que el acceso terminó allá. Si quieres, quita Corneta en las conexiones de tu cuenta.",
  "chat.loginrow.unavailable": "no disponible en esta versión",
  "chat.loginrow.waiting": "esperando…",
  "chat.game.button": "Usa el botón de la pantalla Chat de Corneta.",
  "chat.game.button.or": "O usa el botón de la pantalla Chat de Corneta.",
  "chat.game.capture": "En OBS, captura solo el juego",
  "chat.game.capture.how":
    "Si capturas toda la pantalla, el chat sale en el stream.",
  "chat.game.clicks": "Los clics van al juego.",
  "chat.game.corner": "Cambiar de esquina",
  "chat.game.enter": "Modo juego",
  "chat.game.leave": "Salir del modo juego",
  "chat.game.move": "Cambiar de lugar",
  "chat.game.move.how": "Sal y arrastra la ventana.",
  "chat.game.on": "Modo juego activado",
  "chat.game.quiet": "Los mensajes aparecen aquí.",
  "chat.game.reopen.body":
    "Es un momento, y vuelve con el chat por encima del juego.",
  "chat.game.reopen.later": "Ahora no",
  "chat.game.reopen.now": "Abrir de nuevo",
  "chat.game.reopen.title": "Corneta necesita reabrirse",
  "chat.game.taskbar": "Haz clic en el chat en la barra de tareas.",
  "chat.game.taskbar.or": "O haz clic en el chat en la barra de tareas.",
  "chat.game.title":
    "Pone el chat por encima del juego, sin fondo. Los clics van al juego y tu audiencia no lo ve. El juego tiene que estar en ventana sin bordes. Antes, arrastra la ventana al lugar que quieras.",
  "chat.game.title.captured":
    "Pone el chat por encima del juego, sin fondo. Los clics van al juego. En OBS, captura solo el juego: si capturas toda la pantalla, el chat sale en el stream. Antes, arrastra la ventana al lugar que quieras.",
  "chat.mod.action.ban": "Banear",
  "chat.mod.action.delete": "Borrar",
  "chat.mod.action.timeout": "Timeout 10 min",
  "chat.mod.banned": "Cuenta baneada del chat",
  "chat.mod.deleted": "Borré el mensaje",
  "chat.mod.kickReconnect":
    "Para dar timeout y banear en Kick, Corneta necesita un permiso más.",
  "chat.mod.timeout": "Di 10 min de timeout",
  "chat.color.black": "negro",
  "chat.color.blue": "azul",
  "chat.color.brown": "marrón",
  "chat.color.gray": "gris",
  "chat.color.green": "verde",
  "chat.color.lime": "lima",
  "chat.color.orange": "naranja",
  "chat.color.pink": "rosa",
  "chat.color.purple": "violeta",
  "chat.color.red": "rojo",
  "chat.color.sky": "celeste",
  "chat.color.teal": "turquesa",
  "chat.color.white": "blanco",
  "chat.color.yellow": "amarillo",
  "chat.look.alerts": "Usarlo también en las alertas",
  "chat.look.color": "Color",
  "chat.look.color.own": "Otro color",
  "chat.look.fill": "Fondo",
  "chat.look.fill.balloon": "Globo",
  "chat.look.fill.band": "Franja",
  "chat.look.fill.box": "Caja",
  "chat.look.fill.none": "Sin",
  "chat.look.letters": "Letra",
  "chat.look.letters.base": "Normal",
  "chat.look.letters.pixel": "Píxel",
  "chat.look.letters.round": "Redonda",
  "chat.look.open": "Personalizar",
  "chat.look.title": "El estilo de tu canal",
  "chat.overlay.addToObs": "Agregar en OBS",
  "chat.overlay.added.toast": "Puse el overlay de {block} en OBS",
  "chat.overlay.aria.alertPosition": "Posición del overlay de alertas",
  "chat.overlay.aria.alertSize": "Tamaño del overlay de alertas",
  "chat.overlay.aria.badges": "Insignias",
  "chat.overlay.aria.chatPosition": "Posición del overlay de chat",
  "chat.overlay.aria.counterPosition": "Posición del contador",
  "chat.overlay.aria.counterSize": "Tamaño del contador",
  "chat.overlay.aria.fade": "Ocultar después de",
  "chat.overlay.aria.hideCommands": "Ocultar comandos",
  "chat.overlay.aria.highlightDuration": "Tiempo del destacado en pantalla",
  "chat.overlay.aria.highlightPosition": "Posición del mensaje destacado",
  "chat.overlay.aria.highlightTheme": "Tema del mensaje destacado",
  "chat.overlay.aria.maxMessages": "Máximo de mensajes",
  "chat.overlay.asleep":
    "**Cierra y abre OBS** para que aparezca este overlay.",
  "chat.overlay.asleep.live":
    "**Después del directo, cierra y abre OBS** para que aparezca este overlay.",
  "chat.overlay.block.alerts": "Alertas",
  "chat.overlay.block.chat": "Chat",
  "chat.overlay.block.counter": "Contador",
  "chat.overlay.block.highlight": "Mensaje destacado",
  "chat.overlay.chats.hidden": "solo lo ves tú",
  "chat.overlay.chats.hint":
    "Tú sigues leyendo todos. Esto solo cambia lo que ve el público.",
  "chat.overlay.chats.shown": "aparece en el stream",
  "chat.overlay.chats.title": "Qué chats aparecen en el stream",
  "chat.overlay.chats.toggle":
    "Mostrar en el stream el chat de {platform} ({name})",
  "chat.overlay.chatPos.bottom": "Abajo (sube)",
  "chat.overlay.chatPos.top": "Arriba (baja)",
  "chat.overlay.fetchError":
    "El overlay está activo, pero no pude obtener las URLs. Inténtalo de nuevo.",
  "chat.overlay.highlightDur.15": "15 segundos",
  "chat.overlay.highlightDur.30": "30 segundos",
  "chat.overlay.highlightDur.60": "60 segundos",
  "chat.overlay.highlightDur.manual": "Manual (hasta que lo quites)",
  "chat.overlay.highlightTheme.dark": "Oscuro",
  "chat.overlay.highlightTheme.light": "Claro",
  "chat.overlay.lede":
    "Servidor local que lleva las **alertas**, el **chat** (con emotes), el **mensaje destacado** y el **contador** a OBS. Agrega la URL como fuente **Navegador**, una sola vez.",
  "chat.overlay.opt.badges": "Insignias (mod/sub)",
  "chat.overlay.opt.duration": "Tiempo en pantalla",
  "chat.overlay.opt.fade": "Ocultar después de (0 = nunca)",
  "chat.overlay.opt.follows": "Mostrar seguidores",
  "chat.overlay.opt.fontSize": "Tamaño de letra",
  "chat.overlay.opt.hideCommands": "Ocultar comandos (!)",
  "chat.overlay.opt.maxMessages": "Máx. de mensajes",
  "chat.overlay.opt.platformIcon": "Icono de la plataforma",
  "chat.overlay.opt.position": "Posición",
  "chat.overlay.opt.size": "Tamaño",
  "chat.overlay.opt.sound": "Sonido al aparecer",
  "chat.overlay.opt.theme": "Tema de la tarjeta",
  "chat.overlay.pos.bottom": "Abajo",
  "chat.overlay.pos.bottomLeft": "Esquina inf. izquierda",
  "chat.overlay.pos.bottomRight": "Esquina inf. derecha",
  "chat.overlay.pos.center": "En el centro",
  "chat.overlay.pos.top": "Arriba",
  "chat.overlay.pos.topLeft": "Esquina sup. izquierda",
  "chat.overlay.pos.topRight": "Esquina sup. derecha",
  "chat.overlay.outdated":
    "OBS todavía usa la dirección antigua de este overlay. Parte de lo que cambias aquí no llega.",
  "chat.overlay.preview.closed":
    "No pude abrir la vista previa de tu código. Cierra el editor y ábrelo de nuevo.",
  "chat.overlay.reopenTab":
    "Overlay activo: vuelve a abrir esta pestaña para ver las URLs.",
  "chat.overlay.scale.lg": "Grande",
  "chat.overlay.scale.md": "Mediano",
  "chat.overlay.scale.sm": "Pequeño",
  "chat.overlay.section": "Overlays para OBS",
  "chat.overlay.source.chat": "Corneta · Chat",
  "chat.overlay.source.counter": "Corneta · Contador",
  "chat.overlay.source.highlight": "Corneta · Destacado",
  "chat.overlay.starting": "Activando el overlay…",
  "chat.overlay.test.alerts": "Envié una alerta de prueba: mírala en OBS 📣",
  "chat.overlay.test.chat": "Envié un mensaje de prueba: míralo en OBS",
  "chat.overlay.test.highlight": "Envié un destacado de prueba: míralo en OBS",
  "chat.overlay.updated.none":
    "No encontré este overlay en OBS. Copia la dirección nueva y pégala en lugar de la anterior.",
  "chat.overlay.updated.toast":
    "El overlay de {block} ya usa la dirección nueva",
  "chat.popout.alertFont": "Letra de las alertas",
  "chat.popout.alertsFirst": "Alertas antes del chat",
  "chat.popout.bothLayout.arrangement": "Disposición",
  "chat.popout.bothLayout.auto": "Automático",
  "chat.popout.bothLayout.col": "Apilado",
  "chat.popout.bothLayout.row": "Lado a lado",
  "chat.popout.bothLayout.section": "Diseño de “Ambos”",
  "chat.popout.chatFont": "Letra del chat",
  "chat.popout.clear.chat": "Limpiar chat",
  "chat.popout.displaySettings": "Configurar la vista",
  "chat.popout.divider": "Cambiar el tamaño del chat y las alertas",
  "chat.popout.feed.hint.ready": "Haz clic en Conectar para traer el chat.",
  "chat.popout.feed.hint.setup":
    "Configura los canales en la ventana principal de Corneta y conéctate desde aquí.",
  "chat.popout.needSetup":
    "Configura los canales en la ventana principal de Corneta",
  "chat.popout.openMain": "Abrir Corneta",
  "chat.popout.tab.alerts": "Alertas",
  "chat.popout.tab.alerts.count": "Alertas {n}",
  "chat.popout.tab.both": "Ambos",
  "chat.popout.tab.chat": "Chat",
  "chat.popout.win.close": "Cerrar",
  "chat.popout.win.maximize": "Maximizar",
  "chat.popout.win.minimize": "Minimizar",
  "chat.popout.win.restore": "Restaurar",
  "chat.popout.windowTitle": "Chat de Corneta",
  "chat.reply.action": "Responder",
  "chat.reply.cancel": "Cancelar respuesta",
  "chat.reply.to": "Respondiendo a {author} en {source}",
  "chat.send.button": "Enviar",
  "chat.send.placeholder": "Escribe en el chat",
  "chat.send.status.connect": "{label}: conecta el chat para iniciar sesión",
  "chat.send.status.invalidToken": "{label}: token de envío no válido",
  "chat.send.status.reconnect":
    "{label}: reconecta el chat para iniciar sesión",
  "chat.send.status.signIn": "{label}: entra en {platform}",
  "chat.send.status.signedIn": "{platform}: sesión iniciada",
  "chat.send.target.aria": "A qué plataforma enviar",
  "chat.send.target.all": "Todas",
  "chat.source.collapse": "Contraer canal",
  "chat.source.expand": "Expandir canal",
  "chat.source.hint.kick":
    "El nombre que aparece en el enlace: kick.com/TUNOMBRE. A veces Kick bloquea la lectura y no conecta.",
  "chat.source.hint.cinefy":
    "El nombre en el enlace de Cinefy. Chat y audiencia de tus propios streams, solo lectura. Los reproductores de otras plataformas no cuentan en el total. La integración depende de endpoints no documentados y puede cambiar sin aviso.",
  "audience.details": "Audiencia por canal",
  "audience.partial": "Total parcial: incluye solo las audiencias disponibles.",
  "audience.external": "otra plataforma",
  "audience.embeddedCount":
    "Reproductor incrustado ({platform}): {n} espectadores; audiencia no sumada.",
  "audience.live": "En vivo",
  "audience.offline": "Fuera del aire",
  "audience.unavailable": "Audiencia no disponible: voy a consultar de nuevo.",
  "audience.embedded": "Stream incrustado de {platform}; audiencia no sumada.",
  "audience.embedded.unknown":
    "Stream de otra plataforma; audiencia no sumada.",
  "audience.startedAt": "Inicio informado: {date}, {time}",
  "counter.hint":
    "Cambia el número aquí, en la pantalla En vivo, en el teléfono o con un atajo. Queda guardado para el próximo stream.",
  "counter.icon": "Dibujo de {name}",
  "counter.icon.flag": "Bandera",
  "counter.icon.skull": "Calavera",
  "counter.icon.star": "Estrella",
  "counter.icon.trophy": "Trofeo",
  "counter.less": "Restar 1 a {name}",
  "counter.more": "Sumar 1 a {name}",
  "counter.name": "Nombre del contador",
  "counter.preset.deaths": "Muertes",
  "counter.preset.losses": "Derrotas",
  "counter.preset.other": "Contador",
  "counter.preset.wins": "Victorias",
  "counter.remove": "Quitar {name}",
  "counter.show": "Mostrar {name} en el stream",
  "counter.title": "Tus contadores",
  "counter.title.empty": "¿Qué quieres contar?",
  "counter.value": "Número de {name}",
  "components.connect.autoReady":
    "{platform} automático activado: creo la transmisión cuando des ¡VAMOS EN VIVO!",
  "components.connect.cancel": "Cancelar",
  "components.connect.fetching": "Obteniendo la clave…",
  "components.connect.login": "Entrar con {platform}",
  "components.connect.pasteInstead": "o pegar la clave",
  "components.connect.pastePlaceholder": "Pega la clave",
  "components.connect.turningOnAuto": "Activando {platform} automático…",
  "components.connect.waitBrowser":
    "Abrí el inicio de sesión en el navegador: solo autoriza y vuelve aquí.",
  "components.connect.waitCode":
    "Pega este código en la página que abrí y autoriza:",
  "components.connect.waiting": "Esperando el inicio de sesión…",
  "components.connect.whereKey": "¿Dónde encuentro la clave?",
  "components.drawer.close": "Cerrar",
  "components.encoder.byHand.body":
    "Ahí no puedo configurar ni iniciar la transmisión. Pegas dos campos una vez y la inicias desde allá.",
  "components.encoder.byHand.detected":
    "Encontré Streamlabs en este equipo y ya lo dejé marcado.",
  "components.encoder.byHand.other.done": "Programa configurado a mano",
  "components.encoder.byHand.other.title": "Apunta tu programa a Corneta",
  "components.encoder.byHand.streamlabs.done": "Streamlabs configurado a mano",
  "components.encoder.byHand.streamlabs.title": "Apunta Streamlabs a Corneta",
  "components.encoder.label": "Programa de transmisión",
  "components.encoder.obs.name": "OBS Studio",
  "components.encoder.obs.sub": "lo configuro e inicio yo",
  "components.encoder.other.inSentence": "tu programa",
  "components.encoder.other.label": "Programa",
  "components.encoder.other.name": "Otro programa",
  "components.encoder.other.sub": "XSplit, vMix y otros",
  "components.encoder.streamlabs.name": "Streamlabs",
  "components.encoder.streamlabs.sub": "pegas dos campos",
  "components.obsLights.menu.edit": "Editar",
  "components.obsLights.menu.enable": "Habilitar servidor WebSocket",
  "components.obsLights.menu.file": "Archivo",
  "components.obsLights.menu.tools": "Herramientas",
  "components.obsLights.menu.view": "Vista",
  "components.obsLights.menu.websocket": "Ajustes del servidor WebSocket",
  "components.obsLights.menu.wizard": "Asistente de configuración automática",
  "components.obsLights.open.checking": "Buscando OBS en este equipo…",
  "components.obsLights.open.closed.body": "Ábrelo y yo sigo sola desde aquí.",
  "components.obsLights.open.closed.cta": "Abrir OBS",
  "components.obsLights.open.closed.title": "OBS está cerrado",
  "components.obsLights.open.failed":
    "No pude abrir OBS. Ábrelo desde el menú de aplicaciones.",
  "components.obsLights.open.missing.body":
    "Corneta recibe la imagen de OBS. Instálalo y vuelve aquí: me doy cuenta sola.",
  "components.obsLights.open.missing.cta": "Descargar OBS",
  "components.obsLights.open.missing.title": "No encontré OBS en este equipo",
  "components.obsLights.open.ok": "OBS abierto",
  "components.obsLights.pointed.again": "Configurar de nuevo",
  "components.obsLights.pointed.title": "Transmisión apuntada a Corneta",
  "components.obsLights.pointed.todo.body":
    "Cambio tres campos en OBS (servicio, servidor y clave) y reviso el video.",
  "components.obsLights.pointed.todo.title":
    "Falta apuntar la transmisión aquí",
  "components.obsLights.pointed.waiting.body": "La apunto y reviso el video.",
  "components.obsLights.remote.checking.body": "Revisando…",
  "components.obsLights.remote.off.body":
    "Con él apunto la transmisión y la inicio a la hora del stream. En OBS se llama WebSocket y viene desactivado de fábrica.",
  "components.obsLights.remote.off.steps":
    "En OBS: **Herramientas → Ajustes del servidor WebSocket** y marca **Habilitar servidor WebSocket**. Esta luz se enciende sola.",
  "components.obsLights.remote.off.title":
    "El control remoto de OBS está desactivado",
  "components.obsLights.remote.ok": "Control remoto activado",
  "components.obsLights.remote.password.title":
    "OBS pidió una contraseña que no pude leer",
  "components.obsLights.remote.retry.body":
    "Puede que esté terminando de abrirse. Si sigue así, es posible que un firewall esté bloqueando el puerto {port}.",
  "components.obsLights.remote.retry.title": "OBS todavía no responde",
  "components.obsLights.remote.waiting.body":
    "Lo reviso en cuanto OBS se abra.",
  "components.obsLights.remote.waiting.title": "Control remoto de OBS",
  "components.obsSetup.connecting.body":
    "Conectando por el WebSocket de OBS y apuntando la transmisión aquí.",
  "components.obsSetup.connecting.title": "Buscando OBS…",
  "components.obsSetup.cta": "Configurar OBS por mí",
  "components.obsSetup.ok.connected": "Me conecté a OBS",
  "components.obsSetup.ok.pointed": "Apunté la transmisión de OBS a Corneta",
  "components.obsSetup.ok.video": "Video de OBS: {video}",
  "components.obsSetup.ok.videoChecking": "Revisando el video de OBS…",
  "components.rehearsal.again": "Ensayar de nuevo",
  "components.rehearsal.cause.dialog": "OBS abrió un aviso en su ventana",
  "components.rehearsal.cause.dialog.body":
    "Mira la ventana de OBS y confirma lo que pida. Si la transmisión no empezó, haz clic en Iniciar Transmisión.",
  "components.rehearsal.cause.elsewhere": "OBS está transmitiendo a otro lugar",
  "components.rehearsal.cause.elsewhere.body":
    "Puede que su transmisión ya no apunte a Corneta.",
  "components.rehearsal.cause.elsewhere.cta": "Revisar OBS",
  "components.rehearsal.frame.alt": "Imagen que llegó de OBS durante el ensayo",
  "components.rehearsal.intro.platforms":
    "Las plataformas con modo de prueba o transmisión privada reciben de verdad, sin que nadie lo vea.",
  "components.rehearsal.intro.rest":
    "Las demás quedan para el primer stream, y te digo cuáles son.",
  "components.rehearsal.intro.signal":
    "Inicio la transmisión en OBS y reviso que la imagen y el sonido lleguen a Corneta.",
  "components.rehearsal.intro.signal.byHand":
    "Tú inicias la transmisión en {app} y yo reviso que la imagen y el sonido lleguen a Corneta.",
  "components.rehearsal.privateVideo":
    "Quedó un video privado de este ensayo en tu YouTube. Puedes borrarlo en YouTube Studio.",
  "components.rehearsal.running": "Ensayo en curso · faltan unos {seconds} s",
  "components.rehearsal.signal.kbps": "Llegando a unos {kbps} kbps.",
  "components.rehearsal.signal.missing": "La imagen de OBS no llegó",
  "components.rehearsal.signal.ok": "Llegan la imagen y el sonido de OBS",
  "components.rehearsal.signal.pressPlay": "Inicia la transmisión en OBS",
  "components.rehearsal.signal.pressPlay.body":
    "No pude iniciarla por ti. Haz clic en Iniciar Transmisión en OBS y yo sigo desde aquí.",
  "components.rehearsal.signal.pressPlay.byHand":
    "Inicia la transmisión en {app}",
  "components.rehearsal.signal.pressPlay.byHand.body":
    "Haz clic en su botón para salir en vivo y yo sigo desde aquí.",
  "components.rehearsal.signal.silent": "La imagen llegó, pero sin sonido",
  "components.rehearsal.signal.waiting":
    "Inicié la transmisión en OBS. Esperando la imagen…",
  "components.rehearsal.start": "Empezar el ensayo",
  "components.rehearsal.startFailed": "No pude empezar el ensayo: {erro}",
  "components.rehearsal.starting": "Encendiendo el servidor de Corneta…",
  "components.rehearsal.stop": "Detener el ensayo",
  "components.rehearsal.target.failed": "No recibió la transmisión.",
  "components.rehearsal.target.pending": "Probando…",
  "components.rehearsal.target.receivedPrivate":
    "Recibió en una transmisión privada.",
  "components.rehearsal.target.receivedTest":
    "Recibió en modo de prueba. No aparece en el canal.",
  "components.rehearsal.target.refused": "Rechazó la clave o la cuenta.",
  "components.rehearsal.target.skipped":
    "No tiene modo de prueba. Queda para el primer stream.",
  "components.rehearsal.target.skippedNoKey":
    "Todavía sin clave. Conecta la cuenta o pega la clave para que entre.",
  "components.rehearsal.target.warned": "Recibió, pero avisó: {issue}.",
  "components.rehearsal.target.warned.fix":
    "En el stream, el botón Corregir ahora lo resuelve con un clic.",
  "components.rehearsal.verdict.cancelled.lead":
    "Detuve todo y nada salió al aire.",
  "components.rehearsal.verdict.cancelled.title": "Ensayo interrumpido",
  "components.rehearsal.verdict.failed.lead":
    "La imagen de OBS llegó a Corneta, pero una plataforma no la aceptó. Nadie vio nada.",
  "components.rehearsal.verdict.failed.title":
    "Casi. Una plataforma no recibió la transmisión.",
  "components.rehearsal.verdict.noSignal.lead":
    "Esperé la imagen 15 segundos. Ni siquiera llamé a las plataformas: nada salió al aire.",
  "components.rehearsal.verdict.noSignal.title":
    "Casi. La imagen de OBS no llegó.",
  "components.rehearsal.verdict.notes.lead":
    "El ensayo llevó tu imagen hasta las plataformas. Abajo hay un ajuste anotado.",
  "components.rehearsal.verdict.notes.title": "Salió bien, con un ajuste.",
  "components.rehearsal.verdict.passed.lead":
    "El ensayo llevó tu imagen hasta las plataformas y nadie lo vio.",
  "components.rehearsal.verdict.passed.title":
    "Salió bien. Ya puedes salir al aire.",
  "components.setup.aria": "Configuración inicial de Corneta",
  "components.setup.cta.back": "Volver",
  "components.setup.cta.finish": "Ir al panel",
  "components.setup.cta.later": "Hacerlo después",
  "components.setup.cta.next": "Continuar",
  "components.setup.cta.rehearsal": "Seguir al ensayo",
  "components.setup.cta.start": "Empezar",
  "components.setup.deck.alerts.body":
    "Pantalla negra, micrófono en silencio, una raid o alguien que te menciona: un toque lo resuelve.",
  "components.setup.deck.alerts.title": "Avisos que ya traen la solución",
  "components.setup.deck.asked":
    "El teléfono pidió entrar: revisa el código y haz clic en Permitir.",
  "components.setup.deck.cta": "Activar y emparejar ahora",
  "components.setup.deck.flow.allow": "Permite en tu PC",
  "components.setup.deck.flow.code": "Revisa el código",
  "components.setup.deck.flow.scan": "Escanea el QR",
  "components.setup.deck.keys.body":
    "Marcar momento, YA VUELVO, micrófono, escena y cortar manteniendo pulsado.",
  "components.setup.deck.keys.title": "Botones grandes, sin alt-tab",
  "components.setup.deck.kicker": "Extra · opcional",
  "components.setup.deck.lead":
    "Marca momentos, activa YA VUELVO y sigue el chat sin hacer alt-tab en el juego. Sin app y sin cuenta: el teléfono habla directo con tu PC por el Wi-Fi de casa.",
  "components.setup.deck.notNow": "Ahora no",
  "components.setup.deck.note":
    "Queda apagado hasta que lo actives y solo funciona en el Wi-Fi de casa. Puedes hacerlo después en Ajustes → General → Modo deck.",
  "components.setup.deck.paired.body":
    "Cuando salgas al aire, los botones ya funcionan. Deja el teléfono en el mismo Wi-Fi que tu PC.",
  "components.setup.deck.paired.more": "Emparejar otro teléfono",
  "components.setup.deck.paired.title": "¡Emparejado con {name}!",
  "components.setup.deck.preview":
    "Vista previa del deck en el teléfono, con los botones de marcar momento, YA VUELVO, micrófono, escena y cortar",
  "components.setup.deck.previewBrb": "YA VUELVO al aire",
  "components.setup.deck.previewMarked": "Momento marcado 📍",
  "components.setup.deck.scan": "Apunta la cámara del teléfono al QR",
  "components.setup.deck.starting": "Activando el modo deck…",
  "components.setup.deck.title":
    "Tu teléfono se convierte en el panel del stream",
  "components.setup.deck.watch.body":
    "Chat de todas las plataformas, espectadores y bitrate, en vertical, en horizontal o en la tablet.",
  "components.setup.deck.watch.title": "Chat y estado en la palma de la mano",
  "components.setup.obs.lead":
    "Reviso lo que falta y resuelvo lo que pueda. Tú solo sigue las tres luces.",
  "components.setup.obs.lead.byHand":
    "De ahí viene la imagen del stream. Lo apuntas a Corneta una vez y listo.",
  "components.setup.obs.title": "Ahora, OBS",
  "components.setup.obs.title.other": "Ahora, tu programa",
  "components.setup.obs.title.streamlabs": "Ahora, Streamlabs",
  "components.setup.platforms.count.one": "{count} lista",
  "components.setup.platforms.count.other": "{count} listas",
  "components.setup.platforms.lead":
    "Entra con tu cuenta y Corneta obtiene sola la clave de transmisión. ¿No tienes la cuenta a mano? Puedes pegar la clave.",
  "components.setup.platforms.more":
    "TikTok, X o un RTMP tuyo están en Plataformas → Agregar.",
  "components.setup.platforms.needOne": "Conecta al menos una",
  "components.setup.platforms.notNow": "No usar {platform}",
  "components.setup.platforms.ready": "Lista para transmitir.",
  "components.setup.platforms.readyAuto":
    "YouTube automático: creo la transmisión al dar ¡VAMOS EN VIVO!",
  "components.setup.platforms.title": "¿Dónde haces stream?",
  "components.setup.platforms.use": "Usar {platform}",
  "components.setup.privacy.note":
    "Puedes cambiarlo cuando quieras en Ajustes.",
  "components.setup.privacy.title": "Tu privacidad",
  "components.setup.rail.net.bad":
    "El stream pide unos {mbps} Mbps, más de lo que sube tu internet.",
  "components.setup.rail.net.measured": "Lo medí mientras te conectabas.",
  "components.setup.rail.net.ok":
    "El stream usa unos {mbps} Mbps. Cabe de sobra.",
  "components.setup.rail.net.title": "{mbps} Mbps de subida",
  "components.setup.rail.net.warn":
    "El stream usa unos {mbps} Mbps. Cabe, pero queda justo.",
  "components.setup.rail.obs": "OBS",
  "components.setup.rail.obs.sub": "de dónde viene la imagen",
  "components.setup.rail.platforms": "Plataformas",
  "components.setup.rail.platforms.sub": "dónde aparece el stream",
  "components.setup.rail.rehearsal": "Ensayo",
  "components.setup.rail.rehearsal.sub": "la prueba, sin público",
  "components.setup.rail.skip": "Saltar la configuración",
  "components.setup.rail.subtitle": "configuración inicial",
  "components.setup.rail.time":
    "Unos 3 minutos. Puedes parar y terminar después.",
  "components.setup.rehearsal.lead":
    "Enciendo todo unos 30 segundos para probar que el stream llega a las plataformas. Nadie lo ve.",
  "components.setup.rehearsal.skip": "Saltar el ensayo",
  "components.setup.rehearsal.title": "Ensayo general, sin público",
  "components.setup.welcome.lead":
    "Envías un stream desde OBS y Corneta lo reparte a Twitch, YouTube, Kick y Facebook al mismo tiempo. Vamos a dejar todo listo ahora.",
  "components.setup.welcome.promise":
    "Son tres pasos y terminas con un **ensayo de verdad**: el stream llega a las plataformas sin que nadie lo vea.",
  "components.setup.welcome.title": "¡Hola! ¿Hacemos sonar la corneta?",
  "encoding.wizard.manual.confirm": "Ya lo pegué en OBS",
  "encoding.wizard.manual.confirm.other": "Ya lo pegué en mi programa",
  "encoding.wizard.manual.confirm.streamlabs": "Ya lo pegué en Streamlabs",
  "encoding.wizard.manual.confirmed":
    "Marcado como pegado a mano. Desde aquí no puedo revisarlo.",
  "encoding.wizard.manual.undo": "Deshacer",
  "golive.bar.fix": "Resolver",
  "golive.bar.liveCount": "{live} de {total} al aire",
  "golive.bar.noPlatform": "Ninguna plataforma activada.",
  "golive.bar.noPlatform.detail":
    "Activa al menos una para que el stream tenga dónde aparecer.",
  "golive.bar.obs": "OBS todavía no apunta aquí.",
  "golive.bar.obs.detail":
    "Configúralo ahora, o sal al aire y enciende OBS después: yo espero la señal.",
  "golive.bar.partial.detail":
    "Puedes salir ahora en las demás y dejar {names} para después.",
  "golive.bar.pending": "Todavía falta: {names}.",
  "golive.bar.pending.detail":
    "Entra con la cuenta o pega la clave para salir al aire.",
  "golive.bar.ready": "Todo listo para salir al aire.",
  "golive.bar.readyCount.one": "{count} plataforma",
  "golive.bar.readyCount.other": "{count} plataformas",
  "golive.bar.readyTight": "Listo, pero tu internet podría no alcanzar.",
  "golive.bar.readyUpload": "usa {need} de {have} Mbps",
  "golive.brb.armHint.title":
    "Para pausar con un clic, activa YA VUELVO en Protecciones antes del próximo stream.",
  "golive.chat.cantSend": "Entra en tu cuenta para enviar mensajes",
  "golive.chat.connect": "Conectar el chat",
  "golive.chat.connected": "conectado",
  "golive.chat.none.body":
    "Elige los canales una vez y el chat de las plataformas aparece aquí, todo junto.",
  "golive.chat.none.title": "Chat unificado",
  "golive.chat.off.body":
    "Tus canales ya están configurados: solo falta conectar.",
  "golive.chat.off.title": "Chat desconectado",
  "golive.chat.open": "Abrir",
  "golive.chat.placeholder": "Escribir en el chat de todas",
  "golive.chat.send": "Enviar mensaje",
  "golive.chat.setup": "Configurar el chat",
  "golive.chat.title": "Chat",
  "golive.cta.aria.partial": "Vamos en vivo sin {names}",
  "golive.cta.without": "sin {names}",
  "golive.deckOffer.body":
    "Marca momentos, activa YA VUELVO y sigue el chat sin hacer alt-tab. Sin app y sin cuenta.",
  "golive.deckOffer.cta": "Emparejar el teléfono",
  "golive.dropped.title": "Tu stream de {platform} sigue abierto",
  "golive.dropped.justNow": "Se cayó hace un momento",
  "golive.dropped.minutes.one": "Se cayó hace {count} minuto",
  "golive.dropped.minutes.other": "Se cayó hace {count} minutos",
  "golive.dropped.waiting.one": "{ago} y hay **{count} persona esperando**.",
  "golive.dropped.waiting.other": "{ago} y hay **{count} personas esperando**.",
  "golive.dropped.nobody": "{ago}. Puedes continuar en el mismo video.",
  "golive.dropped.back": "Retomarlo",
  "golive.dropped.another": "Crear otro",
  "golive.dropped.end": "Terminar",
  "golive.dropped.ended": "Stream terminado.",
  "golive.game.opened": "Abriste {game}",
  "golive.game.ask": "¿Cambiar también la categoría del stream?",
  "golive.game.line":
    "Abriste {game}. ¿Cambiar también la categoría del stream?",
  "golive.game.change": "Cambiar",
  "golive.game.notNow": "Ahora no",
  "golive.game.changed": "Categoría cambiada a {game}",
  "golive.game.where": "Ya aparece en {platforms}.",
  "golive.deckOffer.title":
    "En el próximo stream, ¿quieres controlarlo desde el teléfono?",
  "golive.destinations.add": "Agregar",
  "golive.destinations.auto": "automático",
  "golive.destinations.manage": "Ver detalles",
  "golive.destinations.off": "fuera de este stream",
  "golive.destinations.pending": "falta configurar",
  "golive.destinations.ready": "todo bien",
  "golive.destinations.title": "A dónde va el stream",
  "golive.drawer.internet.fit.bad":
    "En modo {mode}, tu stream usa unos {mbps} Mbps, más de lo que aguanta tu subida. Elige un modo más ligero o apaga una plataforma.",
  "golive.drawer.internet.fit.ok":
    "En modo {mode}, tu stream usa unos {mbps} Mbps: cabe de sobra.",
  "golive.drawer.internet.fit.unknown":
    "En modo {mode}, tu stream usa unos {mbps} Mbps. Mide la subida para saber si cabe.",
  "golive.drawer.internet.fit.warn":
    "En modo {mode}, tu stream usa unos {mbps} Mbps: cabe, pero sin margen. Si tu internet varía, el stream puede trabarse.",
  "golive.drawer.internet.measured": "de subida en la última medición",
  "golive.drawer.internet.modes": "Calidad",
  "golive.drawer.internet.more": "Ajuste fino de la calidad",
  "golive.drawer.internet.subtitle":
    "Cada plataforma usa la subida de tu internet.",
  "golive.drawer.internet.title": "Velocidad de subida",
  "golive.drawer.internet.unknown": "Todavía no medí tu subida.",
  "golive.drawer.obs.manual": "Prefiero configurarlo a mano",
  "golive.drawer.obs.notPointing":
    "falta apuntarlo aquí: usa “Configúralo por mí” aquí abajo",
  "golive.drawer.obs.subtitle":
    "Corneta recibe la imagen de OBS y la envía a cada plataforma.",
  "golive.drawer.encoder.subtitle":
    "Corneta recibe su imagen y la envía a cada plataforma.",
  "golive.drawer.encoder.title": "Conexión con {app}",
  "golive.drawer.obs.title": "Conexión con OBS",
  "golive.drawer.platforms.add": "Agregar plataforma",
  "golive.drawer.platforms.empty": "Todavía no tienes ninguna plataforma.",
  "golive.drawer.platforms.fixUrl": "Corregir la dirección en Plataformas",
  "golive.drawer.platforms.issue.connect": "falta entrar en la cuenta",
  "golive.drawer.platforms.issue.noKey": "falta la clave",
  "golive.drawer.platforms.issue.url": "falta la dirección del servidor",
  "golive.drawer.platforms.manage": "Administrar plataformas",
  "golive.drawer.platforms.off": "fuera de este stream",
  "golive.drawer.platforms.ready": "todo bien",
  "golive.drawer.platforms.subtitle":
    "Activa, apaga y conecta las cuentas sin salir de aquí.",
  "golive.drawer.platforms.title": "Plataformas",
  "golive.drawer.platforms.auto":
    "automático: creo la transmisión al dar ¡VAMOS EN VIVO!",
  "golive.drawer.safety.more": "Más ajustes de seguridad",
  "golive.drawer.safety.note": "La protección ayuda, pero no es una garantía.",
  "golive.drawer.safety.subtitle":
    "Lo que hago sola si algo sale mal en pleno stream.",
  "golive.drawer.safety.title": "Protecciones",
  "golive.error.fell.ingest.hint": "Si se repite, pide ayuda.",
  "golive.error.fell.ingest.title":
    "Tu stream se cayó: el servidor de Corneta se detuvo",
  "golive.error.fell.port.hint":
    "Por ese puerto OBS me envía la imagen. Suele ser otro programa de streaming abierto al mismo tiempo.",
  "golive.error.fell.port.title":
    "Tu stream se cayó: otro programa tomó el puerto de Corneta",
  "golive.error.fell.title": "Tu stream se cayó",
  "golive.error.help": "Pedir ayuda",
  "golive.error.help.body":
    "Envía estos códigos junto con el diagnóstico (Ajustes → General → Exportar diagnóstico). No llevan claves ni contraseñas.",
  "golive.error.ingest.hint":
    "Nada llegó a las plataformas. Inténtalo de nuevo; si se repite, pide ayuda.",
  "golive.error.ingest.title":
    "No salió al aire: el servidor de Corneta no arrancó",
  "golive.error.port.cta": "Usar otro puerto e intentar de nuevo",
  "golive.error.port.hint":
    "Por ese puerto OBS me envía la imagen. Suele ser otro programa de streaming abierto al mismo tiempo. Tus plataformas no recibieron nada.",
  "golive.error.port.repoint":
    "Cambié el puerto, pero no pude avisarle a OBS. Apúntalo de nuevo en la tarjeta de OBS antes de salir al aire.",
  "golive.error.port.title":
    "No salió al aire: otro programa está usando el puerto de Corneta",
  "golive.error.retryOnly": "Solo intentar de nuevo",
  "golive.header.subtitle.live":
    "Estás al aire. Sigue cada plataforma y el chat desde aquí.",
  "golive.header.subtitle.starting":
    "Saliendo al aire: cada plataforma aparece aquí cuando conecta.",
  "golive.join.aria": "Entrar ahora: {name}",
  "golive.join.busy": "Entrando…",
  "golive.join.cta": "Entrar ahora",
  "golive.join.out": "Quedó fuera de este stream",
  "golive.join.title": "Transmite aquí también, sin cortar las demás.",
  "golive.list.join": "{head} y {last}",
  "golive.list.joinBeforeI": "{head} e {last}",
  "golive.partial.turnedOff":
    "Dejé {names} fuera de este stream. Reactívalo en Plataformas cuando esté resuelto.",
  "golive.rehearsal.cta": "Ensayar",
  "golive.rehearsal.hint":
    "Prueba el stream unos 30 segundos sin que nadie lo vea",
  "golive.rehearsal.title": "Ensayo sin público",
  "golive.streamInfo.subtitle":
    "Cambia el título en las plataformas conectadas, sin abrir cada panel.",
  "golive.streamInfo.youtubeOptions": "Opciones de YouTube · {privacy}",
  "golive.tile.aria": "{label}: {value}. {sub}. Ver detalles",
  "golive.tile.internet.label": "Internet",
  "golive.tile.internet.testing": "Midiendo…",
  "golive.tile.internet.testingSub": "probando la subida",
  "golive.tile.internet.unknown": "Sin medir",
  "golive.tile.internet.unknownSub": "Medir ahora",
  "golive.tile.internet.uses": "el stream usa ~{mbps} Mbps",
  "golive.tile.obs.auth": "Contraseña rechazada",
  "golive.tile.obs.checking": "Revisando…",
  "golive.tile.obs.checkingSub": "revisando OBS",
  "golive.tile.obs.fixSub": "Configúralo por mí",
  "golive.tile.obs.label": "OBS",
  "golive.tile.obs.manual": "Pegado a mano",
  "golive.tile.obs.manualSub": "sin revisión automática",
  "golive.tile.obs.missing": "Sin configurar",
  "golive.tile.obs.notPointing": "Falta apuntarlo aquí",
  "golive.tile.obs.ok": "Configurado",
  "golive.tile.obs.okSub": "apuntando a Corneta",
  "golive.tile.platforms.label": "Plataformas",
  "golive.tile.platforms.missing.one": "falta: {names}",
  "golive.tile.platforms.missing.other": "faltan: {names}",
  "golive.tile.platforms.none": "Ninguna activada",
  "golive.tile.platforms.noneSub": "Elegir plataformas",
  "golive.tile.platforms.partial": "{ready} de {total} listas",
  "golive.tile.platforms.ready.one": "{count} lista",
  "golive.tile.platforms.ready.other": "{count} listas",
  "golive.tile.safety.count": "{on} de {total} activas",
  "golive.tile.safety.label": "Protecciones",
  "golive.tile.safety.noneSub": "ninguna activa",
  "golive.toast.stopArmed": "Pulsa el atajo de nuevo para terminar el stream.",
  "platforms.footer.hint":
    "Arrastra para cambiar el orden. Las claves quedan en la bóveda del sistema, nunca en un archivo.",
  "platforms.picker.experimental":
    "Funcionan, pero todavía pueden cambiar o fallar.",
  "platforms.summary.allReady.one": "{count} plataforma lista para el stream.",
  "platforms.summary.allReady.other":
    "Las {count} plataformas activas están listas.",
  "platforms.summary.noneOn":
    "Ninguna plataforma activada: activa las que van a recibir el stream.",
  "platforms.summary.partial":
    "{ready} de {total} activas están listas. Resuelve lo que falta directo en la lista.",
  "platforms.target.sub.noKey": "Falta la clave de transmisión",
  "platforms.target.sub.noUrl":
    "Falta la dirección del servidor: ábrela para completarla",
  "platforms.target.sub.off": "Fuera de los próximos streams",
  "platforms.target.sub.ready": "Clave guardada en la bóveda del sistema",
  "platforms.target.sub.auto":
    "{platform} automático: creo la transmisión al dar ¡VAMOS EN VIVO!",
  "platforms.target.sub.connect": "Falta entrar en la cuenta o pegar la clave",
  "chat.source.hint.twitch":
    "Solo el nombre del canal: lo que viene después de twitch.tv/.",
  "chat.source.hint.youtube": "Tu canal (@handle, URL o ID).",
  "chat.source.nickname": "Apodo",
  "chat.source.nickname.optional": "(opcional)",
  "chat.source.nickname.placeholder": "ej.: Pitrol",
  "chat.source.noChannel": "sin canal",
  "chat.source.placeholder.kick": "ej.: xqc",
  "chat.source.placeholder.cinefy": "ej.: kett",
  "chat.source.placeholder.twitch": "ej.: pitrol",
  "chat.source.placeholder.youtube": "ej.: @tucanal",
  "chat.source.platformLabel": "Plataforma",
  "chat.source.remove": "Quitar canal",
  "chat.source.toggle": "Activar o desactivar {name}",
  "chat.source.value.kick": "Nombre en el enlace",
  "chat.source.value.cinefy": "Nombre en el enlace",
  "chat.source.value.twitch": "Canal",
  "chat.source.value.youtube": "Canal",
  "chat.status.connecting": "conectando…",
  "chat.status.empty": "Todavía no hay canales",
  "chat.status.explain.connecting": "conectando…",
  "chat.status.explain.error":
    "se cayó: revisa el nombre del canal. Sigo intentando",
  "chat.status.explain.error.kick":
    "se cayó: a veces Kick bloquea la lectura. Sigo intentando",
  "chat.status.explain.error.cinefy":
    "se cayó: la integración experimental de Cinefy no respondió. Sigo intentando",
  "chat.status.explain.error.youtube":
    "se cayó: revisa el canal (@handle o URL). Sigo intentando",
  "chat.status.explain.live": "en línea",
  "chat.status.explain.waiting":
    "esperando a que empiece el stream: me conecto cuando salga",
  "chat.status.explain.waiting.youtube":
    "esperando a que empiece tu stream de YouTube: me conecto cuando salga",
  "chat.status.label.connecting": "conectando",
  "chat.status.label.dropped": "caído",
  "chat.status.label.live": "en línea",
  "chat.status.label.waiting": "esperando",
  "chat.status.ready": "Todo listo: solo falta conectar",
  "chat.status.ready.auto":
    "Todo listo: conéctalo, o sal al aire y lo conecto yo",
  "chat.status.tooltip": "{source}: {explain}",
  "chat.viewers.count": "{n} viendo",
  "chat.viewers.tooltip.hide":
    "Haz clic para ocultarlo (vuelve en la configuración)",
  "chat.viewers.tooltip.row": "{source}: {n}",
  "chat.youtube.apikey.check": "Verificar",
  "chat.youtube.apikey.checking": "Verificando…",
  "chat.youtube.apikey.label": "Clave de la API de YouTube",
  "chat.youtube.apikey.optional": "· opcional (conviene tenerla)",
  "chat.youtube.apikey.placeholder": "pega tu API key (Data API v3)",
  "chat.youtube.apikey.tooltip":
    "Sin ella, Corneta ya lee el chat y, con YouTube conectado en la pestaña Cuenta, actualiza los espectadores cada 2 minutos. Con ella, el número se actualiza cada 30 segundos y no depende del inicio de sesión.",
  "chat.youtube.creds.guide.hide": "ocultar guía",
  "chat.youtube.creds.guide.show": "¿cómo conseguirlas?",
  "chat.youtube.creds.saved.toast": "Credenciales de YouTube en la bóveda 🔒",
  "settings.deck.desc":
    "Usa el teléfono como panel del stream: marca momentos, activa YA VUELVO, cambia de escena y sigue el chat sin salir del juego.",
  "settings.deck.device.connected": "Conectado ahora",
  "settings.deck.device.paired": "Emparejado el {date}",
  "settings.deck.device.remove": "Quitar",
  "settings.deck.device.removeConfirm": "Haz clic de nuevo para quitarlo",
  "settings.deck.device.removed": "Quité “{name}”. Ya no controla el stream.",
  "settings.deck.devices": "Teléfonos emparejados",
  "settings.deck.devices.empty": "Todavía no hay teléfonos emparejados.",
  "settings.deck.note":
    "Solo funciona en el mismo Wi-Fi. Las claves de transmisión, contraseñas y tokens nunca salen de tu PC. Evita usarlo en un Wi-Fi público.",
  "settings.deck.pair": "Emparejar teléfono",
  "settings.deck.pair.close": "Cerrar",
  "settings.deck.pair.copied":
    "Copié el enlace. Ábrelo en el teléfono antes de 2 minutos.",
  "settings.deck.pair.copy": "Copiar enlace",
  "settings.deck.pair.expired": "Este QR venció. Genera otro.",
  "settings.deck.pair.expires": "Este QR vale por {time} más.",
  "settings.deck.pair.lede": "Escanéalo con la cámara del teléfono.",
  "settings.deck.pair.loading": "Generando el QR…",
  "settings.deck.pair.qrAlt": "QR para emparejar el teléfono",
  "settings.deck.pair.renew": "Generar otro",
  "settings.deck.pair.step1": "Deja el teléfono en el mismo Wi-Fi que tu PC.",
  "settings.deck.pair.step2": "Apunta la cámara al QR y abre el enlace.",
  "settings.deck.pair.step3":
    "Revisa el código y haz clic en Permitir aquí en tu PC.",
  "settings.deck.pair.title": "Emparejar teléfono",
  "settings.deck.status.noNetwork":
    "Activado, pero no encontré la red de casa. Conecta tu PC al Wi-Fi o al cable.",
  "settings.deck.status.on": "Listo en la red de casa, en {address}",
  "settings.deck.status.starting": "Activando…",
  "settings.deck.title": "Modo deck",
  "settings.deck.toggle": "Activar el modo deck",
  "settings.deck.toggle.desc":
    "Abre una página en la red de casa solo para los teléfonos que emparejes. La primera vez, el sistema puede pedir acceso a la red local: permítelo en tu red privada.",
  "sidebar.aria": "Navegación principal",
  "sidebar.group.live": "En el stream",
  "sidebar.group.prepare": "Preparar",
  "sidebar.pending.title": "Hay plataformas esperando configuración",
  "youtube.recovery.open": "Recuperar YouTube",
  "youtube.recovery.loading":
    "Consultando la recuperación de esta instalación…",
  "youtube.recovery.loadFailed":
    "No pude consultar lo pendiente. Inténtalo de nuevo.",
  "youtube.recovery.none":
    "No hay transmisiones pendientes en esta instalación. Puedes volver a usar YouTube automático.",
  "youtube.recovery.pending":
    "Corneta todavía no confirmó que la transmisión anterior terminó. Intentar de nuevo termina ese stream si está activo en YouTube. Si aún no empezó, cancela la programación en YouTube Studio y consulta otra vez. Corneta no borra transmisiones automáticamente.",
  "youtube.recovery.unknown":
    "La conexión se cayó durante la creación y YouTube no confirmó el resultado. Abre YouTube Studio y termina o cancela cualquier transmisión pendiente creada por Corneta antes de permitir otro intento.",
  "youtube.recovery.studio": "Abrir YouTube Studio",
  "youtube.recovery.stopFirst":
    "Detén la transmisión en Corneta antes de recuperar YouTube.",
  "youtube.recovery.confirm":
    "Revisé YouTube Studio y terminé o cancelé las transmisiones pendientes creadas por Corneta.",
  "youtube.recovery.acknowledge":
    "Confirmar la revisión y permitir otro intento",
  "youtube.recovery.retry": "Intentar terminar la transmisión pendiente",
  "youtube.recovery.check": "Consultar de nuevo",
  "chat.youtube.guide.step1":
    "Abre Google Cloud Console y crea un proyecto (ponle cualquier nombre, por ejemplo “Corneta”). Al terminar, revisa arriba que el proyecto nuevo sea el que está seleccionado.",
  "chat.youtube.guide.step2":
    "En el menú **☰ → APIs y servicios → Biblioteca**, busca **YouTube Data API v3** y haz clic en **Habilitar**.",
  "chat.youtube.guide.step3":
    "También en **APIs y servicios**, busca **Pantalla de consentimiento de OAuth** (en las versiones nuevas aparece como **Público** o **Desarrollo de la marca**; en inglés, “Audience” o “Branding”). Si pide el **Tipo de usuario**, elige **Externo** y sigue.",
  "chat.youtube.guide.step4":
    "Completa los **campos obligatorios**: **Nombre de la aplicación** (el que quieras), **Correo electrónico de asistencia del usuario** (tu correo) y, más abajo, **Información de contacto del desarrollador** (tu correo otra vez). Guarda y continúa.",
  "chat.youtube.guide.step5":
    "Busca la sección **Usuarios de prueba** (está en la pestaña **Público** / “Audience”) y **agrega el correo de tu cuenta de YouTube**. Sin eso, el inicio de sesión no funciona.",
  "chat.youtube.guide.step6":
    "En **Credenciales → Crear credenciales → ID de cliente de OAuth**, elige el tipo **TV y dispositivos de entrada limitada** y créalo.",
  "chat.youtube.guide.step7":
    "Copia el **Client ID** y el **Client Secret** y pégalos aquí abajo. ↓",
  "chat.youtube.guide.warn.label": "⚠️ Importante:",
  "chat.youtube.guide.warn.text":
    "mientras la aplicación siga en modo **“Prueba” (Testing)**, que es lo normal sin pasar por la verificación de Google, el inicio de sesión de YouTube **vence cada ~7 días**. Cuando se caiga, vuelve aquí y haz clic en **Entrar** de nuevo. Por eso el paso de agregarte como **Usuario de prueba** es obligatorio (publicar o verificar la aplicación es opcional y bastante más burocrático).",
  "components.app.live.aria.error": "Error en la transmisión",
  "components.app.live.aria.live": "Al aire en todas las plataformas",
  "components.app.live.aria.live.down.one":
    "Al aire, pero {count} plataforma caída",
  "components.app.live.aria.live.down.other":
    "Al aire, pero {count} plataformas caídas",
  "components.app.live.aria.connectingTargets":
    "OBS conectado; conectando con las plataformas",
  "components.app.live.aria.starting": "Esperando a que OBS se conecte",
  "components.app.live.aria.stopped": "Fuera del aire",
  "components.app.loading.boot": "Preparando tu estudio…",
  "components.app.loading.error":
    "No pude leer tu configuración. Inténtalo de nuevo; si sigue así, abre los registros y envíamelos.",
  "components.app.loading.screen": "Afinando esta pantalla…",
  "components.legal.accept":
    "Al continuar, aceptas los {terms} y la {privacy}.",
  "components.legal.link.privacy": "Política de privacidad",
  "components.legal.link.terms": "Términos de uso",
  "components.onboarding.dismissed.toast":
    "Sin prisa: la configuración inicial está en Acerca de → Rehacer la configuración inicial.",
  "components.onboarding.legalUpdate.body":
    "Actualizamos los Términos de uso y la Política de privacidad. Mira lo que cambió: seguir usando Corneta significa aceptar la versión nueva.",
  "components.onboarding.legalUpdate.cta": "Aceptar y continuar",
  "components.onboarding.legalUpdate.title": "Los términos cambiaron",
  "components.telemetry.crashes.body":
    "Si no elegiste antes, viene activado. Envía la etapa y el código del fallo, con tus nombres, rutas y textos borrados antes de salir.",
  "components.telemetry.crashes.title": "Enviar informes de fallos",
  "components.telemetry.notice.allowed":
    "Puede salir: versión, pantalla/etapa, resultado, plataforma como categoría fija, categorías del sistema e ID aleatorios de correlación.",
  "components.telemetry.notice.details":
    "Lo que se puede —y lo que nunca se puede— enviar",
  "components.telemetry.notice.error":
    "No pude guardar tu elección. Revisa las opciones e inténtalo de nuevo.",
  "components.telemetry.notice.forbidden":
    "Nunca entra en el evento: clave de transmisión, token, chat, título/categoría, OCR, imagen, audio, video, ruta local, nombre del equipo, IP como propiedad o registros sin procesar.",
  "components.telemetry.notice.none": "Desactivar las dos",
  "components.telemetry.notice.privacy":
    "Son datos técnicos seudonimizados que PostHog trata por hasta 90 días.",
  "components.telemetry.notice.privacyLink": "Lee la política de privacidad",
  "components.telemetry.notice.save": "Guardar mis elecciones",
  "components.telemetry.notice.saved": "Guardé tu elección.",
  "components.telemetry.notice.subtitle":
    "Si no elegiste antes, los datos de uso quedan desactivados y los informes de fallos, activados. Tus elecciones anteriores se mantienen. Puedes cambiarlas aquí o en Ajustes.",
  "components.telemetry.notice.title": "Tus elecciones de telemetría",
  "components.telemetry.usage.body":
    "Solo se envían si los activas: etapas, versión, categorías del sistema y resultados futuros; nunca contenido del stream ni eventos anteriores a la activación.",
  "components.telemetry.usage.title": "Enviar datos de uso",
  "components.toaster.dismiss.aria": "Cerrar aviso",
  "components.toaster.region.aria": "Avisos",
  "components.ui.copied": "Copiado",
  "components.ui.copy": "Copiar",
  "components.ui.copy.aria": "Copiar {label}",
  "components.ui.experimental.label": "experimental",
  "components.ui.experimental.title":
    "Función experimental: sigue en pruebas, puede fallar o cambiar",
  "components.ui.hint.aria": "Ayuda",
  "components.update.blocked.live":
    "Estás al aire: instalar ahora cortaría el stream.",
  "components.update.check.busy": "Buscando…",
  "components.update.check.cta": "Ver si hay una versión nueva",
  "components.update.store.check": "Buscar en Microsoft Store",
  "components.update.store.headline":
    "Actualización disponible en Microsoft Store",
  "components.update.store.found":
    "La Store tiene una actualización: el aviso está arriba.",
  "components.update.store.current":
    "No hay actualizaciones para este dispositivo en Microsoft Store.",
  "components.update.store.ready":
    "Microsoft Store te va a pedir confirmación. Corneta puede cerrarse durante la instalación.",
  "components.update.store.installing": "Terminando desde Microsoft Store…",
  "components.update.cancelled":
    "Actualización cancelada. Puedes intentarlo de nuevo cuando quieras.",
  "components.update.check.error": "No pude revisar ahora: {error}",
  "components.update.check.found":
    "Salió Corneta {version}: el aviso está arriba.",
  "components.update.check.none":
    "Nada nuevo por aquí: ya tienes la {version}.",
  "components.update.cta": "Actualizar ahora",
  "components.update.cta.blocked.title":
    "No se puede reiniciar en pleno stream",
  "components.update.dismiss.aria": "Cerrar el aviso de la actualización",
  "components.update.dismiss.title":
    "Cerrar el aviso: te aviso otra vez en la próxima revisión",
  "components.update.downloading": "Descargando…",
  "components.update.downloading.pct": "Descargando {pct}%",
  "components.update.headline": "Salió Corneta {version}",
  "components.update.inProgress": "Corneta actualizándose",
  "components.update.installing": "Instalando y reiniciando…",
  "components.update.install.error": "No pude instalar: {error}",
  "components.update.installed.toast":
    "Instalada: cierra y abre Corneta para terminar.",
  "components.update.ready": "La instalo y vuelvo a abrir en un instante.",
  "core.auth.login.error.fallback": "error al iniciar sesión",
  "core.config.saveFailed":
    "No pude guardar tus ajustes. Revisa el espacio en disco e inténtalo de nuevo.",
  "core.config.setAside":
    "No pude leer tus ajustes y empecé de cero. El archivo anterior quedó guardado como {file}.",
  "core.chat.autoConnect.failed":
    "No pude conectar el chat automáticamente: ve a la pantalla Chat y haz clic en Conectar.",
  "core.mesa.camera.blocked":
    "No pude abrir la cámara y el micrófono: el sistema los bloquea. Permítelos en la privacidad.",
  "core.mesa.camera.busy":
    "No pude abrir la cámara. ¿La está usando otra app? Cierra esa app e inténtalo de nuevo.",
  "core.mesa.camera.failed":
    "No pude abrir la cámara: revisa si otro programa la está usando.",
  "core.mesa.error.badInviteAddress":
    "La dirección de la invitación no es válida: pídele una nueva al host.",
  "core.mesa.error.hostGone": "La Mesa se cayó o el host se fue.",
  "core.mesa.error.hostUnreachable":
    "No pude llegar al host. ¿Están en la misma red?",
  "core.mesa.error.joinRefused":
    "La Mesa rechazó la entrada: revisa la invitación o pídele una nueva al host.",
  "core.mesa.error.peerTaken":
    "Alguien ya ocupa tu lugar en la Mesa: espera un momento e inténtalo de nuevo.",
  "core.mesa.error.roomFull":
    "La Mesa está llena: caben {max} personas. Espera a que alguien salga e inténtalo de nuevo.",
  "core.mesa.invite.invalid": "Invitación no válida. Revisa el código.",
  "core.mesa.invite.loopback":
    "Esa invitación apunta a una dirección local. Pídele una nueva al host.",
  "core.mesa.needsInstalledApp":
    "La Mesa necesita la app instalada: usa un servidor en tu PC.",
  "core.mesa.noLanNetwork":
    "Sin red local: no puedo generar una invitación a la que los demás lleguen.",
  "core.mesa.obs.addFailed":
    "No pude poner la Mesa en OBS: revisa que esté abierto y con el WebSocket activado.",
  "core.mesa.obs.added": "Puse la Mesa en tu escena de OBS 🎥",
  "core.mesa.obs.connecting":
    "Conectando con la Mesa… inténtalo de nuevo en un momento.",
  "core.mesa.obs.layoutUpdateFailed":
    "No pude actualizar la cuadrícula en OBS: revisa que esté abierto.",
  "core.mesa.obs.layoutUpdated": "Actualicé la cuadrícula en OBS",
  "core.mesa.obs.removeFailed":
    "No pude quitar la Mesa de OBS: revisa que esté abierto.",
  "core.mesa.obs.removed": "Quité la Mesa de OBS.",
  "core.mesa.peer.unknownName": "invitado",
  "core.mesa.server.startFailed":
    "No pude iniciar el servidor de la Mesa. ¿Hay otra Corneta abierta? Ciérrala e inténtalo de nuevo.",
  "core.mock.alert.resub.message": "¡muchísimas gracias!",
  "core.mock.alert.reward.message": "pon la del principio",
  "core.mock.alert.reward.title": "Pedir una canción",
  "core.mock.chat.announcement": "¡Torneo de la comunidad hoy a las 21 h!",
  "core.mock.chat.first": "primera vez aquí, qué bueno está esto",
  "core.mock.chat.pinned": "Reglas del chat: respeto ante todo 👇",
  "core.mock.chat.poll.a": "Terror",
  "core.mock.chat.poll.b": "Carreras",
  "core.mock.chat.poll.c": "Pelea",
  "core.mock.chat.poll.question": "¿Qué juego en el próximo stream?",
  "core.mock.chat.reply": "totalmente de acuerdo",
  "core.mock.chat.streak": "{user} vio 7 streams seguidos",
  "core.mock.alert.superchat.message": "¡manda un saludo!",
  "core.mock.alert.tier.member": "Miembro",
  "core.mock.alertToken.ok": "demo: token válido",
  "core.mock.captureFrame.unavailable":
    "captura de fotograma solo en la app instalada (y en vivo)",
  "core.mock.chat.msg.1": "¡buenas, buenas!",
  "core.mock.chat.msg.10": "📣📣📣",
  "core.mock.chat.msg.11": "suena esa corneta",
  "core.mock.chat.msg.12": "GG",
  "core.mock.chat.msg.13": "¿a alguien más se le congela?",
  "core.mock.chat.msg.14": "¡otra partida!",
  "core.mock.chat.msg.2": "jajajaja",
  "core.mock.chat.msg.3": "¿cuál es la build?",
  "core.mock.chat.msg.4": "primero 🎉",
  "core.mock.chat.msg.5": "¿tienes lag?",
  "core.mock.chat.msg.6": "se oye bajito",
  "core.mock.chat.msg.7": "¡buen stream!",
  "core.mock.chat.msg.8": "un saludo para México",
  "core.mock.chat.msg.9": "¿qué juego es ese?",
  "core.mock.chat.self": "tú",
  "core.mock.live.title.1": "modo difícil hasta terminarlo",
  "core.mock.live.title.2": "construyendo la base con el chat",
  "core.mock.live.title.3": "una más y me duermo",
  "core.mock.live.title.4": "primera vez en este juego",
  "core.mock.live.title.5": "el chat elige, yo juego",
  "core.mock.live.title.6": "charla y café",
  "core.mock.marker.twitchDropped": "Twitch se cayó",
  "core.mock.target.test.ok": "demo: accesible",
  "core.mock.youtubeKey.ok": "demo: clave válida",
  "core.platform.custom.name": "Personalizado",
  "core.platform.custom.note":
    "Escribes la dirección RTMP o RTMPS: sirve para cualquier destino compatible que no esté en la lista.",
  "core.platform.facebook.note":
    "Solo acepta conexión cifrada (RTMPS). El modo antiguo sin protección ya no existe: la dirección de aquí ya es la correcta.",
  "core.platform.instagram.note":
    "Se puede transmitir con cuenta pública y mil seguidores o más.",
  "core.platform.kick.note":
    "La clave sale del panel de creador de Kick. La URL ya viene con el servidor estándar: si tu panel muestra otra, cámbiala aquí.",
  "core.platform.tagline.custom": "Cualquier servidor RTMP o RTMPS",
  "core.platform.tagline.facebook": "Stream para página o perfil",
  "core.platform.tagline.instagram":
    "Video vertical: cuenta pública con mil seguidores",
  "core.platform.tagline.kick": "Al estilo de Twitch",
  "core.platform.tagline.tiktok":
    "Video vertical: necesita una cuenta habilitada",
  "core.platform.tagline.twitch": "El stream de siempre",
  "core.platform.tagline.x": "La clave sale de Media Studio",
  "core.platform.tagline.youtube": "Aguanta calidad alta sin problema",
  "core.platform.tiktok.note":
    "Video vertical (720×1280, formato de teléfono). Para transmitir, TikTok tiene que habilitar tu cuenta, y no todo el mundo consigue la clave por su cuenta.",
  "core.platform.twitch.note":
    "Si no eres partner, Twitch acepta unos 6000 kbps. Cuanto más cerca esté su servidor, menos cortes.",
  "core.platform.x.note":
    "La URL y la clave salen de Media Studio de X (pestaña Producer): el enlace de aquí abajo te lleva.",
  "core.platform.youtube.note":
    "Haz que OBS envíe un keyframe (un fotograma que reinicia la imagen) cada 2 s, como máximo cada 4 s.",
  "core.profile.default.name": "Predeterminado",
  "core.target.issue.badUrl": "URL no válida: usa rtmp:// o rtmps://",
  "core.target.issue.noKey": "sin clave",
  "core.target.issue.noName": "nombre vacío",
  "core.target.issue.noUrl": "URL sin definir",
  "encoding.band.cta.hybridOk": "Usar Inteligente: cabe en tu subida",
  "encoding.band.cta.hybridWarn":
    "Usar Inteligente: queda al límite, pero pasa",
  "encoding.band.fix.passthrough":
    "Baja el **bitrate en OBS** ({link}) o quita una plataforma.",
  "encoding.band.fix.passthrough.link": "ver la guía →",
  "encoding.band.fix.tuning":
    "Baja la calidad en el {link} o quita una plataforma.",
  "encoding.band.fix.tuning.link": "ajuste fino",
  "encoding.band.over.body":
    "Este modo pide **{bitrate}** de subida, pero tu internet midió **{mbps} Mbps**. Se va a trabar en pleno stream.",
  "encoding.card.upload.label": "Subida",
  "encoding.close": "Cerrar",
  "encoding.encoder.cpu": "Procesador (x264)",
  "encoding.encoder.gpu": "Tarjeta gráfica ({label})",
  "encoding.encoders.error":
    "No pude ver qué tiene este equipo para recodificar. Inténtalo de nuevo.",
  "encoding.encoders.loading": "Viendo qué tiene este equipo…",
  "encoding.encoders.noHw":
    "Sin tarjeta gráfica por aquí: funciona con el procesador, solo que pesa más.",
  "encoding.encoders.title": "Qué recodifica en este equipo",
  "encoding.encoders.unavailable.sr": "(no disponible en este equipo)",
  "encoding.empty.cta": "Activar una plataforma",
  "encoding.empty.title": "Ninguna plataforma activada",
  "encoding.fit.bad": "más de lo que sube tu internet",
  "encoding.fit.ok": "cabe de sobra en tu subida",
  "encoding.fit.warn": "al límite de tu subida",
  "encoding.guide.badge.redo": "lo convierto yo",
  "encoding.guide.copy.suffix": "— reciben **exactamente** lo que sale de OBS",
  "encoding.guide.done": "OBS ya quedó listo",
  "encoding.guide.encoder.error":
    "No pude ver los codificadores de este equipo. Inténtalo de nuevo en Calidad.",
  "encoding.guide.encoder.checking": "Revisando la tarjeta gráfica…",
  "encoding.guide.encoder.cpuOnly": "Procesador: es lo que tiene este equipo",
  "encoding.guide.noPlatforms":
    "(todavía no hay plataformas activas: los números de abajo suponen 1080p)",
  "encoding.guide.nohw.fps30":
    "Sin tarjeta gráfica, a tu PC le puede costar {res}30: si el stream se traba o el juego se congela, baja la salida a 720p (pestaña Vídeo). Salvo en juegos muy rápidos, nadie lo nota.",
  "encoding.guide.nohw.fps60":
    "Sin tarjeta gráfica, a tu PC le puede costar {res}60: si el stream se traba o el juego se congela, baja los FPS a 30 (pestaña Vídeo). Pesa casi la mitad y, salvo en juegos muy rápidos, nadie lo nota.",
  "encoding.guide.path.lede": "OBS codifica tu video **una vez**. Después:",
  "encoding.guide.path.title": "Qué recibe cada plataforma hoy",
  "encoding.guide.row.bitrate": "Bitrate",
  "encoding.guide.row.bitrate.noteCopy":
    "por encima de eso, {platform} congela el stream",
  "encoding.guide.row.bitrate.noteFree":
    "cuanto mejor la señal, mejor la salida",
  "encoding.guide.row.encoder": "Codificador",
  "encoding.guide.row.keyframe": "Intervalo de fotogramas clave",
  "encoding.guide.row.rateControl": "Control de frecuencia",
  "encoding.guide.row.video": "Video (pestaña Vídeo)",
  "encoding.guide.row.video.note720":
    "tus plataformas salen en 720p: enviar más que eso solo carga tu PC, sin ganar nada",
  "encoding.guide.row.video.noteFullHd":
    "la misma resolución de la salida: evita que la imagen se vea borrosa",
  "encoding.guide.setup.title": "Configúralo así: OBS → Ajustes → **Salida**",
  "encoding.guide.simpleMode":
    "En el modo **Sencillo** de OBS solo aparecen el bitrate y el codificador, y con eso basta. Estos ajustes se hacen a mano.",
  "encoding.guide.title": "La calidad correcta en OBS",
  "encoding.guide.why.cbr":
    "**CBR + un fotograma clave cada 2 s** es lo que exigen las plataformas. Con otra cosa, el stream se queda cargando para los espectadores.",
  "encoding.guide.why.changed.strong": "¿Cambiaste las plataformas?",
  "encoding.guide.why.changed.text":
    "Vuelve aquí: los números de arriba siguen tu configuración.",
  "encoding.guide.why.onepass.strong": "Una sola pasada.",
  "encoding.guide.why.onepass.text":
    "Rehacer el video sin necesidad solo pierde calidad.",
  "encoding.header.subtitle":
    "Cuánta calidad sale a cada plataforma y cuánto va a sudar tu PC por eso.",
  "encoding.header.title": "Calidad",
  "encoding.load.label": "Carga en tu PC (estimada)",
  "encoding.load.word.easy": "tranquila",
  "encoding.load.word.heavy": "pesada",
  "encoding.load.word.max": "al límite",
  "encoding.load.word.warm": "se nota",
  "encoding.mode.hybrid.desc":
    "Ajusta cada plataforma solo donde hace falta. Lo decide por su cuenta.",
  "encoding.mode.hybrid.tag": "Recomendado",
  "encoding.mode.hybrid.title": "Inteligente",
  "encoding.mode.passthrough.desc":
    "La misma imagen va a todas las plataformas, con los mismos ajustes.",
  "encoding.mode.passthrough.tag": "Más ligero",
  "encoding.mode.passthrough.title": "Tal cual",
  "encoding.mode.perPlatform.desc":
    "La mejor imagen posible para cada plataforma, pero es el más pesado.",
  "encoding.mode.perPlatform.tag": "Máx. calidad",
  "encoding.mode.perPlatform.title": "A medida",
  "encoding.obs.guideLink": "Ver la guía completa de OBS →",
  "encoding.obs.lcd":
    "Las plataformas **en copia** necesitan OBS a **~{bitrate}**: es lo máximo que acepta **{platform}**.",
  "encoding.obs.noCopy":
    "Ninguna plataforma **en copia** ahora: cuanto mejor la señal de OBS, mejor la salida.",
  "encoding.obs.path": "En OBS: Ajustes → Salida → Bitrate de vídeo. ",
  "encoding.sessions.over.hybrid":
    "Este modo pide **{n} recodificaciones en la tarjeta gráfica** al mismo tiempo, pero debe de aguantar unas **{max}**. Puede fallar en pleno stream: vuelve a poner algunas plataformas en **Copiar** en el ajuste fino.",
  "encoding.sessions.over.other":
    "Este modo pide **{n} recodificaciones en la tarjeta gráfica** al mismo tiempo, pero debe de aguantar unas **{max}**. Puede fallar en pleno stream: usa **Inteligente** o quita una plataforma.",
  "encoding.target.bitrate.aria": "Bitrate de {platform} en kbps",
  "encoding.target.bitrate.close": "cerrar",
  "encoding.target.bitrate.edit": "ajustar número",
  "encoding.target.bitrate.range": "entre {min} y {max}",
  "encoding.target.bitrate.useRecommended": "usar recomendado ({kbps})",
  "encoding.target.codecReason":
    "Convertido a H.264 porque {platform} no acepta {codec}.",
  "encoding.target.copy.badge": "en copia",
  "encoding.target.copy.body":
    "La calidad se define en OBS (bitrate, resolución, fps).",
  "encoding.target.copy.codecWarn":
    "⚠ {platform} no acepta {codec} en copia: cambia a “Recodificar”",
  "encoding.target.copy.headline": "va exactamente como sale de OBS",
  "encoding.target.copy.resolution": "resolución y fps: los de OBS",
  "encoding.target.copy.verticalWarn":
    "⚠ aquí va a salir de lado: cambia a “Recodificar”",
  "encoding.target.encoder.aria": "Quién recodifica en {platform}",
  "encoding.target.encoder.auto": "Automático",
  "encoding.target.encoder.hint":
    "La tarjeta gráfica le quita trabajo al procesador. El procesador da la mejor imagen, pero carga más tu PC.",
  "encoding.target.encoder.label": "Quién recodifica",
  "encoding.target.encoder.uses": "usa {encoder}",
  "encoding.target.override.auto.copy": "Auto (copia)",
  "encoding.target.override.auto.transcode": "Auto (recodifica)",
  "encoding.target.override.copy": "Copiar",
  "encoding.target.override.transcode": "Recodificar",
  "encoding.target.quality.custom": "personalizado",
  "encoding.target.quality.hint":
    "Una mejor imagen pide más subida. Estándar es lo que recomienda la plataforma.",
  "encoding.target.quality.label": "Calidad de la imagen",
  "encoding.target.quality.summary": "{stop} · {bitrate} · {link}",
  "encoding.target.reframe": "Encuadrar 9:16",
  "encoding.target.stop.eco": "Económico",
  "encoding.target.stop.sharp": "Nítido",
  "encoding.target.stop.standard": "Estándar",
  "encoding.tuning.advanced": "(avanzado)",
  "encoding.tuning.noPlatforms":
    "Ninguna plataforma activa. Activa una en Plataformas para ajustar su calidad.",
  "encoding.tuning.passthrough.empty":
    "En **Tal cual** no hay nada que ajustar: la calidad se define en OBS. ",
  "encoding.tuning.passthrough.guideLink": "Ver la guía de OBS →",
  "encoding.tuning.title": "Ajuste fino por plataforma",
  "encoding.upload.measure.error": "No pude medir la subida. ¿Sin internet?",
  "encoding.upload.measureAgain": "medir de nuevo",
  "encoding.upload.measureNow": "medir ahora",
  "encoding.upload.measured": "Tu internet sube **~{mbps} Mbps**. ",
  "encoding.upload.measuring": "midiendo…",
  "encoding.upload.onair": "La medición queda para después del stream.",
  "encoding.upload.unmeasured": "Todavía no medí tu internet. ",
  "encoding.vertical.cta.auto": "Volver a Auto: se ajusta en vertical",
  "encoding.vertical.cta.hybrid": "Usar Inteligente: lo arregla solo",
  "encoding.vertical.warn.copy":
    "En copia va el video horizontal a **{platforms}**, que solo acepta video vertical: el stream va a salir de lado o ni siquiera va a entrar.",
  "encoding.vertical.warn.passthrough":
    "Tal cual envía el video horizontal a **{platforms}**, que solo acepta video vertical: el stream va a salir de lado o ni siquiera va a entrar.",
  "encoding.wizard.cta.connecting": "Conectando…",
  "encoding.wizard.cta.done": "Cerrar la guía",
  "encoding.wizard.cta.retry": "Intentar de nuevo",
  "encoding.wizard.error.auth.tip1":
    "Busca la contraseña correcta en OBS: Herramientas → Ajustes del servidor WebSocket → Mostrar información de conexión.",
  "encoding.wizard.error.auth.tip2":
    "Pégala en el paso 2 de aquí arriba e inténtalo de nuevo.",
  "encoding.wizard.error.auth.tip3":
    "Si “Habilitar autenticación” está desmarcado en OBS, es porque no hay contraseña: deja el campo vacío.",
  "encoding.wizard.error.auth.title":
    "La contraseña del WebSocket no coincide.",
  "encoding.wizard.error.details": "Ver detalle técnico",
  "encoding.wizard.error.generic.tip1":
    "Revisa que OBS esté abierto y con el WebSocket activado (Herramientas → Ajustes del servidor WebSocket).",
  "encoding.wizard.error.generic.tip2":
    "Sin estrés: puedes configurarlo a mano aquí abajo.",
  "encoding.wizard.error.generic.title": "No pude configurar OBS sola.",
  "encoding.wizard.error.notfound.tip1": "¿OBS está abierto en tu PC?",
  "encoding.wizard.error.notfound.tip2":
    "¿El WebSocket está activado? Herramientas → Ajustes del servidor WebSocket → Habilitar servidor WebSocket.",
  "encoding.wizard.error.notfound.tip3":
    "¿El puerto sigue siendo el predeterminado, 4455?",
  "encoding.wizard.error.notfound.tip4":
    "Puede que un firewall esté bloqueando la conexión: permite OBS.",
  "encoding.wizard.error.notfound.title": "No encontré OBS para conectarme.",
  "encoding.wizard.manual.key": "Clave de retransmisión",
  "encoding.wizard.manual.lede":
    "A mano también es rápido. En OBS: **Ajustes → Emisión → Servicio “Personalizado”** y pega estos dos campos:",
  "encoding.wizard.manual.lede.other":
    "En tu programa, busca en los ajustes de transmisión la opción de **servidor personalizado (RTMP)** y pega estos dos campos:",
  "encoding.wizard.manual.lede.streamlabs":
    "En Streamlabs, abre los ajustes de transmisión, haz clic en **Hacer streaming a ingesta personalizada** (en inglés, **Stream to custom ingest**) y pega estos dos campos:",
  "encoding.wizard.manual.note.autostart":
    "Con eso pegado, al dar **¡VAMOS EN VIVO!** intento iniciar la transmisión en OBS por ti. Si no pasa nada, haz clic en **Iniciar Transmisión** en OBS.",
  "encoding.wizard.manual.note.manual":
    "¿Pegaste los dos en OBS? Entonces ya apunta a Corneta, sin ningún WebSocket de por medio.",
  "encoding.wizard.manual.note.other":
    "A la hora del stream, pulsa primero **¡VAMOS EN VIVO!** aquí y después inicia la transmisión en tu programa.",
  "encoding.wizard.manual.note.streamlabs":
    "A la hora del stream, pulsa primero **¡VAMOS EN VIVO!** aquí y después inicia la transmisión en Streamlabs.",
  "encoding.wizard.manual.server": "Servidor",
  "encoding.wizard.manual.toggle": "Prefiero configurarlo a mano",
  "encoding.wizard.ok.autostart":
    "¡Conectado! OBS ya apunta a Corneta. Cuando des **¡VAMOS EN VIVO!**, hago que OBS empiece a transmitir solo.",
  "encoding.wizard.ok.manual":
    "¡Conectado! OBS ya apunta a Corneta. A la hora del stream, solo haz clic en **Iniciar Transmisión** en OBS.",
  "encoding.wizard.step2.body":
    "Si **Habilitar autenticación** está marcado, haz clic en **Mostrar información de conexión**, copia la contraseña y pégala aquí. ¿No hay contraseña? Déjalo vacío.",
  "encoding.wizard.step2.placeholder": "contraseña del WebSocket",
  "encoding.wizard.step2.title": "Contraseña (si hay)",
  "encoding.wizard.subtitle": "Corneta configura OBS sola.",
  "encoding.wizard.title": "Conectar con OBS",
  "golive.band.test": "Medir ahora",
  "golive.band.test.disabledTitle":
    "El stream está subiendo: medir ahora le quitaría ancho de banda",
  "golive.band.testing": "Probando…",
  "golive.bar.dismiss.aria": "Descartar el aviso",
  "golive.bar.down": "{n} plataforma(s) caída(s)",
  "golive.bar.error.aria": "Abrir el panel en vivo: la transmisión se cayó",
  "golive.bar.error.hint":
    "haz clic aquí para ver qué pasó e intentar de nuevo",
  "golive.bar.error.title": "La transmisión se cayó",
  "golive.bar.onAir": "al aire",
  "golive.bar.open.aria": "Abrir el panel en vivo",
  "golive.bar.panel": "Panel",
  "golive.bar.protection.bitrate": "Auto-bitrate",
  "golive.bar.protection.brb": "YA VUELVO",
  "golive.bar.connectingTargets":
    "OBS conectado · conectando con las plataformas…",
  "golive.bar.waitingObs": "Esperando a OBS…",
  "golive.bar.watching": "viendo",
  "golive.block.updating":
    "Corneta se está actualizando. Espera a que se abra de nuevo antes de empezar el stream.",
  "golive.brb.back": "¡Volví!",
  "golive.brb.now": "YA VUELVO ahora",
  "golive.brb.title.back": "Quita el aviso del aire y vuelve a tu contenido",
  "golive.brb.title.on":
    "Pone la pantalla “YA VUELVO” al aire (con el micrófono en silencio)",
  "golive.brb.toast.back": "¡Volviste! Tu contenido está al aire de nuevo",
  "golive.brb.toast.on":
    "YA VUELVO al aire: ve con calma, el micrófono está en silencio",
  "golive.cancel": "Cancelar",
  "golive.checkup.checking": "revisando…",
  "golive.checkup.encoder": "Codificador disponible",
  "golive.checkup.obsPointing": "OBS apuntando a Corneta",
  "golive.checkup.state.bad": "con problema",
  "golive.checkup.state.ok": "hecho",
  "golive.checkup.state.warn": "falta",
  "golive.checkup.tip":
    "En OBS, en {caminho}, revisa {taxa} y {keyframe}. El modo Sencillo no muestra el intervalo de fotogramas clave, y YouTube suele pedir 2 s.",
  "golive.checkup.tip.keyframe": "Intervalo de fotogramas clave: 2",
  "golive.checkup.tip.path":
    "Ajustes → Salida → Modo de salida: Avanzado → pestaña Emisión",
  "golive.checkup.tip.rateControl": "Control de frecuencia: CBR",
  "golive.cta": "¡VAMOS EN VIVO!",
  "golive.cta.aria": "Vamos en vivo",
  "golive.error.body":
    "La transmisión se detuvo. Mira los registros o inténtalo de nuevo.",
  "golive.error.errorId": "ID del error",
  "golive.error.logs": "Ver registros",
  "golive.error.operationId": "ID de la operación",
  "golive.error.retry": "Intentar de nuevo",
  "golive.error.title": "No pude mantener tu stream al aire",
  "golive.header.subtitle":
    "Revisa que todo esté listo, ponle título y sal al aire en todas a la vez.",
  "golive.header.title": "En vivo",
  "golive.machine.label": "Máquina",
  "golive.marker.button": "Marcar momento",
  "golive.marker.title": "Dejar un marcador en el informe",
  "golive.marker.titleShortcut":
    "Dejar un marcador en el informe (atajo: {shortcut})",
  "golive.obs.check": "Revisar OBS",
  "golive.obs.field.key": "Clave de retransmisión",
  "golive.obs.field.server": "Servidor",
  "golive.obs.fixForMe": "Configúralo por mí",
  "golive.obs.hint": "En OBS: {caminho} y pega los dos campos de abajo.",
  "golive.obs.hint.path": "Ajustes → Emisión → Servicio “Personalizado”",
  "golive.obs.key.note":
    "Esta clave es solo entre OBS y Corneta: no es de ninguna plataforma.",
  "golive.obs.qualityGuide":
    "¿Cuál es la mejor calidad para OBS? Guía rápida →",
  "golive.obs.startStreamingButton": "Iniciar Transmisión",
  "golive.onlyWhenLive": "Disponible cuando estés al aire",
  "golive.preflight.body":
    "Puedes salir al aire de todos modos: el stream empieza cuando OBS envíe el video.",
  "golive.preflight.goAnyway": "Salir de todos modos",
  "golive.preflight.title": "OBS todavía no apunta aquí",
  "golive.rescue.authFailed":
    "Encontré OBS, pero la contraseña del WebSocket no coincide: revísala en Ajustes → OBS.",
  "golive.rescue.body": "¿Está abierto? ¿Hiciste clic en {botao}?",
  "golive.rescue.notPointing": "Encontré OBS, pero no apunta a Corneta.",
  "golive.rescue.notReachable":
    "No encontré OBS: parece cerrado o con el WebSocket desactivado.",
  "golive.rescue.title": "OBS todavía no se conectó",
  "golive.security.bitrate.desc":
    "si tu internet se pone lenta, bajo la calidad antes de que el stream se congele",
  "golive.security.bitrate.desc.off":
    "si tu internet se pone lenta, el stream se congela en vez de solo bajar la calidad",
  "golive.security.bitrate.label": "Auto-bitrate",
  "golive.security.blackScreen.desc":
    "te aviso si la imagen de OBS queda toda negra por más de 10 s",
  "golive.security.blackScreen.desc.off":
    "si la captura se apaga, nadie te avisa que el stream está en negro",
  "golive.security.blackScreen.label": "Alerta de pantalla negra",
  "golive.security.brb.desc":
    "si OBS se cae, paso a YA VUELVO y el stream ni parpadea",
  "golive.security.brb.desc.off":
    "si OBS se cae, tu audiencia se queda mirando una pantalla congelada",
  "golive.security.brb.label": "YA VUELVO",
  "golive.security.frozen.desc":
    "te aviso si la imagen de OBS queda quieta por más de 20 s",
  "golive.security.frozen.desc.off":
    "si la captura se traba, nadie te avisa que la imagen se congeló",
  "golive.security.frozen.label": "Alerta de imagen congelada",
  "golive.security.loudness.desc": "ajusto tu volumen sola",
  "golive.security.loudness.label": "Normalizador de audio",
  "golive.security.silent.desc":
    "te aviso si no sale ningún sonido de OBS por más de 30 s",
  "golive.security.silent.desc.off":
    "si el micrófono se silencia desde el cable, nadie te avisa que el stream está sin sonido",
  "golive.security.silent.label": "Alerta de stream sin sonido",
  "golive.blackScreen.body":
    "Hace más de 10 s que la imagen de OBS está toda negra. Revisa la escena y la captura del juego o de la pantalla. Cuando la imagen vuelva, este aviso se va solo.",
  "golive.blackScreen.title": "Tu stream está con la pantalla negra",
  "golive.frozen.body":
    "Hace más de 20 s que la imagen de OBS no se mueve. Revisa la captura del juego o de la cámara. Cuando la imagen vuelva a moverse, este aviso se va solo.",
  "golive.frozen.title": "La imagen de tu stream se congeló",
  "golive.silent.body":
    "Hace más de 30 s que no sale ningún sonido de OBS. Revisa el micrófono (también el botón del cable) y el audio del juego. Cuando el sonido vuelva, este aviso se va solo.",
  "golive.silent.title": "Tu stream está sin sonido",
  "golive.watch.dismiss": "Es a propósito",
  "golive.signalLost.body":
    "Para los espectadores, la pantalla se congeló. Revisa OBS (¿se cerró?, ¿dejó de transmitir?). Cuando la señal vuelva, sigo sola.",
  "golive.signalLost.title":
    "La señal de OBS desapareció: tu stream está sin imagen",
  "golive.starting.autoObs":
    "Le pedí a OBS que transmita. Si esta pantalla no cambia, haz clic en {botao} en OBS.",
  "golive.starting.manualObs":
    "En OBS, haz clic en {botao}: Corneta sale al aire sola.",
  "golive.starting.connectingTargets":
    "OBS conectado: abriendo las plataformas…",
  "golive.starting.waiting": "Esperando a que OBS se conecte…",
  "golive.stat.bitrate": "Bitrate",
  "golive.stat.drops": "Caídas",
  "golive.stat.fps": "FPS",
  "golive.stat.uptime": "Al aire",
  "golive.state.brb": "YA VUELVO al aire",
  "golive.state.connecting": "Conectando",
  "golive.state.ended": "Terminada",
  "golive.state.error": "Error",
  "golive.state.idle": "En espera",
  "golive.state.live": "Al aire",
  "golive.state.paused": "En pausa",
  "golive.state.reconnecting": "Reconectando",
  "golive.state.signalLost": "Sin señal de OBS",
  "golive.state.waiting": "Esperando señal",
  "golive.stop": "Cortar transmisión",
  "golive.stop.confirm": "¿Cortar de verdad? (haz clic otra vez)",
  "golive.instagram.endThere":
    "Al terminar, haz clic primero en **Finalizar video en vivo** en Instagram.",
  "golive.instagram.pressed": "Ya hice clic",
  "golive.instagram.pressGoLive":
    "Falta hacer clic en **Transmitir en vivo** en Instagram.",
  "golive.own.cover.change": "Cambiar miniatura",
  "golive.own.cover.pick": "Elegir miniatura",
  "golive.own.cover.remove": "Quitar miniatura",
  "golive.own.has": "tiene el suyo",
  "golive.own.label": "Cambiar solo en",
  "golive.own.tags": "Etiquetas",
  "golive.own.tags.add": "Escribe una etiqueta y pulsa Enter",
  "golive.own.tags.first": "PrimeraVez",
  "golive.own.tags.language": "Español",
  "golive.own.tags.noSpoilers": "SinSpoilers",
  "golive.own.tags.reading": "Leyendo las etiquetas de allá…",
  "golive.own.tags.remove": "Quitar {tag}",
  "golive.own.tags.suggest": "Poner {tag}",
  "golive.own.tags.unread":
    "No pude leer las etiquetas de allá. Las de aquí las reemplazan.",
  "golive.own.title": "Título de {platform}",
  "golive.own.title.empty": "Si queda vacío, va el título general.",
  "golive.streamInfo.applied": "Actualicé {n} plataforma(s)",
  "golive.streamInfo.apply": "Enviar a las plataformas",
  "golive.streamInfo.game.placeholder": "Juego o categoría",
  "golive.streamInfo.game.suggestions": "Categorías encontradas",
  "golive.streamInfo.profile.label": "Perfil",
  "golive.streamInfo.profile.locked":
    "Puedes cambiar de perfil cuando termine el stream",
  "golive.streamInfo.later": "se envía cuando empiece el stream",
  "golive.streamInfo.partial": "{ok}/{total} ok: mira los detalles",
  "golive.streamInfo.saved": "Guardado. Se envía cuando empiece el stream.",
  "golive.streamInfo.signIn": "Entrar en la cuenta →",
  "golive.streamInfo.teaser":
    "Entra en tu cuenta y define desde aquí el título (y el juego) de todas las plataformas, sin abrir Studio ni paneles.",
  "golive.streamInfo.title": "Título del stream",
  "golive.streamInfo.title.placeholder": "Título del stream (vale para todas)",
  "golive.streamInfo.youtubeAuto.desc":
    "Corneta crea la transmisión al dar ¡VAMOS EN VIVO!, sin abrir Studio.",
  "golive.streamInfo.youtubeAuto.title": "YouTube automático",
  "golive.streamInfo.youtubeKids.desc":
    "YouTube desactiva el chat del stream. Márcalo solo si es contenido para niños.",
  "golive.streamInfo.youtubeKids.title": "Es contenido para niños",
  "golive.streamInfo.youtubeNote":
    "El juego no va a YouTube. Ahí van el título y la miniatura.",
  "golive.streamInfo.youtubePrivacy.label": "Quién ve el stream",
  "golive.streamInfo.youtubePrivacy.private": "Privado (solo tú)",
  "golive.streamInfo.youtubePrivacy.public": "Público",
  "golive.streamInfo.youtubePrivacy.unlisted":
    "No listado (solo quien tenga el enlace)",
  "golive.target.openAnother": "Abrir otro stream",
  "golive.target.openChannel.aria": "Abrir el canal de {nome}",
  "golive.target.openChannel.title": "Abrir el canal en la plataforma",
  "golive.target.pause": "Pausar",
  "golive.target.pause.title": "Pausar esta plataforma",
  "golive.target.platform.confirmed": "{platform} confirmó que estás al aire",
  "golive.target.platform.fix": "Corregir ahora",
  "golive.target.platform.fix.title":
    "Corneta recodifica este destino hasta el final del stream. Pasa unos segundos en Reconectando y usa más GPU o CPU.",
  "golive.target.platform.guide.audio":
    "En OBS: Ajustes → Audio → Frecuencia de muestreo: 48 kHz, y Ajustes → Salida → Bitrate de audio: 160.",
  "golive.target.platform.guide.bitrate":
    "En OBS: Ajustes → Salida → Bitrate de vídeo (en el modo Avanzado, pestaña Emisión → Tasa de bits). Usa el valor que la plataforma recomienda para tu resolución y FPS.",
  "golive.target.platform.guide.frameRate":
    "En OBS: Ajustes → Vídeo → Valores comunes de FPS: 30 o 60.",
  "golive.target.platform.guide.keyframes":
    "En OBS: Ajustes → Salida → Modo de salida: Avanzado → pestaña Emisión → Intervalo de fotogramas clave: 2. El modo Avanzado guarda el codificador y el bitrate por separado: revisa los dos.",
  "golive.target.platform.guide.other":
    "En OBS, revisa Ajustes → Salida y Ajustes → Vídeo: la plataforma pidió un ajuste de configuración.",
  "golive.target.platform.guide.resolution":
    "En OBS: Ajustes → Vídeo → Resolución de salida (Escalada): 1920x1080 o 1280x720.",
  "golive.target.platform.guide.toggle": "Cómo evitarlo en OBS",
  "golive.target.platform.issue":
    "{platform} confirmó el stream, pero avisa: {issue}",
  "golive.target.platform.notLive":
    "{platform} todavía no muestra tu stream. Revisa la clave y el canal.",
  "golive.target.platform.reencoded":
    "Recodificado por Corneta hasta el final del stream.",
  "golive.target.platform.reencodedPending":
    "Recodificado por Corneta. El aviso de la plataforma puede tardar unos minutos en irse.",
  "golive.target.platform.transcoded":
    "Corneta ya recodifica este destino: ajusta su preset en Calidad.",
  "golive.target.platform.transcoded.open": "Abrir Calidad",
  "golive.target.platform.topic.audio": "audio fuera de lo recomendado",
  "golive.target.platform.topic.bitrateHigh":
    "bitrate por encima de lo recomendado",
  "golive.target.platform.topic.bitrateLow":
    "bitrate por debajo de lo recomendado",
  "golive.target.platform.topic.frameRate": "FPS fuera de lo recomendado",
  "golive.target.platform.topic.keyframes":
    "intervalo de fotogramas clave fuera de lo recomendado (usa 2 s)",
  "golive.target.platform.topic.other": "configuración fuera de lo recomendado",
  "golive.target.platform.topic.resolution":
    "resolución fuera de lo recomendado",
  "golive.target.platform.topic.signal": "la señal está débil",
  "golive.target.platform.topic.slowUpload":
    "el video está llegando lento; tu conexión puede estar al límite",
  "golive.target.resume": "Reanudar",
  "golive.target.resume.title": "Reanudar esta plataforma",
  "golive.target.retry": "Intentar de nuevo",
  "golive.target.seeAccount": "Ver la cuenta →",
  "golive.target.swapKey": "Cambiar la clave →",
  "golive.timer.onAir": "al aire",
  "golive.toast.canceled": "Cancelado: no llegaste a salir al aire.",
  "golive.toast.marker.failed":
    "No se pudo marcar en el VOD de {platform} ahora. En el informe sí quedó.",
  "golive.toast.marker.reconnect":
    "No se pudo marcar en el VOD de {platform}: reconecta la cuenta en Plataformas. En el informe sí quedó.",
  "golive.toast.marker.unavailable":
    "No se pudo marcar en el VOD de {platform}: solo funciona cuando el stream queda guardado en el canal (VOD activado). En el informe sí quedó.",
  "golive.toast.markerSaved": "Momento marcado 📍: aparece en el informe",
  "golive.toast.markerSavedOn":
    "Momento marcado 📍: está en el informe y en el VOD de {platforms}",
  "golive.toast.obsPlay": "Le pedí a OBS que transmita: saliendo al aire…",
  "golive.toast.obsPlayFailed":
    "No pude iniciar la transmisión en OBS: iníciala a mano.",
  "golive.toast.obsPlayFailed.action": "Configurar OBS",
  "golive.toast.serverUp":
    "¡Servidor listo! Ahora solo inicia la transmisión en OBS",
  "golive.obs.openSetup": "Abrir la configuración",
  "golive.toast.serverUp.byHand":
    "¡Servidor listo! Ahora inicia la transmisión en {app}",
  "golive.toast.reencoding":
    "{target}: Corneta recodifica este destino hasta el final del stream.",
  "golive.toast.startFailed": "No pude salir al aire: {erro}",
  "golive.toast.stopped": "¡Corte! Estás fuera del aire 👋",
  "golive.toast.stopped.action": "Ver informe",
  "golive.toast.uploadTestFailed": "No pude medir la subida. ¿Sin internet?",
  "golive.viewers.label": "viendo",
  "obs.video.adjusted": "OBS está en {current}, con un ajuste de Corneta.",
  "obs.video.advancedBitrate":
    "En el modo de salida Avanzado, Corneta no toca el bitrate: revisa en OBS, en Ajustes → Salida, que no pase de {kbps} kbps.",
  "obs.video.applied":
    "Ajusté OBS a {proposal}. Puedes deshacerlo cuando quieras.",
  "obs.video.apply": "Ajustar OBS",
  "obs.video.format": "{w}×{h} a {fps} fps",
  "obs.video.formatKbps": "{w}×{h} a {fps} fps y {kbps} kbps",
  "obs.video.ok":
    "OBS envía {current}, que ya cabe en todos los destinos activos.",
  "obs.video.over":
    "OBS envía {current}. Para que todos los destinos activos lo reciban sin recodificar, lo ideal es {proposal}.",
  "obs.video.title": "Video de OBS",
  "obs.video.undo": "Deshacer",
  "platforms.about.blog.sub": "Mi blog y mis proyectos.",
  "platforms.about.footer.made":
    "Corneta es gratis y de código abierto. Hecha con {heart} y código.",
  "platforms.about.hero.body":
    "Hice Corneta para resolver un problema mío: un stream de OBS sale en vivo en Twitch, YouTube, Kick y compañía de una sola vez, gratis.",
  "platforms.about.hero.title": "Hola, soy Petro",
  "platforms.about.legal.privacy": "Política de privacidad",
  "platforms.about.legal.terms": "Términos de uso",
  "platforms.about.replayTour": "Rehacer la configuración inicial",
  "platforms.about.site.sub": "Sitio oficial, dudas y descarga.",
  "platforms.about.title": "Acerca de",
  "platforms.about.version": "Corneta v{version} · multi-stream",
  "platforms.add": "Agregar",
  "platforms.chatBridge.ask":
    "¿Quieres el chat de {platform} aquí en Corneta también?",
  "platforms.chatBridge.cta": "Configurar",
  "platforms.empty.body":
    "Tu corneta todavía no apunta a ningún lado. ¿Agregamos la primera plataforma?",
  "platforms.empty.cta": "Agregar plataforma",
  "platforms.empty.title": "¿Y las plataformas?",
  "platforms.instagram.connect.needs":
    "Cuenta profesional, vinculada a una página de Facebook.",
  "platforms.instagram.connect.title":
    "Conéctala una vez y olvídate de la clave",
  "platforms.instagram.connected": "Cuenta conectada",
  "platforms.instagram.connected.joins":
    "Sale junto con las demás al dar **¡VAMOS EN VIVO!**",
  "platforms.instagram.connected.limit": "En general, hasta 1 h por stream.",
  "platforms.instagram.open": "Abrir Instagram",
  "platforms.instagram.step.create":
    "En tu PC, haz clic en **Crear** y después en **Video en vivo**.",
  "platforms.instagram.step.goLive":
    "Con el stream al aire, vuelve allá y haz clic en **Transmitir en vivo**.",
  "platforms.instagram.step.goLive.detail": "Sin ese clic, nadie ve el stream.",
  "platforms.instagram.step.paste":
    "Copia la **URL** y la **clave** y pégalas aquí.",
  "platforms.instagram.step.paste.detail":
    "La clave puede cambiar en cada stream. Deja abierta la pestaña de Instagram.",
  "platforms.instagram.step.public": "Ponle un título y elige **Público**.",
  "platforms.instagram.step.public.detail": "En Práctica, nadie lo ve.",
  "platforms.key.cancelEdit": "Cancelar el cambio de clave",
  "platforms.key.change": "Cambiar",
  "platforms.key.fetch": "Traer de la cuenta",
  "platforms.key.fetchTitle":
    "Busca la clave de la cuenta @{login} en Twitch y la guarda en la bóveda",
  "platforms.key.fetchTitleKick":
    "Busca la clave de tu cuenta en Kick y la guarda en la bóveda",
  "platforms.key.fetchedToast": "Clave de @{login} guardada en la bóveda 🔒",
  "platforms.key.fetchedToastAccount":
    "Clave de tu cuenta guardada en la bóveda 🔒",
  "platforms.key.hide": "Ocultar la clave",
  "platforms.key.pasteSave": "Pegar y guardar",
  "platforms.key.pasteSaveTitle":
    "Pega desde el portapapeles y la guarda en la bóveda",
  "platforms.key.pastedUrlOnly":
    "Eso es la dirección del servidor, no la clave: pega la stream key que está al lado en el panel 🔑",
  "platforms.key.placeholder": "Pega la clave que te dio la plataforma",
  "platforms.key.remove": "Quitar",
  "platforms.key.removeConfirm": "¿Quitar de verdad?",
  "platforms.key.removeFailed": "No pude quitar la clave: {err}",
  "platforms.key.removed": "Quité la clave de la bóveda",
  "platforms.key.save": "Guardar",
  "platforms.key.saveFailed": "No pude guardar la clave: {err}",
  "platforms.key.saved": "Clave en la bóveda",
  "platforms.key.savedToast": "Clave guardada en la bóveda 🔒",
  "platforms.key.show": "Mostrar la clave",
  "platforms.key.strippedUrl":
    "Eso parecía la URL completa: guardé solo la clave 👍",
  "platforms.mesa.art.invite": "Invitación",
  "platforms.mesa.art.you": "Tú",
  "platforms.mesa.cam.off": "Sin video",
  "platforms.mesa.cam.on": "Cámara",
  "platforms.mesa.camOn": "Encendí tu cámara",
  "platforms.mesa.cameraLabel": "Cámara",
  "platforms.mesa.conn.connecting": "conectando…",
  "platforms.mesa.conn.dropped": "se cayó",
  "platforms.mesa.conn.left": "salió",
  "platforms.mesa.conn.live": "al aire",
  "platforms.mesa.demoNotice":
    "Modo demostración: la Mesa de verdad solo funciona en la app instalada. Aquí puedes probar la cámara y ver la interfaz.",
  "platforms.mesa.deviceDefault": "Predeterminado",
  "platforms.mesa.full.body":
    "En P2P directo cada cámara sale hacia todos: las conexiones se multiplican y tu subida llega al límite al pasar de ~5. Viene en camino un modo servidor (SFU) para Mesas grandes.",
  "platforms.mesa.full.title": "Una Mesa llena pesa en la subida",
  "platforms.mesa.full.uploadLabel": "tu subida",
  "platforms.mesa.full.uploadValue": "al límite",
  "platforms.mesa.grid.count": "En la Mesa ({n})",
  "platforms.mesa.grid.self": "{name} (tú)",
  "platforms.mesa.guest": "invitado",
  "platforms.mesa.guestDefaultName": "Invitado",
  "platforms.mesa.hideSelfAria": "Ocultar mi cámara en la cuadrícula",
  "platforms.mesa.hideSelfLabel": "ocultar mi cámara en la cuadrícula",
  "platforms.mesa.host.body":
    "Tú eres el host. Corneta genera una invitación: pásala a tu gente, entran, y las cámaras llegan directo a tu equipo.",
  "platforms.mesa.host.cta": "Abrir la Mesa",
  "platforms.mesa.host.title": "Crear una Mesa",
  "platforms.mesa.hostDefaultName": "Host",
  "platforms.mesa.invite.body":
    "Pasa este código para que entren. En la misma red se conecta al instante; por internet, solo si se puede llegar a tu PC desde fuera.",
  "platforms.mesa.invite.label": "Invitación",
  "platforms.mesa.invite.title": "Invitación de la Mesa",
  "platforms.mesa.join.body":
    "¿Recibiste una invitación? Pégala aquí para entrar en la Mesa de otro streamer.",
  "platforms.mesa.join.cta": "Entrar",
  "platforms.mesa.join.note":
    "Por ahora funciona en la misma red (o con el host accesible por internet). El relay viene en camino.",
  "platforms.mesa.join.title": "Entrar en una Mesa",
  "platforms.mesa.leave": "Salir de la Mesa",
  "platforms.mesa.mic.off": "Silenciado",
  "platforms.mesa.mic.on": "Mic",
  "platforms.mesa.micLabel": "Micrófono",
  "platforms.mesa.muted": "silenciado",
  "platforms.mesa.nameLabel": "Tu nombre en la Mesa",
  "platforms.mesa.namePlaceholder": "ej.: Pitrol",
  "platforms.mesa.obs.add": "Agregar en OBS",
  "platforms.mesa.obs.asleep":
    "**Cierra y abre OBS** para que aparezca la Mesa.",
  "platforms.mesa.obs.asleep.live":
    "**Después del directo, cierra y abre OBS** para que aparezca la Mesa.",
  "platforms.mesa.obs.body":
    "Entra como fuente Navegador en tu escena actual, cada persona en un lugar fijo. Solo tienes que acomodarlas.",
  "platforms.mesa.obs.remove": "Quitar de OBS",
  "platforms.mesa.obs.title": "Llevar la Mesa a OBS",
  "platforms.mesa.obs.waitTitle":
    "Conectando con la Mesa… se activa en cuanto conecte",
  "platforms.mesa.openCam": "Encender mi cámara",
  "platforms.mesa.privacy.camera": "Abrir privacidad (cámara)",
  "platforms.mesa.privacy.mic": "Abrir privacidad (micrófono)",
  "platforms.mesa.retry": "Intentar de nuevo",
  "platforms.mesa.status.connecting": "conectando…",
  "platforms.mesa.status.error": "algo salió mal",
  "platforms.mesa.status.idle": "fuera",
  "platforms.mesa.status.offline": "reconectando…",
  "platforms.mesa.status.online": "en la Mesa",
  "platforms.mesa.subtitle":
    "La cámara de cada persona directo por P2P, en alta: sin llamada de Discord ni mosaico borroso. Y si alguien se cae, queda un “YA VUELVO” en su lugar, sin romper tu escena.",
  "platforms.mesa.title": "Invita a tu gente a la Mesa",
  "platforms.mesa.waiting": "Esperando a que entren con la invitación…",
  "platforms.mesa.you": "Tú",
  "platforms.picker.already": "ya la tienes",
  "platforms.picker.alreadyCount": "ya tienes ×{n}",
  "platforms.picker.title": "¿Quién se suma a la corneta?",
  "platforms.profile.active": "Perfil activo",
  "platforms.profile.count": "{n} plataforma(s)",
  "platforms.profile.delete": "Eliminar",
  "platforms.profile.deleteConfirm": "¿Eliminar de verdad?",
  "platforms.profile.deleteTitle": "Eliminar el perfil “{name}”",
  "platforms.profile.defaultNew": "Perfil {n}",
  "platforms.profile.hint":
    "Un perfil es un conjunto guardado de plataformas. Crea uno para cada situación (por ejemplo, “Solo Twitch + YT” o “Evento con TikTok”) y cambia con un clic.",
  "platforms.profile.label": "Perfil de transmisión",
  "platforms.profile.nameAria": "Nombre del perfil",
  "platforms.profile.new": "Nuevo perfil",
  "platforms.profile.rename": "Renombrar",
  "platforms.profile.renameTitle": "Renombrar el perfil activo",
  "platforms.profile.switchTo": "Cambiar a “{name}”",
  "platforms.profile.untitled": "Sin nombre",
  "platforms.subtitle":
    "Elige las plataformas, pega la clave de cada una y yo llevo tu video de OBS a todas a la vez.",
  "platforms.target.badge.connect": "Entra en la cuenta",
  "platforms.target.badge.noName": "Sin nombre",
  "platforms.target.badge.noUrl": "Sin URL",
  "platforms.target.badge.pasteKey": "Pega la clave",
  "platforms.target.badge.ready": "Lista",
  "platforms.target.badge.urlInvalid": "URL no válida",
  "platforms.target.collapseAria": "Contraer plataforma",
  "platforms.target.enableAria": "Activar {name}",
  "platforms.target.expandAria": "Expandir plataforma",
  "platforms.target.getKey": "Obtener mi clave",
  "platforms.target.nameAria": "Nombre de la plataforma",
  "platforms.reframe.capture": "Capturar fotograma de OBS",
  "platforms.reframe.cancel": "Cancelar",
  "platforms.reframe.center": "Centrar",
  "platforms.reframe.close": "Cerrar",
  "platforms.reframe.crop.aria":
    "Recorte vertical: arrastra o usa las flechas (Shift = 10%)",
  "platforms.reframe.hint.live":
    "Captura un fotograma de OBS para encuadrar con exactitud.",
  "platforms.reframe.hint.offline":
    "💡 Con OBS abierto, su imagen aparece aquí. Sin ella, usa la cuadrícula para ubicarte.",
  "platforms.reframe.hint.scenes":
    "Cambias de escena en OBS y el recorte vertical cambia también.",
  "platforms.reframe.lede":
    "Arrastra el recuadro para elegir qué parte de tu video va al **{size}** (vertical).",
  "platforms.reframe.preview": "vista previa",
  "platforms.reframe.result": "Así va a salir",
  "platforms.reframe.save": "Guardar",
  "platforms.reframe.saved.toast": "Guardé tu encuadre",
  "platforms.reframe.saved.toastLive":
    "Guardé tu encuadre. Cambia en el próximo stream.",
  "platforms.reframe.scenes.aria": "Escenas de OBS",
  "platforms.reframe.scenes.closed":
    "Abre OBS para dar un recorte a cada escena.",
  "platforms.reframe.scenes.follows":
    "**{scene}** usa el recorte general. Arrastra para darle uno propio.",
  "platforms.reframe.scenes.full":
    "Ya son {max} escenas con recorte propio, el máximo que guarda Corneta.",
  "platforms.reframe.scenes.hasOwn": "**{scene}** tiene su propio recorte.",
  "platforms.reframe.scenes.own": "Recorte propio",
  "platforms.reframe.scenes.shared": "Recorte general",
  "platforms.reframe.scenes.unlinked":
    "Conecta OBS en la pantalla En vivo para dar un recorte a cada escena.",
  "platforms.reframe.scenes.useShared": "Usar el general",
  "platforms.reframe.title": "Encuadrar vertical",
  "platforms.reframe.titleWithTarget": "Encuadrar vertical · {target}",
  "platforms.reframe.zoom": "Zoom",
  "platforms.reframe.camera.aria":
    "Recorte de la cámara: arrastra o usa las flechas (Shift = 10%)",
  "platforms.reframe.layout.aria": "Formato del vertical",
  "platforms.reframe.layout.single": "1 recuadro",
  "platforms.reframe.layout.split": "Cámara + juego",
  "platforms.reframe.lede.split":
    "Arrastra el recuadro verde hasta tu cámara y el amarillo hasta el juego: en el **{size}**, la cámara va arriba y el juego abajo.",
  "platforms.reframe.main.aria":
    "Recorte del juego: arrastra o usa las flechas (Shift = 10%)",
  "platforms.reframe.region.camera": "Cámara",
  "platforms.reframe.region.main": "Juego",
  "platforms.reframe.split.ratio": "Altura de la cámara",
  "platforms.reframe.zoomOf": "Zoom · {region}",
  "platforms.target.feed.badge": "Vertical",
  "platforms.target.feed.copyKey": "Copiar clave vertical",
  "platforms.target.feed.copyServer": "Copiar servidor RTMP",
  "platforms.target.feed.key": "Clave vertical",
  "platforms.target.feed.label": "Origen de la imagen",
  "platforms.target.feed.primary": "Recortar del OBS principal",
  "platforms.target.feed.server": "Servidor RTMP local",
  "platforms.target.feed.vertical": "Lienzo vertical aparte",
  "platforms.target.feed.verticalHint":
    "Configura Aitum Vertical o un segundo lienzo de OBS para que envíe a este servidor con esta clave. Corneta copia el video vertical directo (0% GPU).",
  "platforms.target.reframe": "Encuadrar vertical",
  "platforms.target.reframe.scenes.one": "+{count} escena",
  "platforms.target.reframe.scenes.other": "+{count} escenas",
  "platforms.target.reframeTitle":
    "Recorta el 9:16 de tu video para esta salida vertical",
  "platforms.target.remove": "Quitar",
  "platforms.target.reorderAria": "Reordenar plataforma (flechas ↑/↓)",
  "platforms.target.reorderTitle": "Arrastra o usa ↑/↓",
  "platforms.target.test.cta": "Probar el servidor",
  "platforms.target.test.ok": "📡 {msg}",
  "platforms.target.test.running": "Probando…",
  "platforms.target.test.title":
    "Comprueba si el servidor de la plataforma responde; no revisa la clave",
  "platforms.target.url.help":
    "— la dirección a la que va tu video; pega la URL que te dio el panel de la plataforma",
  "platforms.target.url.helpPrefilled":
    "— la dirección a la que va tu video; esta ya viene lista, cámbiala solo si el panel de la plataforma muestra otra",
  "platforms.target.url.invalid": "URL no válida: usa rtmp:// o rtmps://",
  "platforms.target.url.label": "URL del servidor",
  "platforms.target.url.placeholder":
    "rtmp://servidor/app  (rtmp:// o rtmps://)",
  "platforms.target.badge.off": "desactivada",
  "platforms.title": "Plataformas",
  "platforms.toast.added": "{platform} se sumó a la corneta 📣",
  "platforms.toast.removed": "{name} salió de la corneta",
  "platforms.toast.undo": "Deshacer",
  "recorder.toast.diskFull":
    "Sin espacio para grabar: el stream sigue normal, solo que sin grabación.",
  "recorder.toast.noDir":
    "No encontré la carpeta de grabación. El stream sigue normal, solo que sin grabar.",
  "recorder.toast.resumed":
    "La grabación se cayó y volvió: va a faltar un pedacito.",
  "recorder.toast.gaveUp":
    "No pude grabar después de 5 intentos: el stream sigue al aire. Puedes intentarlo de nuevo.",
  "recorder.toast.retry": "Intentar de nuevo",
  "recorder.toast.retrying": "Vamos: intentando grabar de nuevo.",
  "recorder.toast.waitingSource":
    "Esperando a que llegue el video para empezar a grabar. Si OBS todavía no empezó a transmitir, es por eso.",
  "recorder.toast.failed": "No pude grabar: {error}",
  "recorder.toast.estimatedAnchor":
    "La sincronía de la repetición puede tener unos segundos de diferencia: puedes ajustarla en el informe.",
  "replay.back10": "10 s atrás",
  "replay.chat.empty": "Nadie había hablado todavía.",
  "replay.chat.gap": "El chat se cayó por aquí: pueden faltar mensajes.",
  "replay.chat.hideDeleted": "ocultar borrados",
  "replay.chat.showDeleted": "mostrar borrados",
  "replay.chat.scrollAria": "Mensajes del chat sincronizados con la repetición",
  "replay.chat.title": "Chat",
  "replay.clip.action": "Crear clip",
  "replay.clip.cancel": "cancelar clip",
  "replay.clip.crossSegment":
    "Este tramo cruza dos grabaciones. Elige una parte dentro de la misma.",
  "replay.clip.cta": "Cortar un tramo (marca el inicio y después el final)",
  "replay.clip.pending": "marca el final",
  "replay.clip.saved": "Clip guardado 📣",
  "replay.delete.confirm": "¿Borrar de verdad?",
  "replay.delete.cta": "Borrar la grabación de este stream",
  "replay.delete.done": "Borré la grabación: el informe sigue aquí.",
  "replay.folder": "Abrir la carpeta de la grabación",
  "replay.fwd10": "10 s adelante",
  "replay.fullscreen": "Pantalla completa",
  "replay.marker.added": "Momento marcado",
  "replay.marker.action": "Marcar momento",
  "replay.marker.cta": "Marcar este momento",
  "replay.marker.default": "Momento marcado en la repetición",
  "replay.loading": "Abriendo el video…",
  "replay.slow": "El video está tardando en abrir",
  "replay.slowHint":
    "El informe sigue disponible. Puedes intentar abrir el video otra vez o usar otro reproductor desde la carpeta de la grabación.",
  "replay.mediaError": "No pude reproducir este video aquí.",
  "replay.retry": "Intentar de nuevo",
  "replay.prepare.action": "Preparar grabación",
  "replay.prepare.suggest": "Esta grabación puede abrirse más rápido",
  "replay.prepare.hint":
    "Prepara el video una vez para facilitar la reproducción. Usa el disco y necesita espacio temporal; si falla, se conserva el original.",
  "replay.prepare.running": "Preparando la grabación para reproducirla…",
  "replay.prepare.runningHint":
    "Con videos grandes puede tardar unos minutos. Puedes seguir leyendo el informe; el video se vuelve a abrir al terminar.",
  "replay.prepare.failed": "La preparación de la grabación no terminó",
  "replay.prepare.space":
    "Falta espacio en el disco para preparar una copia temporal. Libera espacio antes de intentarlo de nuevo.",
  "replay.prepare.spaceDetails":
    "Necesario: {required} GiB · Disponible: {available} GiB",
  "replay.prepare.statusUnavailable":
    "No pude comprobar la preparación del video",
  "replay.prepare.statusHint":
    "La reproducción todavía puede funcionar. Inténtalo de nuevo para comprobar el estado de la grabación.",
  "replay.prepare.invalidFile":
    "No pude reconocer la estructura de este video. Abre la carpeta y revisa el archivo en otro reproductor.",
  "replay.prepare.unreadable":
    "No pude acceder al video. Revisa que el disco esté conectado y que el archivo se pueda abrir.",
  "replay.prepare.spaceUnavailable":
    "No pude comprobar el espacio libre. Revisa que el disco esté accesible antes de intentarlo de nuevo.",
  "replay.prepare.busy":
    "La grabación todavía está en uso o se está preparando otra. Espera e inténtalo de nuevo.",
  "replay.prepare.sourceChanged":
    "El archivo cambió durante la preparación. Revisa si todavía se está grabando o modificando e inténtalo de nuevo más tarde.",
  "replay.prepare.interrupted":
    "La preparación se interrumpió. El video original se conservó; puedes intentar prepararlo de nuevo.",
  "replay.diagnostics": "Detalles de la carga",
  "replay.diagnostics.metadata": "Metadatos: {ms} ms",
  "replay.diagnostics.frame": "Primera imagen mostrada: {ms} ms",
  "replay.diagnostics.noFrame":
    "Todavía sin confirmación de la primera imagen después de {ms} ms.",
  "replay.diagnostics.transport":
    "Lectura del archivo: {read} MiB de {total} GiB · {ranges} de {requests} solicitudes por tramo",
  "replay.diagnostics.buffer":
    "Mayor búfer por solicitud: {size} KiB. No representa la memoria total del reproductor.",
  "replay.diagnostics.local":
    "Datos locales de esta apertura, sin envío automático.",
  "replay.diagnostics.processMemory":
    "Memoria del proceso nativo en esta muestra: {size} MiB. Incluye otras funciones de Corneta, no los procesos del reproductor.",
  "replay.missing": "El archivo de esta grabación ya no está en el disco.",
  "replay.mute": "Silenciar",
  "replay.offset.label": "Ajuste de sincronía",
  "replay.offset.open": "¿video fuera de sincronía?",
  "replay.offset.reset": "poner en cero",
  "replay.rate.aria": "Velocidad",
  "replay.scrub.aria": "Línea de tiempo de la repetición",
  "replay.pause": "Pausar la repetición",
  "replay.play": "Reproducir la repetición",
  "replay.seek.cta": "Ver este momento en el video",
  "replay.seek.notRecorded": "No grabé ese instante.",
  "replay.shortcuts":
    "Espacio reproduce/pausa · ← → saltan 10 s (con Shift, 1 min) · , y . van fotograma a fotograma",
  "replay.stage.aria":
    "Reproductor de la repetición; pulsa Espacio para reproducir o pausar",
  "replay.title": "Repetición del stream",
  "replay.unmute": "Activar el sonido",
  "replay.volume": "Volumen",
  "replay.warn.codec":
    "Esta grabación está en un formato que el reproductor no abre. Ábrela desde la carpeta.",
  "replay.warn.enhancedCodec":
    "Esta grabación está en {codec} (Enhanced RTMP), que el reproductor de aquí todavía no abre. El archivo está intacto: ábrelo desde la carpeta con VLC o MPV.",
  "replay.warn.estimated":
    "Estimé la sincronía: si el video no coincide con el gráfico, usa el ajuste.",
  "replay.warn.segments":
    "Este stream tiene {n} partes de grabación (la grabación se cayó y volvió).",
  "replay.warn.truncated":
    "La grabación se interrumpió antes del final del stream.",
  "settings.language.title": "Idioma",
  "settings.language.desc":
    "En automático, Corneta sigue el idioma del sistema. El cambio vale al instante, sin reiniciar.",
  "settings.language.auto": "Automático",
  "settings.appearance.lightTheme.title": "Tema claro",
  "settings.appearance.lightTheme.toggle": "Tema claro",
  "settings.appearance.title": "Apariencia",
  "settings.brb.slate.custom": "Elegir un archivo mío",
  "settings.brb.slate.default": "Usar la predeterminada de Corneta",
  "settings.brb.slate.label": "Pantalla del “YA VUELVO”",
  "settings.brb.slate.note":
    "{current}. Sale al aire cuando se cae la señal. Los videos se repiten en bucle y pueden tener sonido.",
  "settings.brb.slate.preview.alt": "Vista previa de la pantalla de YA VUELVO",
  "settings.brb.slate.toast.default":
    "Volví a poner la pantalla predeterminada de Corneta",
  "settings.brb.slate.toast.defaultError":
    "No pude volver a la pantalla predeterminada: {error}",
  "settings.brb.slate.toast.fileError": "No pude usar ese archivo: {error}",
  "settings.brb.slate.toast.updated": "Actualicé la pantalla de YA VUELVO",
  "settings.brb.slate.using.default":
    "Usando: pantalla predeterminada de Corneta",
  "settings.brb.slate.using.image": "Usando: {file} (imagen)",
  "settings.brb.slate.using.image.fallback": "imagen enviada",
  "settings.brb.slate.using.video": "Usando: {file} (video, con sonido)",
  "settings.brb.slate.using.video.fallback": "video enviado",
  "settings.data.backup.desc":
    "Guarda tus ajustes en un archivo. Las claves se quedan en la bóveda, no van incluidas. Importar reemplaza la configuración actual.",
  "settings.data.backup.export": "Exportar",
  "settings.data.backup.import": "Importar",
  "settings.data.backup.import.confirm": "¿Reemplazar la configuración actual?",
  "settings.data.backup.title": "Copia de seguridad de la configuración",
  "settings.data.logs.desc":
    "Exporta un resumen técnico estructurado para soporte (sin registros, nombres, rutas ni credenciales) o abre los registros por separado aquí en tu PC.",
  "settings.data.logs.export": "Exportar diagnóstico",
  "settings.data.logs.export.error": "No pude exportar el diagnóstico.",
  "settings.data.logs.open": "Abrir registros",
  "settings.data.logs.title": "Registros",
  "settings.data.title": "Datos y diagnóstico",
  "settings.telemetry.buildDisabled":
    "La recopilación está desactivada en esta compilación; tu elección queda guardada para una versión configurada.",
  "settings.telemetry.crashes.desc":
    "Activado cuando no hay una elección anterior. Informa fallos con tus datos borrados y sin adjuntar registros.",
  "settings.telemetry.deletion.cta": "Cómo pedir la eliminación",
  "settings.telemetry.deletion.desc":
    "Con las dos opciones desactivadas, copia el ID de arriba y sigue el canal indicado en la política para eliminar lo que ya se envió.",
  "settings.telemetry.explainer":
    "Los datos de uso solo salen si los activas. Los informes de fallos vienen activados cuando no hay una elección anterior; puedes desactivarlos. Tus elecciones anteriores se mantienen. PostHog recibe solo datos técnicos seudonimizados del catálogo, con una retención prevista de hasta 90 días. Desactivar impide nuevos envíos, pero no borra lo que ya se recibió.",
  "settings.telemetry.id": "ID de telemetría",
  "settings.telemetry.id.pending":
    "Ningún ID de telemetría disponible en esta sesión.",
  "settings.telemetry.loading": "Leyendo tus elecciones de telemetría…",
  "settings.telemetry.privacy": "Política de privacidad y datos recopilados",
  "settings.telemetry.regenerate.confirm": "¿Cambiar el ID ahora?",
  "settings.telemetry.regenerate.cta": "Usar otro ID",
  "settings.telemetry.regenerate.error": "No pude cambiar el ID.",
  "settings.telemetry.regenerate.ok":
    "ID anterior desvinculado. Se crea uno nuevo si reactivas la telemetría.",
  "settings.telemetry.saveError":
    "No pude guardar tu elección. Revisa las opciones e inténtalo de nuevo.",
  "settings.telemetry.saved": "Guardé tu elección.",
  "settings.telemetry.unavailable":
    "La telemetría no funciona en esta versión de Corneta: no envié nada.",
  "settings.telemetry.usage.desc":
    "Solo si los activas: etapas y resultados futuros por categorías, sin texto ni contenido del stream.",
  "sidebar.about": "Acerca de",
  "sidebar.live.title": "Ver el panel en vivo",
  "sidebar.nav.chat.hint": "todos los chats en un lugar",
  "sidebar.nav.chat.label": "Chat",
  "sidebar.nav.encoding.hint": "calidad y peso en tu PC",
  "sidebar.nav.encoding.label": "Calidad",
  "sidebar.nav.golive.hint": "pon todo al aire",
  "sidebar.nav.golive.label": "En vivo",
  "sidebar.nav.mesa.hint": "co-stream con tu gente",
  "sidebar.nav.mesa.label": "Mesa",
  "sidebar.nav.platforms.hint": "dónde aparece tu stream",
  "sidebar.nav.platforms.label": "Plataformas",
  "sidebar.nav.reports.hint": "cómo estuvo el stream",
  "sidebar.nav.reports.label": "Informes",
  "sidebar.new": "nuevo",
  "sidebar.settings": "Ajustes",
  "sidebar.start.title": "Ir a En vivo y empezar",
  "sidebar.state.error": "Error",
  "sidebar.state.live": "Al aire",
  "sidebar.state.connectingTargets": "Conectando con las plataformas",
  "sidebar.state.starting": "Esperando a OBS",
  "sidebar.state.stopped": "Fuera del aire",
  "sidebar.viewers": "viendo",
  "settings.header.subtitle":
    "Cómo habla Corneta con OBS y cómo se comporta al aire.",
  "settings.header.title": "Ajustes",
  "settings.hotkey.capture.idle": "definir atajo",
  "settings.hotkey.capture.unsupported":
    "esa tecla no sirve como atajo: prueba otra",
  "settings.hotkey.capture.needsModifier": "necesita Ctrl, Alt o Shift",
  "settings.hotkey.capture.prompt":
    "pulsa Ctrl, Alt o Shift + tecla… (Esc cancela)",
  "settings.hotkey.clear": "Quitar",
  "settings.hotkey.brb": "YA VUELVO / Volví",
  "settings.hotkey.chatCorner": "Cambiar el chat de esquina",
  "settings.hotkey.desc":
    "Funcionan desde cualquier lugar, incluso con un juego en pantalla completa o con la ventana de Corneta cerrada. Marcar momento y YA VUELVO solo actúan con el stream al aire.",
  "settings.hotkey.counterDown": "Restar 1 al contador",
  "settings.hotkey.counterUp": "Sumar 1 al contador",
  "settings.hotkey.gameChat": "Chat por encima del juego",
  "settings.hotkey.live": "Empezar o parar el stream",
  "settings.hotkey.markMoment": "Marcar momento",
  "settings.hotkey.title": "Atajos globales",
  "settings.hotkey.toast.inUse":
    "Ese atajo ya está en uso: elige otra combinación.",
  "settings.hotkey.toast.invalid":
    "Esa combinación no es válida: elige otra tecla con Ctrl, Alt o Shift.",
  "settings.hotkey.toast.registerFailed":
    "No pude activar ese atajo: prueba otra combinación.",
  "settings.hotkey.toast.unregisterFailed":
    "No pude quitar el atajo anterior: inténtalo de nuevo antes de cambiarlo.",
  "settings.hotkey.toast.cleanupFailed":
    "No pude completar el cambio de forma segura: reinicia Corneta antes de definir otro atajo.",
  "settings.loading.body": "Ya traigo tus ajustes.",
  "settings.loading.title": "Cargando…",
  "settings.loudness.target.label": "Volumen objetivo",
  "settings.loudness.target.minus14": "-14 · estándar (Twitch/YT)",
  "settings.loudness.target.minus16": "-16 · más suave",
  "settings.loudness.target.minus18": "-18 · podcast/voz",
  "settings.obs.advanced.desc":
    "Toca esto solo si otro programa ya usa el puerto predeterminado (1935). Si lo cambias aquí, cámbialo en OBS también.",
  "settings.obs.test.saveFailed":
    "No pude guardar los ajustes. La conexión no se probó con esos valores. Edita el campo e inténtalo de nuevo.",
  "settings.obs.test.settingsChanged":
    "Los ajustes cambiaron durante la configuración de OBS. Revisa los campos e inténtalo de nuevo.",
  "settings.obs.advanced.field.app": "Aplicación (app)",
  "settings.obs.advanced.field.host": "Host",
  "settings.obs.advanced.field.localKey": "Clave local",
  "settings.obs.advanced.field.port": "Puerto",
  "settings.obs.advanced.port.invalid": "El puerto va de 1 a 65535.",
  "settings.obs.advanced.trigger": "Avanzado: cambiar la dirección local",
  "settings.obs.autoconfig.desc":
    "Para que el botón {button} (en la pantalla En vivo) funcione, activa en OBS: {path}. Si hay contraseña, pégala aquí.",
  "settings.obs.autoconfig.desc.button": "“Configúralo por mí”",
  "settings.obs.autoconfig.desc.path":
    "Herramientas → Ajustes del servidor WebSocket",
  "settings.obs.autoconfig.title": "OBS: configuración automática",
  "settings.obs.autostart.desc":
    "Al dar ¡VAMOS EN VIVO!, Corneta también le pide a OBS que empiece a transmitir.",
  "settings.obs.autostart.title": "Iniciar OBS a la vez",
  "settings.obs.autostart.toggle": "Iniciar OBS a la vez",
  "settings.obs.ingest.desc":
    "Dirección local donde OBS te entrega el video. La {key} de abajo es solo entre OBS y Corneta: no es la clave de la plataforma, que está en la bóveda.",
  "settings.obs.ingest.desc.key": "clave",
  "settings.obs.ingest.liveLock":
    "Estás al aire: bloqueé esta dirección para no tumbar OBS en pleno stream.",
  "settings.obs.ingest.title": "Dirección para OBS",
  "settings.obs.password.desc":
    "La contraseña aparece en esa misma ventana de OBS, en el botón “Mostrar información de conexión”. Si “Habilitar autenticación” está desmarcado ahí, déjalo vacío.",
  "settings.obs.password.placeholder": "(opcional)",
  "settings.obs.password.title": "Contraseña del WebSocket",
  "settings.obs.paste.field.key": "Clave",
  "settings.obs.paste.field.server": "Servidor",
  "settings.obs.paste.label": "Pega en OBS",
  "settings.obs.test.authFail":
    "Contraseña rechazada: revisa la contraseña del WebSocket en OBS (botón “Mostrar información de conexión”).",
  "settings.obs.test.button": "Probar conexión",
  "settings.obs.test.notFound":
    "No encontré OBS: ¿está abierto? ¿El WebSocket está activado en Herramientas → Ajustes del servidor WebSocket?",
  "settings.obs.test.ok": "Conectado",
  "settings.obs.test.okDetail": "Conectado · {width}×{height} · {fps}fps",
  "settings.obs.test.wrongTarget":
    "Conectado, pero OBS no apunta a Corneta: usa “Configúralo por mí” en la pantalla En vivo.",
  "settings.safety.bitrate.desc":
    "¿Se trabó tu internet? Corneta baja la calidad del video por un rato en vez de dejar que el stream se congele o se caiga, y la vuelve a subir cuando la conexión se estabiliza.",
  "settings.safety.bitrate.title":
    "Sostener el stream cuando internet se pone lenta (auto-bitrate)",
  "settings.safety.blackScreen.desc":
    "Si la imagen que sale de OBS queda toda negra por más de 10 s (una captura de juego que se apagó, una escena vacía), Corneta te avisa aquí y con una notificación del sistema. Un juego muy oscuro puede dar una falsa alarma, por eso viene desactivada.",
  "settings.safety.blackScreen.title": "Alerta de pantalla negra",
  "settings.safety.brb.desc":
    "Si OBS se cae en pleno stream, la pantalla “YA VUELVO” sale al aire sin tumbar las plataformas: para los espectadores el stream ni parpadea, y todo vuelve solo cuando regresa la señal.",
  "settings.safety.brb.title": "Protección contra caídas (YA VUELVO)",
  "settings.safety.desc":
    "Lo que sostiene tu stream cuando OBS se cae o internet se pone lenta.",
  "settings.safety.frozen.desc":
    "Si la imagen que sale de OBS queda quieta por más de 20 s (una captura de juego que se trabó con Alt+Tab, una cámara que se congeló), Corneta te avisa aquí y con una notificación del sistema. Una pantalla de “empezamos pronto” también queda quieta, por eso viene desactivada.",
  "settings.safety.frozen.title": "Alerta de imagen congelada",
  "settings.safety.loudness.desc":
    "Corneta ajusta el volumen de tu sonido antes de enviarlo: ni “se oye bajito” ni saturado al cambiar de escena. Si ya lo normalizas en OBS, déjalo desactivado para que no choquen.",
  "settings.safety.loudness.title": "Normalizador de audio",
  "settings.safety.silent.desc":
    "Si no sale ningún sonido de OBS por más de 30 s (auriculares silenciados desde el cable, micrófono equivocado en el sistema), Corneta te avisa aquí y con una notificación del sistema. Quien pasa un rato en silencio con filtro de ruido puede tener una falsa alarma, por eso viene desactivada.",
  "settings.safety.silent.title": "Alerta de stream sin sonido",
  "settings.safety.state.armed": "Activo",
  "settings.safety.state.off": "desactivado",
  "settings.safety.title": "Seguridad en vivo",
  "settings.system.autostart.desc":
    "Inicia Corneta automáticamente cuando enciendes el equipo.",
  "settings.system.autostart.title": "Abrir al iniciar sesión",
  "settings.system.autostart.toggle": "Abrir al iniciar sesión",
  "settings.system.title": "Sistema",
  "settings.system.tray.desc":
    "Cerrar la ventana esconde Corneta junto al reloj (la transmisión continúa). Para salir del todo, usa el menú del icono.",
  "settings.system.tray.missing":
    "Tu sistema no muestra iconos en la bandeja, así que al cerrar la ventana sales de Corneta. En GNOME, la extensión AppIndicator trae los iconos de vuelta.",
  "settings.system.tray.title": "Minimizar a la bandeja al cerrar",
  "settings.system.tray.toggle": "Minimizar a la bandeja",
  "settings.system.x11.desc":
    "Abre Corneta con X11, la única forma de que el chat quede por encima del juego en tu sistema. Si la imagen se ve borrosa, desactívalo. Se aplica la próxima vez que se abra.",
  "settings.system.x11.title": "Chat por encima del juego",
  "settings.record.chat.hint":
    "Guarda quién dijo qué, para que revises el chat junto con el video. Se queda solo en tu equipo: Corneta no recibe copia.",
  "settings.record.chat.label": "Grabar el chat",
  "settings.record.desc":
    "Guarda el stream en tu equipo y vuelve a verlo después en el informe, con los gráficos corriendo al lado.",
  "settings.record.dir.default": "carpeta predeterminada de Corneta",
  "settings.record.dir.error.kept":
    "{path} no sirve: sigo grabando en la carpeta de antes.",
  "settings.record.dir.error.missing": "No encontré esa carpeta: elige otra.",
  "settings.record.dir.error.notDir":
    "Eso no es una carpeta: elige una carpeta.",
  "settings.record.dir.error.readonly":
    "No puedo escribir en esa carpeta: elige otra o da el permiso en los ajustes del sistema.",
  "settings.record.dir.free":
    "{size} GB libres: alcanza para unas {hours} h de stream",
  "settings.record.dir.label": "Guardar en",
  "settings.record.dir.open": "Abrir carpeta",
  "settings.record.dir.pick": "Elegir carpeta",
  "settings.record.dir.reset": "usar la predeterminada",
  "settings.record.group.space": "Espacio en disco",
  "settings.record.keep.hint":
    "Al pasar de ahí, las grabaciones más antiguas se borran en el siguiente stream, con aviso previo. Las guardadas y los informes se quedan.",
  "settings.record.keep.hours": "≈{hours} h de stream",
  "settings.record.keep.label": "Guardar hasta",
  "settings.record.keep.over":
    "El límite supera el espacio libre: el disco se llena antes de que Corneta borre.",
  "settings.record.privacy":
    "Todo se queda en tu equipo: ninguna grabación se sube a ningún lado. Si grabas el chat, los mensajes quedan bajo tu responsabilidad.",
  "settings.record.test.busy": "Probando…",
  "settings.record.test.cta": "Probar la grabación",
  "settings.record.test.fail": "No pude terminar la prueba: {error}",
  "settings.record.test.hint":
    "Graba 5 segundos y los reproduce. Conviene hacerlo antes del primer stream.",
  "settings.record.test.modal": "Prueba de grabación",
  "settings.record.test.modal.body":
    "Si ves y oyes esto, la grabación funciona en este equipo: la carpeta acepta escritura y el reproductor abre el archivo.",
  "settings.record.test.ok": "Grabación funcionando 📣",
  "settings.record.title": "Grabar el stream",
  "settings.record.video.hint":
    "Guarda lo que salió al aire, sin pesar (no recodifica). Ocupa unos {gb} GB por hora con tu bitrate actual.",
  "settings.record.video.label": "Grabar el video",
  "settings.record.warn.longPath":
    "Esa ruta es muy larga: prueba con un nombre de carpeta más corto.",
  "settings.record.warn.network":
    "Carpeta de red o unidad extraíble: si desaparece en pleno stream, la grabación se detiene (la transmisión no).",
  "settings.tab.general": "General",
  "settings.tab.obs": "OBS",
  "settings.tab.safety": "Seguridad en vivo",
  "settings.toast.export.error": "No pude exportar la configuración: {error}",
  "settings.toast.export.ok": "Exporté tu configuración",
  "settings.toast.import.error": "No pude importar ese archivo: {error}",
  "settings.toast.import.ok":
    "Configuración importada: guardé la anterior en una copia de seguridad.",
  "chat.markMoment": "Marcar",
  "chat.markMoment.title": "Marcar momento en el stream",
  "encoding.ruler.badge.cpu": "CPU",
  "encoding.ruler.badge.gpu": "1 sesión GPU",
  "encoding.ruler.badge.zeroGpu": "0% GPU",
  "encoding.ruler.fit.bad": "{used} / {total} Mbps · Por encima de tu subida",
  "encoding.ruler.fit.ok": "{used} / {total} Mbps · Margen seguro",
  "encoding.ruler.fit.warn": "{used} / {total} Mbps · Cerca del límite",
  "encoding.ruler.measured": "medido: {mbps} Mbps",
  "encoding.ruler.route.copy": "Copia directa de OBS · {mbps} Mbps",
  "encoding.ruler.route.transcode": "{size} · {mbps} Mbps",
  "encoding.ruler.safeLine": "Margen seguro ({mbps} Mbps)",
  "encoding.ruler.title": "Presupuesto de subida",
  "encoding.ruler.unmeasuredTotal": "Total estimado: {used} Mbps",
  "golive.destinations.fix": "Resolver",
  "golive.destinations.format.landscape": "16:9",
  "golive.destinations.format.split": "9:16 Split",
  "golive.destinations.format.vertical": "9:16",
  "golive.destinations.profile": "Perfil: {name}",
  "golive.destinations.toggleAria": "Incluir {name} en este stream",
  "golive.readiness.details": "Detalles",
  "golive.readiness.recOn": "Grabación MP4",
  "golive.route.copy": "Copia",
  "golive.route.gpu": "GPU",
  "golive.route.vertical": "9:16",
  "golive.stability.aria": "Estabilidad del bitrate",
  "golive.verticalIngest.waiting":
    "Los destinos horizontales siguen al aire, pero la señal vertical (clave {key}) todavía no llegó de OBS. Inicia la salida vertical ahí para poner los destinos verticales al aire.",
  "golive.vitals.rec": "REC",
  "golive.vitals.upload": "Subida",
  "platforms.reframe.safeZones.bottom": "Chat y descripción en el teléfono",
  "platforms.reframe.safeZones.hint":
    "Muestra dónde quedan los botones y las descripciones de TikTok, Shorts y Reels",
  "platforms.reframe.safeZones.label": "Zonas seguras",
  "platforms.reframe.safeZones.live": "EN VIVO",
  "platforms.target.frame.landscape": "Salida horizontal 16:9",
  "platforms.target.frame.portrait": "Salida vertical 9:16",
  "platforms.target.frame.split":
    "Recorte vertical 9:16 dividido (cámara + pantalla)",
  "settings.record.space.freeLegend": "Libre: {gb} GB",
  "settings.record.space.limit": "Límite: {gb} GB",
  "settings.safety.overview.bitrate": "Auto-bitrate",
  "settings.safety.overview.blackScreen": "Pantalla negra",
  "settings.safety.overview.brb": "YA VUELVO (BRB)",
  "settings.safety.overview.count": "{armed} de {total} activas",
  "settings.safety.overview.frozen": "Img. congelada",
  "settings.safety.overview.loudness": "Normalizador",
  "settings.safety.overview.silent": "Stream sin sonido",
  "settings.safety.overview.title": "Escudo del stream",
  "sidebar.pending.count.one": "1 pend.",
  "sidebar.pending.count.other": "{count} pend.",
  "sidebar.quick.back": "Volver",
  "sidebar.quick.brb": "YA VUELVO",
  "sidebar.quick.mark": "Momento",
  "sidebar.quick.rec": "REC",
  "shell.win.closeTray": "Cerrar: Corneta queda junto al reloj",
  "chat.mod.confirm": "¿Confirmar para {author}?",
  "chat.mod.paused": "En pausa para moderar",
  "chat.viewers.hidden": "Contador oculto",
  "chat.viewers.undo": "Deshacer",
  "chat.feed.search": "Buscar en el chat",
  "chat.feed.questions": "Solo preguntas",
  "questions.tab": "Preguntas",
  "questions.markAnswered": "Marcar como respondida",
  "chat.feed.mentions": "Menciones",
  "chat.feed.new": "{n} sin leer",
  "chat.feed.clearSearch": "Limpiar búsqueda y filtros",
  "chat.mod.controls": "Acciones para {author}",
  "components.password.show": "Mostrar contraseña",
  "components.password.hide": "Ocultar contraseña",
  "components.dialog.close": "Cerrar ventana",
  "platforms.reframe.discard": "¿Descartar los cambios?",
  "golive.streamInfo.pending": "Cambios pendientes de envío",
  "components.shortcuts.title": "Atajos de teclado",
  "components.shortcuts.nav": "Ir a una pantalla del menú",
  "components.shortcuts.open": "Mostrar atajos",
  "components.shortcuts.close": "Cerrar o cancelar",
  "components.shortcuts.clear": "Quitar el atajo de {action}",
  "settings.search": "Buscar en los ajustes",
  "settings.noResults": "Ningún ajuste encontrado",
  "chat.alertsrc.cancel": "Cancelar la edición del token",
  "settings.deck.pair.copyFailed":
    "No pude copiar el enlace. Lee el QR con el teléfono.",
  "chat.popout.retry": "Intentar de nuevo",
  "chat.popout.pin": "Siempre encima",
  "chat.popout.pin.menu":
    "Siempre encima: abre el menú de la ventana del sistema",
  "chat.popout.compact": "Modo compacto",
  "replay.fullscreen.error": "No pude cambiar el modo de pantalla completa.",
  "replay.fullscreen.exit": "Salir de pantalla completa",
  "components.rehearsal.verdict.local.title": "Señal recibida por Corneta",
  "components.rehearsal.verdict.local.lead":
    "El ensayo comprobó la señal de entrada. Falta confirmar la entrega a los destinos.",
  "settings.data.backup.import.cancel": "Cancelar",
  "settings.data.backup.import.choose": "Elegir archivo de copia de seguridad",
  "settings.hotkey.desktop.desc":
    "En Wayland, el entorno gráfico maneja los atajos. Actívalos para elegir las teclas de Corneta.",
  "settings.hotkey.desktop.enable": "Activar atajos del sistema",
  "settings.hotkey.desktop.configure": "Cambiar atajos del sistema",
  "settings.hotkey.desktop.disable": "Desactivar atajos del sistema",
  "settings.hotkey.desktop.systemSettings":
    "Para cambiar las teclas, abre los ajustes de atajos de tu entorno gráfico.",
  "settings.hotkey.desktop.manual": "Configurar atajos a mano",
  "settings.hotkey.desktop.manualHelp":
    "Agrega estos comandos a los atajos de teclado personalizados de tu entorno gráfico y mantén Corneta abierta. Si usas un AppImage, cambia corneta por la ruta del archivo.",
  "settings.hotkey.toast.unavailable":
    "Los atajos globales no están disponibles en esta sesión de escritorio.",
};
