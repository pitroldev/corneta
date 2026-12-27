import type { reports as pt } from "./reports-pt";
export const reports: Record<keyof typeof pt, string> = {
  "cut.changed": "Modificado",
  "cut.default": "Predeterminado",
  "cut.pending": "{n} con ajustes pendientes",
  "cut.review": "Revisar",
  "cut.discard": "Descartar ajustes",
  "cut.applyAll": "Aplicar ajustes",
  "cut.files.one": "1 archivo",
  "cut.files.other": "{count} archivos",
  "cut.reviewHint": "Revisa la vista previa antes de exportar.",
  "cut.clip": "Clip para ajustar",
  "cut.title": "Recorte inteligente",
  "cut.applied": "Aplicado",
  "cut.reset": "Restaurar",
  "cut.find": "Encontrar cámara",
  "cut.scanning": "Analizando {n}/5 · Cancelar",
  "cut.error":
    "No pude analizar el video. Revisa que el tramo se abra en la repetición e inténtalo de nuevo. El recorte predeterminado sigue disponible.",
  "cut.hint":
    "Analiza cinco fotogramas de este clip en tu equipo. Tú eliges qué entra en el video vertical.",
  "cut.frame": "Fotograma original y áreas de recorte",
  "cut.preview": "Vista previa del recorte vertical",
  "cut.center": "Centrar",
  "cut.split": "Cámara + contenido",
  "cut.found":
    "Rostro encontrado en una posición estable. Revisa la cámara en amarillo y el contenido en blanco.",
  "cut.noFace":
    "No encontré un rostro estable. Puedes ajustar las dos áreas a mano.",
  "cut.camera": "Cámara",
  "cut.main": "Contenido",
  "cut.apply": "Aplicar al clip",
  "cut.x": "Horizontal",
  "cut.y": "Vertical",
  "cut.zoom": "Área visible",
  "cut.height": "Altura de la cámara",
  "cut.unsaved": "Aplica la vista previa para usarla en la exportación.",
  "reports.clips.invalidFolder":
    "No se puede guardar en esta carpeta. Elige otra.",
  "replay.delete.retry": "Intentar borrarla de nuevo",
  "replay.chat.failed": "No se pudo cargar el chat de este tramo.",
  "replay.chat.retry": "Intentar de nuevo",
  "reports.history.selection": "CSV · {count} sesiones",
  "reports.history.range":
    "Las tendencias y el CSV usan {count} sesiones, del {first} al {last}.",
  "reports.history.stop": "Cancelar CSV",
  "reports.history.stopped": "Exportación del CSV cancelada.",
  "reports.clips.invalid":
    "{name} pasa del límite de {max} partes. Acorta la ventana o ajusta la selección.",
  "reports.clips.retry": "Repetir los clips que fallaron ({count})",
  "reports.clips.split": "Exportar en {count} lotes",
  "reports.clips.needMore": "Libera {mb} MB más en esta carpeta.",
  "analysis.advice.app.cpu":
    "Cierra {app} antes del próximo stream, o haz que trabaje menos (menos pestañas, nada descargando). Si es un juego, limita los FPS o baja la física.",
  "analysis.advice.app.gpu":
    "Deja libre una parte de la tarjeta gráfica para OBS: si {app} es un juego, limita los FPS o baja sombras y efectos; si no lo es, ciérralo antes del stream.",
  "analysis.advice.app.memory":
    "Antes del stream, cierra las pestañas y los programas que no uses. Si {app} sigue creciendo, ciérralo y ábrelo de nuevo antes de salir al aire.",
  "analysis.advice.encoding":
    "En OBS, baja la resolución o los FPS en Ajustes → Vídeo. Si existe la opción, elige el codificador de la tarjeta gráfica en Ajustes → Salida.",
  "analysis.advice.local":
    "Reinicia OBS y Corneta antes del próximo stream. Si vuelve a pasar, revisa que solo un OBS esté enviando a Corneta.",
  "analysis.advice.network":
    "Prueba la subida antes del próximo stream. Si varía, baja el bitrate en la pantalla Calidad o quita una plataforma de la transmisión.",
  "analysis.advice.platform":
    "Revisa la clave de ese canal y la página de estado de la plataforma. Si vuelve a pasar solo en ella, reconecta la cuenta.",
  "analysis.advice.render":
    "Aligera esa escena en OBS: apaga las fuentes que no aparecen, reduce filtros y evita varios videos animados al mismo tiempo.",
  "analysis.advice.signal":
    "Revisa si OBS quedó abierto, transmitiendo y apuntando a Corneta: en ese tramo tu audiencia se quedó sin imagen.",
  "analysis.advice.unknown": "Mira las señales de este tramo.",
  "analysis.cause.app.cpu": "{app} ocupó casi todo el procesador",
  "analysis.cause.app.gpu": "{app} ocupó casi toda la tarjeta gráfica",
  "analysis.cause.app.memory":
    "{app} ocupó mucha memoria mientras estaba al límite",
  "analysis.cause.encoding": "OBS no pudo preparar todos los fotogramas",
  "analysis.cause.local": "El video perdió ritmo entre OBS y Corneta",
  "analysis.cause.network": "La subida a las plataformas tuvo altibajos",
  "analysis.cause.platform": "La conexión con {target} se volvió inestable",
  "analysis.cause.render": "OBS tardó en componer la imagen",
  "analysis.cause.signal": "El video dejó de llegar desde OBS",
  "analysis.cause.unknown":
    "Todavía no hay datos suficientes para señalar la causa",
  "analysis.confirm.unknown":
    "En el próximo stream, abre este informe otra vez: si el tramo no se repite, fue cosa de ese día.",
  "analysis.confirm.app.gpu":
    "Haz un stream corto con {app} cerrado o con los FPS limitados. Si el próximo informe no muestra a OBS saltando fotogramas, era eso.",
  "analysis.confirm.app.cpu":
    "Haz un stream corto sin {app} abierto. Si el próximo informe sale limpio, era eso.",
  "analysis.confirm.app.memory":
    "Cierra y abre {app} antes del próximo stream. Si la memoria no llega al límite en el gráfico de la máquina, era eso.",
  "analysis.confirm.render":
    "Quita una fuente pesada de la escena (navegador, cámara con filtro) y haz un stream corto. Si OBS deja de saltar fotogramas, era la escena.",
  "analysis.confirm.encoding":
    "Baja la resolución o los FPS en OBS y haz un stream corto. Si OBS deja de saltar fotogramas, el video era demasiado pesado para tu PC.",
  "analysis.confirm.local":
    "Reinicia OBS y Corneta antes del próximo stream. Si el tramo no se repite, era eso.",
  "analysis.confirm.network":
    "Prueba la subida en la pantalla Calidad antes del próximo stream. Si oscila ahí, el problema es tu internet.",
  "analysis.confirm.platform":
    "En el próximo stream, mira si fue solo {target} otra vez. Dos veces seguidas en la misma plataforma es la plataforma; si cambia, es tu ruta.",
  "analysis.confirm.signal":
    "Revisa si OBS quedó abierto y apuntando a Corneta. Si el tramo coincide con un cambio de escena o con OBS trabado, es ahí.",
  "analysis.event.cpuHigh": "CPU al {pct}%",
  "analysis.event.end": "Fin de la transmisión",
  "analysis.event.error": "{target} con error",
  "analysis.event.marker": "📍 {label}",
  "analysis.event.reconnect": "{target} se reconectó",
  "analysis.event.recover": "{target} volvió",
  "analysis.event.signalLost": "{target} se quedó sin señal de OBS",
  "analysis.event.start": "Inicio de la transmisión",
  "analysis.highlight.bits": "{user}: {n} bits",
  "analysis.highlight.requests": "{count} personas pidieron un clip en 10 s",
  "analysis.highlight.reactions": "{count} personas reaccionaron en 10 s",
  "analysis.highlight.activity":
    "Pico de {count} mensajes en 10 s · sin texto del chat",
  "analysis.highlight.raid": "Raid de {user} (+{n})",
  "analysis.highlight.subgift": "{user} regaló {n} subs",
  "analysis.highlight.superchat": "Super Chat grande de {user}",
  "analysis.highlight.viewerJump": "+{delta} personas de golpe",
  "analysis.parse.alert.userFallback": "alguien",
  "analysis.parse.marker.labelFallback": "Momento",
  "analysis.signal.appCpu": "{app} llegó al {pct}% del procesador",
  "analysis.signal.appGpu": "{app} llegó al {pct}% de la tarjeta gráfica",
  "analysis.signal.appMemory": "{app} usó {gb} GB de memoria",
  "analysis.signal.bitrateDrop": "La calidad enviada bajó en ese tramo",
  "analysis.signal.cpu": "El procesador llegó al {pct}%",
  "analysis.signal.gpu": "La tarjeta gráfica llegó al {pct}%",
  "analysis.signal.memory": "La memoria llegó al {pct}%",
  "analysis.signal.obsCongested":
    "El envío de OBS a Corneta quedó limitado ({pct}%)",
  "analysis.signal.obsRender":
    "OBS tardó hasta {ms} ms en componer cada fotograma",
  "analysis.signal.obsSignalLost": "OBS dejó de enviar video",
  "analysis.signal.outputSkipped":
    "OBS no pudo preparar {count} fotogramas para el envío",
  "analysis.signal.reconnected": "Hubo que reconectar {targets}",
  "analysis.signal.renderSkipped":
    "OBS no pudo componer {count} fotogramas a tiempo",
  "analysis.signal.targetDropped":
    "Las plataformas perdieron {count} fotogramas en ese tramo",
  "analysis.verdict.app.detail":
    "En {n} {stretch}, {app} compitió por recursos con el video en el mismo momento en que se atrasaron los fotogramas.{brief}",
  "analysis.verdict.app.title": "{app} dejó poco espacio para el stream",
  "analysis.verdict.brief":
    " Fue algo rápido ({sec}s en total): lo más probable es que tu audiencia ni lo haya notado.",
  "analysis.verdict.clean.detail":
    "Revisé el stream completo y no vi ningún problema.",
  "analysis.verdict.clean.title": "Transmisión limpia",
  "analysis.verdict.encoding.detail":
    "En {n} {stretch}, OBS no pudo preparar todos los fotogramas a tiempo.{brief} Baja la resolución o los FPS en OBS para dejar más margen.",
  "analysis.verdict.encoding.title":
    "El video fue demasiado pesado para tu equipo",
  "analysis.verdict.encoding.title.brief": "Tirón breve al preparar el video",
  "analysis.verdict.local.detail":
    "En {n} {stretch}, el video perdió ritmo antes de salir de tu equipo.{brief}",
  "analysis.verdict.local.title": "El video se trabó entre OBS y Corneta",
  "analysis.verdict.network.detail":
    "En {n} {stretch}, la calidad bajó o más de una plataforma se reconectó al mismo tiempo.{brief}",
  "analysis.verdict.network.title":
    "La subida a las plataformas tuvo altibajos",
  "analysis.verdict.network.title.brief": "Altibajo breve en el envío",
  "analysis.verdict.platform.detail":
    "En {n} {stretch}, solo una plataforma se vio afectada. Eso apunta a la conexión de ese canal, pero todavía no confirma de qué lado fue.{brief}",
  "analysis.verdict.platform.title": "Una plataforma perdió el ritmo",
  "analysis.verdict.render.detail":
    "En {n} {stretch}, OBS tardó en componer la imagen. Aligera la escena, reduce filtros o evita varios videos animados juntos.{brief}",
  "analysis.verdict.render.title": "OBS tardó en componer la imagen",
  "analysis.verdict.signal.detail":
    "{n} {stretch} sin video desde OBS: tu audiencia vio la pantalla congelada.",
  "analysis.verdict.signal.title": "La señal de OBS se cayó",
  "analysis.verdict.windows.detail": "Mira los detalles de cada uno abajo.",
  "analysis.verdict.windows.title": "{n} {patch} con problemas",
  "analysis.why.delay.same": "En ese mismo momento,",
  "analysis.why.delay.after": "{sec}s después,",
  "analysis.why.app.gpu": "{app} ocupó el {pct}% de la tarjeta gráfica",
  "analysis.why.app.cpu": "{app} ocupó el {pct}% del procesador",
  "analysis.why.app.memory":
    "{app} llegó a {gb} GB con la memoria de tu PC al {pct}%",
  "analysis.why.effect.render":
    "{delay} OBS saltó {count} fotogramas al componer la escena",
  "analysis.why.effect.encode":
    "{delay} OBS no pudo codificar {count} fotogramas",
  "analysis.why.effect.renderLag":
    "{delay} OBS pasó a tardar hasta {ms} ms por fotograma",
  "analysis.why.effect.dropped":
    "{delay} las plataformas se quedaron sin {count} fotogramas",
  "analysis.why.mech.render":
    "OBS saltó {count} fotogramas al componer la escena",
  "analysis.why.mech.encode": "OBS no pudo codificar {count} fotogramas",
  "analysis.why.mech.renderLag":
    "OBS pasó a tardar hasta {ms} ms por fotograma",
  "analysis.why.mech.dropped":
    "Las plataformas se quedaron sin {count} fotogramas",
  "analysis.why.scope.pcOnly":
    "Tu internet y las plataformas siguieron normales: el cuello de botella estuvo dentro de tu PC",
  "analysis.why.scope.allTargets":
    "Todas las plataformas lo sintieron al mismo tiempo",
  "analysis.why.scope.oneTarget":
    "Solo {target} lo sintió; las demás siguieron normales",
  "analysis.why.machine.gpu":
    "La tarjeta gráfica estaba al {pct}%, pero ningún programa por sí solo lo explica",
  "analysis.why.machine.cpu":
    "El procesador estaba al {pct}%, pero ningún programa por sí solo lo explica",
  "analysis.why.machine.memory": "La memoria de tu PC estaba al {pct}%",
  "analysis.why.machine.headroom":
    "La tarjeta gráfica y el procesador tenían margen",
  "analysis.why.own.obs.gpu":
    "El propio OBS llegó al {pct}% de la tarjeta gráfica",
  "analysis.why.own.obs.cpu": "El propio OBS llegó al {pct}% del procesador",
  "analysis.why.own.corneta.gpu":
    "La propia Corneta llegó al {pct}% de la tarjeta gráfica",
  "analysis.why.own.corneta.cpu":
    "La propia Corneta llegó al {pct}% del procesador",
  "analysis.why.local.congested":
    "El envío de OBS a Corneta quedó limitado al {pct}%",
  "analysis.why.local.beforeInternet":
    "Esto pasa antes de que el video salga de tu PC: tu internet y las plataformas no tienen que ver",
  "analysis.why.network.reconnect": "{targets} se reconectaron al mismo tiempo",
  "analysis.why.network.bitrate":
    "La calidad enviada bajó en todas las plataformas a la vez",
  "analysis.why.network.pcFine":
    "OBS y tu PC estaban bien: el problema empezó después de que el video salió de aquí",
  "analysis.why.network.limit":
    "Con estos datos no se puede separar tu internet, la ruta y la plataforma",
  "analysis.why.platform.limit":
    "Puede ser la ruta hasta {target} o la propia plataforma: estos datos no separan las dos",
  "analysis.why.signal.stopped": "OBS dejó de enviar video a Corneta",
  "analysis.why.signal.blank":
    "Todas las plataformas se quedaron sin imagen al mismo tiempo",
  "analysis.verdict.patch.one": "tramo",
  "analysis.verdict.patch.other": "tramos",
  "analysis.verdict.stretch.one": "tramo",
  "analysis.verdict.stretch.other": "tramos",
  "reports.channel.audienceLatest": "Última lectura: {status}",
  "reports.channel.audienceUnavailable":
    "audiencia no disponible en esta consulta",
  "reports.alerts.bitsTotal": "bits en total",
  "reports.alerts.kind.follow.one": "follow",
  "reports.alerts.kind.follow.other": "follows",
  "reports.alerts.kind.member.one": "miembro",
  "reports.alerts.kind.member.other": "miembros",
  "reports.alerts.kind.raid.one": "raid",
  "reports.alerts.kind.raid.other": "raids",
  "reports.alerts.kind.resub.one": "resub",
  "reports.alerts.kind.resub.other": "resubs",
  "reports.alerts.kind.sub.one": "suscripción",
  "reports.alerts.kind.sub.other": "suscripciones",
  "reports.alerts.kind.subgift.one": "sub de regalo",
  "reports.alerts.kind.subgift.other": "subs de regalo",
  "reports.alerts.kind.superchat.one": "Super Chat",
  "reports.alerts.kind.superchat.other": "Super Chats",
  "reports.alerts.kind.charity.one": "donación benéfica",
  "reports.alerts.kind.charity.other": "donaciones benéficas",
  "reports.alerts.kind.gift.one": "regalo",
  "reports.alerts.kind.gift.other": "regalos",
  "reports.alerts.kind.kicks.one": "envío de KICKs",
  "reports.alerts.kind.kicks.other": "envíos de KICKs",
  "reports.alerts.kind.reward.one": "canje",
  "reports.alerts.kind.reward.other": "canjes",
  "reports.alerts.kind.streak.one": "racha",
  "reports.alerts.kind.streak.other": "rachas",
  "reports.alerts.kind.upgrade.one": "continuación de regalo",
  "reports.alerts.kind.upgrade.other": "continuaciones de regalo",
  "reports.alerts.title": "Alertas del stream",
  "reports.alerts.topRaid": "🚀 Raid más grande: {user} (+{n})",
  "reports.bitrate.title": "Bitrate por plataforma (Mbps)",
  "reports.channel.avg": "prom.",
  "reports.channel.peak": "pico",
  "reports.channel.share": "{pct}% de la audiencia",
  "reports.channels.followersNote":
    "💜 Los seguidores salen del contador de la propia plataforma, así que es el número neto: quien dejó de seguir durante el stream resta. Puede no coincidir con las alertas de Streamlabs/StreamElements.",
  "reports.channels.oldChatNote":
    "💬 Este stream es anterior al conteo de chat por canal: solo aparece su total. En los próximos, el chat también viene repartido.",
  "reports.channels.title": "Audiencia por canal",
  "reports.channels.unattributed":
    "{n} alerta(s) sin canal identificado (vienen de Streamlabs/StreamElements, que no dicen de qué canal salieron).",
  "reports.chart.allChannels": "Sumando los canales:",
  "reports.chat.series": "msjs/min",
  "reports.chat.summary":
    "Total {total} · pico {peak}/min · promedio {avg}/min",
  "reports.chat.title": "Actividad del chat (msjs/min)",
  "reports.clips.action": "Exportar clips MP4",
  "reports.clips.action.hint":
    "Recorta de una vez todos los momentos elegidos de la grabación en una carpeta",
  "reports.clips.cancel": "Cancelar lote",
  "reports.clips.cancelling": "Cancelando…",
  "reports.clips.exportMore": "Exportar otro lote",
  "reports.clips.format.copy.desc":
    "Copia instantánea, sin pérdida de calidad y casi sin CPU.",
  "reports.clips.format.copy.title": "16:9 Original",
  "reports.clips.format.label": "Formato de salida",
  "reports.clips.format.vertical.desc":
    "Recorte vertical listo para Shorts, TikTok y Reels, con la GPU cuando está disponible.",
  "reports.clips.format.vertical.splitDesc":
    "Aplica tu encuadre Cámara + Juego, listo para Shorts, TikTok y Reels.",
  "reports.clips.format.vertical.title": "9:16 Vertical",
  "reports.clips.liveBlocked":
    "Espera a que termine el stream para crear clips 9:16: al aire solo se puede el corte rápido 16:9.",
  "reports.clips.modal.subtitle":
    "Elige los momentos, la ventana de corte y el formato: todo se guarda numerado en una sola carpeta.",
  "reports.clips.modal.title": "Exportar clips MP4",
  "reports.clips.openFolder": "Abrir la carpeta de los clips",
  "reports.clips.progress.working":
    "{done} de {total} listos · {active} en curso · {failed} con error",
  "reports.clips.result.cancelled.one": "1 clip guardado antes de cancelar.",
  "reports.clips.result.cancelled.other":
    "{count} clips guardados antes de cancelar.",
  "reports.clips.result.done.one": "1 clip MP4 guardado en la carpeta elegida.",
  "reports.clips.result.done.other":
    "{count} clips MP4 guardados en la carpeta elegida.",
  "reports.clips.result.partial":
    "{saved} guardado(s), pero {failed} con error al recortar.",
  "reports.clips.select.all": "Todos",
  "reports.clips.select.heading": "Momentos ({selected} de {total})",
  "reports.clips.select.markers": "Solo marcadores",
  "reports.clips.select.none": "Ninguno",
  "reports.clips.select.suggestions": "Solo sugerencias",
  "reports.clips.select.noReaction":
    "Sin una reacción fuerte del chat. Elige un evento si quieres recortarlo.",
  "reports.clips.start": "Elegir carpeta y exportar",
  "reports.clips.summary.count.one": "1 clip listo para cortar",
  "reports.clips.summary.count.other": "{count} clips listos para cortar",
  "reports.clips.summary.empty": "Marca al menos un momento arriba.",
  "reports.clips.summary.estimate":
    "Total {dur} · salida estimada ~{mb} MB · espacio necesario {free} MB",
  "reports.clips.summary.merged.one": "1 momento cercano unido",
  "reports.clips.summary.merged.other": "{count} momentos cercanos unidos",
  "reports.clips.window.label": "Ventana alrededor del momento",
  "reports.clips.window.option": "{pre}s antes + {post}s después",
  "reports.copyTime": "Copiar tiempo",
  "reports.copyTime.done": "Copié el tiempo.",
  "reports.csv.history.avgAudience": "audiencia_media",
  "reports.csv.history.bits": "bits",
  "reports.csv.history.chatMessages": "mensajes_chat",
  "reports.csv.history.date": "fecha",
  "reports.csv.history.durationMin": "duracion_min",
  "reports.csv.history.followersGained": "seguidores_ganados",
  "reports.csv.history.mode": "modo",
  "reports.csv.history.peakAudience": "pico_audiencia",
  "reports.csv.history.platforms": "plataformas",
  "reports.csv.history.problemWindows": "tramos_con_problema",
  "reports.csv.history.raidViewers": "espectadores_de_raid",
  "reports.csv.history.raids": "raids",
  "reports.csv.history.start": "inicio",
  "reports.csv.history.subs": "suscripciones",
  "reports.csv.history.verdict": "veredicto",
  "reports.csv.moments.label": "descripcion",
  "reports.csv.moments.liveTime": "tiempo_en_el_stream",
  "reports.csv.moments.recordingTime": "tiempo_en_la_grabacion",
  "reports.csv.moments.type": "tipo",
  "reports.csv.series.bitrateKbpsFor": "bitrate_kbps_{target}",
  "reports.csv.series.chatPerMin": "chat_por_min",
  "reports.csv.series.chatPerMinFor": "chat_por_min_{source}",
  "reports.csv.series.clock": "hora",
  "reports.csv.series.cpuPct": "cpu_pct",
  "reports.csv.series.droppedFor": "caidas_{target}",
  "reports.csv.series.gpuPct": "gpu_pct",
  "reports.csv.series.memoryPct": "memoria_pct",
  "reports.csv.series.obsCongestionPct": "obs_congestion_pct",
  "reports.csv.series.obsRenderMs": "obs_render_ms",
  "reports.csv.series.relTimeS": "tiempo_rel_s",
  "reports.csv.series.stateFor": "estado_{target}",
  "reports.csv.series.watchingLastKnownFor": "viendo_ultimo_conocido_{source}",
  "reports.delta.pct": "{pct}% vs. el último stream",
  "reports.delta.same": "igual que el último stream",
  "reports.detail.back": "Volver",
  "reports.detail.delete": "Eliminar",
  "reports.detail.delete.confirm": "¿Eliminar de verdad?",
  "reports.detail.delete.error":
    "No pude eliminar el informe: el archivo sigue en la carpeta. Inténtalo de nuevo o abre la carpeta y bórralo a mano.",
  "reports.detail.deleted": "Eliminé el informe.",
  "reports.detail.download": "Descargar",
  "reports.detail.error.title": "No pude abrir este stream",
  "reports.detail.error.read":
    "No pude leer este informe: puede que el archivo esté dañado.",
  "reports.detail.heading": "Stream del {date}",
  "reports.detail.loading": "Cargando informe",
  "reports.detail.mode": "modo {mode}",
  "reports.detail.recap": "Crear recap",
  "reports.download.anon.desc":
    "Cambia a quienes aparecieron por “alguien”. Úsalo al enviarlo a un patrocinador o a una agencia: los números siguen todos ahí.",
  "reports.download.anon.title": "Sin nombres de espectadores",
  "reports.download.csv.desc":
    "El stream completo, una fila cada ~2s, listo para Excel.",
  "reports.download.csv.label": "Hoja de cálculo (CSV)",
  "reports.download.error": "No pude guardar el informe: {err}",
  "reports.download.html.desc":
    "Se abre en cualquier navegador, sin internet. Para convertirlo en PDF: ábrelo y usa Imprimir → Guardar como PDF.",
  "reports.download.html.label": "Página (HTML)",
  "reports.download.json.desc":
    "El informe ya analizado, para conectarlo a tu propia herramienta.",
  "reports.download.json.label": "Datos (JSON)",
  "reports.download.modal.name": "Descargar informe",
  "reports.download.saved": "Guardé el informe.",
  "reports.file.history": "corneta-historial",
  "reports.file.live": "corneta-stream",
  "reports.file.momentsSuffix": "-momentos",
  "reports.file.seriesSuffix": "-serie",
  "reports.dur.hours": "{h}h{m}",
  "reports.dur.minutes": "{m}min",
  "reports.events.title": "Eventos",
  "reports.error.retry": "Intentar de nuevo",
  "reports.highlights.chartHint":
    "Las marcas del gráfico corresponden a los momentos de abajo.",
  "reports.highlights.note":
    "Los tiempos cuentan desde el inicio del stream. La vista previa empieza hasta 30 s antes de la reacción del chat. Las raids, las alertas y la audiencia quedan para elegir a mano.",
  "reports.highlights.more.one": "Ver 1 momento más",
  "reports.highlights.more.other": "Ver {count} momentos más",
  "reports.highlights.title": "Reacciones y eventos del stream",
  "reports.history.busy": "Preparando…",
  "reports.history.button": "Exportar historial (CSV)",
  "reports.history.error.none":
    "No pude leer ningún stream: usa Abrir carpeta para revisar los archivos.",
  "reports.history.error.save": "No pude exportar el historial: {err}",
  "reports.history.ok.all": "{n} stream(s) en la hoja de cálculo",
  "reports.history.ok.some":
    "{n} stream(s) exportado(s); {bad} ilegible(s) quedaron fuera",
  "reports.html.docTitle": "{title} — Corneta",
  "reports.html.followersNote":
    "Los seguidores salen del contador de la plataforma: es el número neto (quien dejó de seguir resta).",
  "reports.html.footer":
    "Generado por Corneta el {date} · multistream que funciona en tu PC",
  "reports.html.highlights.note":
    "Los tiempos cuentan desde el inicio del stream: úsalos para encontrar el tramo en la grabación.",
  "reports.html.highlights.title": "Momentos destacados",
  "reports.html.table.channel": "Canal",
  "reports.html.table.chat": "Chat",
  "reports.html.table.followers": "Seguidores",
  "reports.html.table.share": "Proporción",
  "reports.html.tag": "Corneta · informe del stream",
  "reports.html.viewers.title": "Audiencia en vivo",
  "reports.list.empty.body":
    "Cuando el stream termina, preparo su informe aquí.",
  "reports.list.empty.title": "Todavía no hay streams",
  "reports.list.error.body":
    "La carpeta de informes no respondió. Tus archivos siguen en tu PC.",
  "reports.list.error.title": "No pude cargar tus streams",
  "reports.list.archive": "Streams anteriores",
  "reports.list.archiveCount.one": "1 stream más, del {since}",
  "reports.list.archiveCount.other": "{count} streams más, desde el {since}",
  "reports.list.count.one": "1 stream, del {since}",
  "reports.list.count.other": "{count} streams, desde el {since}",
  "reports.list.found": "Streams encontrados",
  "reports.list.more": "Mostrar más streams",
  "reports.list.kicker": "Después del stream",
  "reports.list.latest": "Último stream",
  "reports.list.match": "Resultado más reciente",
  "reports.list.noData":
    "Sin números en este stream: ábrelo para ver qué quedó registrado.",
  "reports.list.openStory": "Abrir la historia del stream",
  "reports.list.openFolder": "Abrir carpeta",
  "reports.list.result": "Resumen",
  "reports.list.subtitle":
    "Repasa cada stream: cuándo llegó la gente, cuándo se fue y en qué minuto se trabó la transmisión.",
  "reports.list.title": "Tus streams",
  "reports.machine.dangerLine": "zona de peligro",
  "reports.machine.memory": "Memoria",
  "reports.machine.title": "Carga de la máquina (%)",
  "reports.marker.error": "● error",
  "reports.marker.noSignal": "● sin señal de OBS",
  "reports.marker.reconnect": "● reconexión",
  "reports.mode.hybrid": "Inteligente",
  "reports.mode.passthrough": "Tal cual",
  "reports.mode.perPlatform": "A medida",
  "reports.moments.chapters.action": "Copiar capítulos de YouTube",
  "reports.moments.chapters.copied":
    "Copié {count} capítulos: solo pégalos en la descripción del video.",
  "reports.moments.chapters.copyError":
    "No pude copiar los capítulos. Inténtalo de nuevo.",
  "reports.moments.chapters.hint":
    "Capítulos listos para pegar en la descripción del video en YouTube",
  "reports.moments.chapters.markMore":
    "Puedes marcar más momentos en la repetición, aquí arriba.",
  "reports.moments.chapters.opening": "Inicio",
  "reports.moments.chapters.tooFew":
    "YouTube solo muestra capítulos a partir de 3, con 10 s o más cada uno: estos momentos no alcanzan.",
  "reports.moments.csv.action": "Descargar hoja de cálculo (CSV)",
  "reports.moments.csv.hint":
    "Una fila por momento, con tiempo, tipo y descripción",
  "reports.moments.edl.action": "Descargar para el editor (EDL)",
  "reports.moments.edl.filter": "Lista de edición (EDL)",
  "reports.moments.edl.hint":
    "Los momentos se vuelven marcadores en el editor de video, como DaVinci Resolve",
  "reports.moments.export.base.files":
    "En la exportación, los tiempos cuentan desde el inicio de la grabación, con sus {n} archivos en secuencia.",
  "reports.moments.export.base.live":
    "Este stream no tiene grabación, así que la exportación cuenta los tiempos desde el inicio de la transmisión, para que los encuentres en el VOD de la plataforma.",
  "reports.moments.export.base.recording":
    "En la exportación, los tiempos cuentan desde el inicio de la grabación, tal como se abre el video en el editor.",
  "reports.moments.export.highlights.one": "1 destacado",
  "reports.moments.export.highlights.other": "{count} destacados",
  "reports.moments.export.markers.one": "1 marcador",
  "reports.moments.export.markers.other": "{count} marcadores",
  "reports.moments.export.outside.one":
    "1 momento quedó fuera de la grabación y no entra en la exportación.",
  "reports.moments.export.outside.other":
    "{count} momentos quedaron fuera de la grabación y no entran en la exportación.",
  "reports.moments.export.title": "Exportar momentos",
  "reports.moments.kind.alert": "alerta",
  "reports.moments.kind.chat": "chat",
  "reports.moments.kind.marker": "marcador",
  "reports.moments.kind.raid": "raid",
  "reports.moments.kind.viewers": "audiencia",
  "reports.moments.saveError": "No pude guardar los momentos: {err}",
  "reports.moments.saved": "Guardé los momentos.",
  "reports.obs.series": "Render lag",
  "reports.obs.title": "OBS: retraso al componer el fotograma (ms)",
  "reports.perTarget.avgBitrate": "~{mbps} Mbps prom.",
  "reports.perTarget.dropped": "{n} fotogramas perdidos",
  "reports.perTarget.reconnects": "{n} reconex.",
  "reports.perTarget.title": "Envío por plataforma",
  "reports.pin.chip": "guardado",
  "reports.pin.keep": "Guardar",
  "reports.pin.title":
    "Un stream guardado no se borra solo: el informe, el chat y la grabación se quedan.",
  "reports.pin.undo": "Dejar de guardarlo",
  "reports.recap.copied": "Copié la imagen: pégala en WhatsApp/Discord/X 📋",
  "reports.recap.copy": "Copiar imagen",
  "reports.recap.download": "Descargar PNG",
  "reports.recap.duration": "{duration} en vivo",
  "reports.recap.error.canvas": "No pude dibujar el recap en este equipo.",
  "reports.recap.error.copy": "No pude copiar; usa Descargar PNG",
  "reports.recap.error.download": "No pude descargar el recap: {err}",
  "reports.recap.error.draw": "No pude dibujar el recap: {err}",
  "reports.recap.footer":
    "transmitido con Corneta — multistream en una sola app",
  "reports.recap.modal.close": "Cerrar",
  "reports.recap.modal.description":
    "Una vista previa vertical del stream, lista para copiar o descargar.",
  "reports.recap.modal.format": "PNG · {width} × {height}",
  "reports.recap.modal.heading": "Recap para publicar",
  "reports.recap.modal.hint": "Revisa la imagen completa antes de compartirla.",
  "reports.recap.modal.name": "Recap del stream",
  "reports.recap.modal.ready": "Todo cabe en la vista previa",
  "reports.recap.png": "Imagen (PNG)",
  "reports.recap.previewAria": "Vista previa del recap del stream",
  "reports.recap.saved": "Guardé la imagen.",
  "reports.recap.stat.avg": "promedio",
  "reports.recap.stat.bits": "bits",
  "reports.recap.stat.messages": "mensajes",
  "reports.recap.stat.newFollowers": "seguidores nuevos",
  "reports.recap.stat.onAir": "tiempo al aire",
  "reports.recap.stat.peakViewers": "pico de audiencia",
  "reports.recap.stat.raids": "raids",
  "reports.recap.stat.subs": "suscripciones",
  "reports.recap.title": "Stream del {date}",
  "reports.retro.bars.aria": "{label}: {list}",
  "reports.retro.byDay": "Horas al aire por día",
  "reports.retro.byMonth": "Streams por mes",
  "reports.retro.card.body":
    "Todas las plataformas sumadas, listo para publicar.",
  "reports.retro.card.done": "Tu {year} está listo",
  "reports.retro.card.soFar": "Tu {year} hasta ahora",
  "reports.retro.category": "Lo que más gente reunió",
  "reports.retro.category.hours.one": "{dur} en 1 stream",
  "reports.retro.category.hours.other": "{dur} en {count} streams",
  "reports.retro.category.none":
    "Los streams de este período no tienen el juego registrado.",
  "reports.retro.category.time": "Lo que más tiempo estuvo al aire",
  "reports.retro.category.viewers.one": "promedio de {viewers} · 1 stream",
  "reports.retro.category.viewers.other":
    "promedio de {viewers} · {count} streams",
  "reports.retro.close": "Cerrar la retrospectiva",
  "reports.retro.hours.one": "hora al aire",
  "reports.retro.hours.other": "horas al aire",
  "reports.retro.image": "Crear imagen",
  "reports.retro.label": "Retrospectiva de {period}",
  "reports.retro.lives.one": "stream",
  "reports.retro.lives.other": "streams",
  "reports.retro.peak": "Más gente a la vez",
  "reports.retro.peak.at": "el {day}",
  "reports.retro.platforms": "Promedio por plataforma",
  "reports.retro.poster.description":
    "Imagen vertical, lista para copiar o descargar.",
  "reports.retro.poster.file": "retrospectiva",
  "reports.retro.poster.heading": "Tu retrospectiva para publicar",
  "reports.retro.poster.peak": "de pico",
  "reports.retro.poster.preview":
    "Vista previa de la retrospectiva de {period}",
  "reports.retro.poster.title.live": "en vivo",
  "reports.retro.poster.title.period": "Mi {period}",
  "reports.retro.range": "Del {first} al {last}",
  "reports.row.chat.title": "Mensajes en el chat",
  "reports.row.clean": "limpio",
  "reports.row.clean.title": "Transmisión limpia",
  "reports.row.hasVideo": "grabado",
  "reports.row.hasVideo.title":
    "Este stream tiene grabación: puedes verla junto con los gráficos",
  "reports.row.leaving": "se borra en el próximo stream",
  "reports.row.leaving.space": "la grabación se borra en el próximo",
  "reports.row.onAir": "{dur} al aire",
  "reports.row.peakViewers.title": "Pico de audiencia",
  "reports.row.problems.one": "1 problema",
  "reports.row.problems.other": "{count} problemas",
  "reports.row.problems.title": "Tramos con problemas: ábrelo para verlos",
  "reports.split.byChannel": "Por canal",
  "reports.split.total": "Total",
  "reports.row.summaryOnly": "solo el resumen",
  "reports.row.summaryOnly.title":
    "El informe ya se borró. El resumen del stream quedó guardado.",
  "reports.stat.avg": "Promedio",
  "reports.stat.bits": "Bits",
  "reports.stat.followersNet": "Seguidores (neto)",
  "reports.stat.maxCpu": "CPU máx.",
  "reports.stat.messages": "Mensajes",
  "reports.stat.newFollowers": "Seguidores nuevos",
  "reports.stat.peakViewers": "Pico de espectadores",
  "reports.stat.raids": "Raids",
  "reports.stat.subs": "Suscripciones",
  "reports.story.community.desc":
    "El chat, las alertas y los canales muestran dónde tomó fuerza la conversación.",
  "reports.story.community.title": "La gente entró en la historia",
  "reports.story.noEngagement":
    "No registré espectadores, seguidores ni chat en este stream.",
  "reports.story.portrait.detail.chat":
    "Fueron {duration} al aire, con la conversación marcando el ritmo de la transmisión.",
  "reports.story.portrait.detail.duration":
    "La transmisión pasó por {channels}.",
  "reports.story.portrait.detail.viewers":
    "Fueron {duration} al aire, con una audiencia promedio de {avg}.",
  "reports.story.portrait.detail.viewersChat":
    "Fueron {duration} al aire, con una audiencia promedio de {avg} y {messages} mensajes en el chat.",
  "reports.story.portrait.title.chat.one":
    "1 mensaje marcó el ritmo del stream",
  "reports.story.portrait.title.chat.other":
    "{messages} mensajes marcaron el ritmo del stream",
  "reports.story.portrait.title.duration": "{duration} en vivo",
  "reports.story.portrait.title.viewers.one":
    "1 persona en el mejor momento del stream",
  "reports.story.portrait.title.viewers.other":
    "{peak} personas en el mejor momento del stream",
  "reports.story.replay.desc":
    "Haz clic en un momento o en un punto del gráfico y el video salta hasta ahí.",
  "reports.story.replay.deletedBody":
    "El informe sigue aquí: solo se fue el video.",
  "reports.story.replay.deletedTitle": "Borraste la grabación de este stream",
  "reports.story.replay.emptyBody":
    "Empecé a grabar, pero el archivo quedó vacío. El resto del informe está aquí abajo.",
  "reports.story.replay.emptyDesc":
    "La grabación quedó vacía: el informe sigue sin el video.",
  "reports.story.replay.emptyTitle": "La grabación no llegó a empezar",
  "reports.story.replay.missingBody":
    "La grabación viene desactivada. Actívala en Ajustes → General → Grabar el stream y el próximo ya aparece aquí para volver a verlo. Mientras tanto, la audiencia, los destacados y el chat siguen aquí abajo.",
  "reports.story.replay.missingOnBody":
    "La grabación ya está activada: tu próximo stream aparece aquí para volver a verlo. Mientras tanto, la audiencia, los destacados y el chat siguen aquí abajo.",
  "reports.story.replay.missingDiskBody":
    "Faltó espacio en el disco: para grabar necesito 5 GB libres. Libera espacio o elige otra carpeta, y tu próximo stream ya aparece aquí para volver a verlo.",
  "reports.story.replay.missingFolderBody":
    "No encontré la carpeta de la grabación. Elige otra, y tu próximo stream ya aparece aquí para volver a verlo.",
  "reports.story.replay.missingFailedBody":
    "Intenté grabar y no pude. Prueba la grabación en los ajustes antes de tu próximo stream.",
  "reports.story.replay.openSettings": "Abrir los ajustes de grabación",
  "reports.story.replay.missingDesc":
    "Esta vez no hay video, así que la historia sigue con las señales que dejó el stream.",
  "reports.story.replay.missingTitle": "Este stream no se grabó",
  "reports.story.replay.title": "El stream, otra vez",
  "reports.story.replay.turnOn": "Activar la grabación",
  "reports.story.technical.clean": "Todo en orden",
  "reports.story.technical.desc":
    "La salud de la señal, la carga de la máquina, las posibles causas y el registro de eventos se guardan aquí.",
  "reports.story.technical.review": "Hay una nota técnica",
  "reports.story.technical.title": "La parte técnica",
  "reports.story.timeline.desc":
    "La curva de audiencia y los momentos destacados muestran dónde la transmisión cambió de ritmo.",
  "reports.story.timeline.title": "Cómo se desarrolló el stream",
  "reports.story.verdict": "En una frase",
  "reports.summary.curve": "Espectadores",
  "reports.summary.deleted": "Eliminé el resumen.",
  "reports.summary.empty":
    "Este stream no tuvo conteo de espectadores ni chat.",
  "reports.summary.note":
    "Este stream salió de los últimos 50 informes. El resumen se queda para siempre.",
  "reports.technical.incidents.desc":
    "Corneta cruza lo que se atrasó con lo que estaba pesado en ese instante. Abre solo lo que quieras investigar.",
  "reports.technical.incidents.confidence.high": "Causa probable",
  "reports.technical.incidents.confidence.low": "Pista, todavía sin confirmar",
  "reports.technical.incidents.confidence.medium": "Posible causa",
  "reports.technical.incidents.distribution":
    "Distribución de {count} casos a lo largo del stream",
  "reports.technical.incidents.groups":
    "Resumen por causa · total de puntos: {count}",
  "reports.technical.incidents.impact": "Impacto",
  "reports.technical.incidents.impact.allTargets": "todas las plataformas",
  "reports.technical.incidents.impact.from": "a partir de {time}",
  "reports.technical.incidents.confirm": "Cómo confirmarlo",
  "reports.technical.incidents.individual": "Casos individuales",
  "reports.technical.incidents.longest": "Tramos más largos",
  "reports.technical.incidents.next": "Para el próximo stream",
  "reports.technical.pagination": "Páginas de los detalles técnicos",
  "reports.technical.pagePrevious": "Anterior",
  "reports.technical.pageNext": "Siguiente",
  "reports.technical.pageCount": "{page} de {pages}",
  "reports.technical.incidents.occurrences.one": "1 tramo",
  "reports.technical.incidents.occurrences.other": "{count} tramos",
  "reports.technical.incidents.signalsMore": "{count} evidencias más",
  "reports.technical.incidents.title": "Puntos técnicos, agrupados",
  "reports.technical.incidents.total": "{duration} sumados",
  "reports.technical.incidents.why": "Por qué creo que es esto",
  "reports.technical.showAll": "Ver todos ({count})",
  "reports.technical.showLess": "Mostrar menos",
  "reports.technical.tabs.events": "Registro",
  "reports.technical.tabs.label": "Elige el detalle técnico",
  "reports.technical.tabs.machine": "Máquina",
  "reports.technical.tabs.obs": "OBS",
  "reports.technical.tabs.platforms": "Plataformas",
  "reports.technical.tabs.signal": "Transmisión",
  "reports.trends.chart.aria":
    "Evolución de la audiencia promedio y del pico en los últimos streams",
  "reports.trends.chart.avg": "Audiencia promedio",
  "reports.trends.chart.heading": "Audiencia stream a stream",
  "reports.trends.chart.hint":
    "Haz clic en un punto (o usa las flechas y Enter) para abrir el stream",
  "reports.trends.chart.peak": "Pico",
  "reports.trends.loadingMore": "cargando historial…",
  "reports.trends.stat.airtime": "Tiempo al aire",
  "reports.trends.stat.avgDuration": "Promedio de {avg} por stream",
  "reports.trends.stat.avgViewers": "Audiencia promedio",
  "reports.trends.stat.bestPeak": "Mayor pico",
  "reports.trends.stat.cadence": "Promedio {avg} · ~{rate} streams/sem",
  "reports.trends.stat.chat": "Conversación",
  "reports.trends.stat.chatRate": "{rate}/min",
  "reports.trends.stat.chatTotal.one": "1 mensaje",
  "reports.trends.stat.chatTotal.other": "{count} mensajes",
  "reports.trends.stat.deltaHint":
    "Comparación con la ventana inmediatamente anterior de streams con lectura de público",
  "reports.trends.stat.markers.one": "1 momento marcado",
  "reports.trends.stat.markers.other": "{count} momentos marcados",
  "reports.trends.stat.markersOnly.one": "1 momento",
  "reports.trends.stat.markersOnly.other": "{count} momentos",
  "reports.trends.stat.measuredAll": "En los {n} streams del período",
  "reports.trends.stat.measuredShare":
    "En {measured} de {total} streams con lectura de público",
  "reports.trends.stat.noAudience": "Sin lectura de público en este período",
  "reports.trends.stat.noChat": "Sin mensajes registrados en este período",
  "reports.trends.subtitle.one": "Resumen de 1 stream reciente",
  "reports.trends.subtitle.other": "Resumen de los últimos {count} streams",
  "reports.trends.title": "Tu ritmo en los últimos streams",
  "reports.trends.window.all": "Todos",
  "reports.trends.window.label": "Período de streams",
  "reports.trends.window.last": "Últimos {n}",
  "reports.viewers.peak": "Pico",
  "reports.viewers.raidsLegend": "● raids",
  "reports.viewers.series": "Viendo",
  "reports.viewers.startEnd": "Inicio {start} → fin {end}",
  "reports.viewers.title": "Audiencia en vivo (cuánta gente se quedó)",
  "reports.windows.note": "Copia el tiempo del tramo y búscalo en el VOD.",
  "reports.windows.title": "Puntos técnicos para revisar",
  "reports.clips.timeline.label": "Mapa de los cortes en la grabación ({dur})",
  "reports.clips.timeline.merged": "Momentos unidos",
  "reports.clips.timeline.single": "Clip simple",
  "reports.list.deltaHint":
    "Audiencia promedio de este stream comparada con el promedio de los últimos",
  "reports.list.moments.one": "1 momento",
  "reports.list.moments.other": "{count} momentos",
  "reports.list.search": "Buscar por título, juego, canal o fecha",
  "reports.list.noMatches": "Ningún stream encontrado",
};
