export const reports = {
  "cut.changed": "Alterado",
  "cut.default": "Padrão",
  "cut.pending": "{n} com ajustes pendentes",
  "cut.review": "Revisar",
  "cut.discard": "Descartar ajustes",
  "cut.applyAll": "Aplicar ajustes",
  "cut.files.one": "1 arquivo",
  "cut.files.other": "{count} arquivos",
  "cut.reviewHint": "Revise a prévia antes de exportar.",
  "cut.clip": "Clipe para ajustar",
  "cut.title": "Corte inteligente",
  "cut.applied": "Aplicado",
  "cut.reset": "Restaurar",
  "cut.find": "Encontrar câmera",
  "cut.scanning": "Analisando {n}/5 · Cancelar",
  "cut.error":
    "Não consegui analisar o vídeo. Confira se o trecho abre no replay e tente de novo. O corte padrão continua disponível.",
  "cut.hint":
    "Analise cinco quadros deste clipe no computador. Você escolhe o que entra no vídeo vertical.",
  "cut.frame": "Quadro original e áreas de corte",
  "cut.preview": "Prévia do corte vertical",
  "cut.center": "Centralizar",
  "cut.split": "Câmera + conteúdo",
  "cut.found":
    "Rosto encontrado em uma posição estável. Confira a câmera em amarelo e o conteúdo em branco.",
  "cut.noFace":
    "Não encontrei um rosto estável. Você pode ajustar as duas áreas à mão.",
  "cut.camera": "Câmera",
  "cut.main": "Conteúdo",
  "cut.apply": "Aplicar ao clipe",
  "cut.x": "Horizontal",
  "cut.y": "Vertical",
  "cut.zoom": "Área visível",
  "cut.height": "Altura da câmera",
  "cut.unsaved": "Aplique a prévia para usá-la na exportação.",
  "reports.clips.invalidFolder":
    "Não dá para gravar nesta pasta. Escolha outra pasta.",
  "replay.delete.retry": "Tentar apagar de novo",
  "replay.chat.failed": "Não foi possível carregar o chat deste trecho.",
  "replay.chat.retry": "Tentar novamente",
  "reports.history.selection": "CSV · {count} sessões",
  "reports.history.range":
    "Tendências e CSV usam {count} sessões, de {first} a {last}.",
  "reports.history.stop": "Cancelar CSV",
  "reports.history.stopped": "Exportação do CSV cancelada.",
  "reports.clips.invalid":
    "{name} passa do limite de {max} partes. Encurte a janela ou ajuste a seleção.",
  "reports.clips.retry": "Repetir clipes com falha ({count})",
  "reports.clips.split": "Exportar em {count} lotes",
  "reports.clips.needMore": "Libere mais {mb} MB nesta pasta.",
  "analysis.advice.app.cpu":
    "Fecha {app} antes da próxima live, ou deixa ele fazendo menos coisa (menos abas, nada baixando). Se for um jogo, limita os FPS ou baixa a física.",
  "analysis.advice.app.gpu":
    "Deixa um pedaço da placa de vídeo livre pro OBS: se {app} for um jogo, limita os FPS ou baixa sombras e efeitos; se não for, fecha ele antes da live.",
  "analysis.advice.app.memory":
    "Antes da live, fecha aba e programa que você não tá usando. Se {app} continuar crescendo, fecha e abre ele de novo antes de entrar no ar.",
  "analysis.advice.encoding":
    "No OBS, reduza a resolução ou os FPS em Configurações → Vídeo. Se houver a opção, escolha o codificador da placa de vídeo em Configurações → Saída.",
  "analysis.advice.local":
    "Reinicie o OBS e a Corneta antes da próxima live. Se isso voltar a acontecer, confira se só um OBS está enviando para a Corneta.",
  "analysis.advice.network":
    "Teste o upload antes da próxima live. Se ele estiver variando, baixe o bitrate na tela Qualidade ou tire uma plataforma da transmissão.",
  "analysis.advice.platform":
    "Confira a chave desse canal e a página de status da plataforma. Se acontecer de novo só nela, reconecte a conta.",
  "analysis.advice.render":
    "Alivie essa cena no OBS: desligue fontes que não aparecem, reduza filtros e evite vários vídeos animados ao mesmo tempo.",
  "analysis.advice.signal":
    "Confere se o OBS ficou aberto, transmitindo e apontando pra Corneta — nesse trecho a galera ficou sem imagem.",
  "analysis.advice.unknown": "Veja os sinais deste trecho.",
  "analysis.cause.app.cpu": "{app} ocupou quase todo o processador",
  "analysis.cause.app.gpu": "{app} ocupou quase toda a placa de vídeo",
  "analysis.cause.app.memory":
    "{app} ocupou muita memória enquanto ela estava no limite",
  "analysis.cause.encoding": "O OBS não conseguiu preparar todos os quadros",
  "analysis.cause.local": "O vídeo perdeu ritmo entre o OBS e a Corneta",
  "analysis.cause.network": "A internet até as plataformas oscilou",
  "analysis.cause.platform": "A conexão com {target} ficou instável",
  "analysis.cause.render": "O OBS demorou para montar a imagem",
  "analysis.cause.signal": "O vídeo parou de chegar do OBS",
  "analysis.cause.unknown":
    "Ainda não há dados suficientes para apontar a causa",
  "analysis.confirm.unknown":
    "Na próxima live, abre este relatório de novo: se o trecho não voltar, foi coisa daquele dia.",
  "analysis.confirm.app.gpu":
    "Faz uma live curta com {app} de FPS limitado ou fechado. Se o próximo relatório não mostrar o OBS pulando quadros, era ele.",
  "analysis.confirm.app.cpu":
    "Faz uma live curta sem {app} aberto. Se o próximo relatório sair limpo, era ele.",
  "analysis.confirm.app.memory":
    "Fecha e abre {app} antes da próxima live. Se a memória não encostar no limite no gráfico da máquina, era ele.",
  "analysis.confirm.render":
    "Tira uma fonte pesada da cena (navegador, câmera com filtro) e faz uma live curta. Se o OBS parar de pular quadros, era a cena.",
  "analysis.confirm.encoding":
    "Baixa a resolução ou os FPS no OBS e faz uma live curta. Se o OBS parar de pular quadros, o vídeo estava pesado demais pro PC.",
  "analysis.confirm.local":
    "Reinicia o OBS e a Corneta antes da próxima live. Se o trecho não voltar, era isso.",
  "analysis.confirm.network":
    "Testa o upload na tela Qualidade antes da próxima live. Se ele oscilar lá, a internet é o ponto.",
  "analysis.confirm.platform":
    "Na próxima live, olha se foi só {target} de novo. Duas vezes seguidas na mesma plataforma é a plataforma; se mudar, é a sua rota.",
  "analysis.confirm.signal":
    "Confere se o OBS ficou aberto e apontando pra Corneta. Se o trecho coincidir com você trocando de cena ou o OBS travar, é ali.",
  "analysis.event.cpuHigh": "CPU em {pct}%",
  "analysis.event.end": "Fim da transmissão",
  "analysis.event.error": "{target} com erro",
  "analysis.event.marker": "📍 {label}",
  "analysis.event.reconnect": "{target} reconectou",
  "analysis.event.recover": "{target} voltou",
  "analysis.event.signalLost": "{target} ficou sem sinal do OBS",
  "analysis.event.start": "Início da transmissão",
  "analysis.highlight.bits": "{user}: {n} bits",
  "analysis.highlight.requests": "{count} pessoas pediram um clipe em 10 s",
  "analysis.highlight.reactions": "{count} pessoas reagiram em 10 s",
  "analysis.highlight.activity":
    "Pico de {count} mensagens em 10 s · sem texto do chat",
  "analysis.highlight.raid": "Raid de {user} (+{n})",
  "analysis.highlight.subgift": "{user} presenteou {n} subs",
  "analysis.highlight.superchat": "Super chat gordo de {user}",
  "analysis.highlight.viewerJump": "+{delta} assistindo de uma vez",
  "analysis.parse.alert.userFallback": "alguém",
  "analysis.parse.marker.labelFallback": "Momento",
  "analysis.signal.appCpu": "{app} chegou a {pct}% do processador",
  "analysis.signal.appGpu": "{app} chegou a {pct}% da placa de vídeo",
  "analysis.signal.appMemory": "{app} usou {gb} GB de memória",
  "analysis.signal.bitrateDrop": "A qualidade enviada caiu nesse trecho",
  "analysis.signal.cpu": "O processador chegou a {pct}%",
  "analysis.signal.gpu": "A placa de vídeo chegou a {pct}%",
  "analysis.signal.memory": "A memória chegou a {pct}%",
  "analysis.signal.obsCongested":
    "O envio do OBS para a Corneta ficou limitado ({pct}%)",
  "analysis.signal.obsRender":
    "O OBS levou até {ms} ms para montar cada quadro",
  "analysis.signal.obsSignalLost": "O OBS parou de enviar vídeo",
  "analysis.signal.outputSkipped":
    "O OBS não conseguiu preparar {count} quadros para envio",
  "analysis.signal.reconnected": "{targets} precisou reconectar",
  "analysis.signal.renderSkipped":
    "O OBS não conseguiu montar {count} quadros a tempo",
  "analysis.signal.targetDropped":
    "As plataformas perderam {count} quadros nesse trecho",
  "analysis.verdict.app.detail":
    "Em {n} {stretch}, {app} disputou recursos com o vídeo no mesmo momento em que quadros atrasaram.{brief}",
  "analysis.verdict.app.title": "{app} deixou pouco espaço para a live",
  "analysis.verdict.brief":
    " Foi coisa rápida ({sec}s no total) — a galera provavelmente nem percebeu.",
  "analysis.verdict.clean.detail":
    "Vasculhei a live inteira e não vi perrengue nenhum.",
  "analysis.verdict.clean.title": "Transmissão limpa",
  "analysis.verdict.encoding.detail":
    "Em {n} {stretch}, o OBS não conseguiu preparar todos os quadros a tempo.{brief} Reduza a resolução ou os FPS no OBS para deixar mais folga.",
  "analysis.verdict.encoding.title": "O vídeo ficou pesado para o computador",
  "analysis.verdict.encoding.title.brief": "Engasgo rápido ao preparar o vídeo",
  "analysis.verdict.local.detail":
    "Em {n} {stretch}, o vídeo perdeu ritmo antes mesmo de sair do seu computador.{brief}",
  "analysis.verdict.local.title": "O vídeo engasgou entre o OBS e a Corneta",
  "analysis.verdict.network.detail":
    "Em {n} {stretch}, a qualidade caiu ou mais de uma plataforma reconectou ao mesmo tempo.{brief}",
  "analysis.verdict.network.title": "A internet até as plataformas oscilou",
  "analysis.verdict.network.title.brief": "Oscilação rápida no envio",
  "analysis.verdict.platform.detail":
    "Em {n} {stretch}, só uma plataforma foi afetada. Isso aponta para a conexão daquele canal, mas ainda não confirma de qual lado foi.{brief}",
  "analysis.verdict.platform.title": "Uma plataforma perdeu o ritmo",
  "analysis.verdict.render.detail":
    "Em {n} {stretch}, o OBS demorou para montar a imagem. Alivie a cena, reduza filtros ou evite vários vídeos animados juntos.{brief}",
  "analysis.verdict.render.title": "O OBS demorou para montar a imagem",
  "analysis.verdict.signal.detail":
    "{n} {stretch} sem vídeo chegando do OBS — a galera ficou vendo tela parada.",
  "analysis.verdict.signal.title": "O sinal do OBS caiu",
  "analysis.verdict.windows.detail": "Veja os detalhes de cada um abaixo.",
  "analysis.verdict.windows.title": "{n} {patch} com problema",
  "analysis.why.delay.same": "Na mesma hora,",
  "analysis.why.delay.after": "{sec}s depois,",
  "analysis.why.app.gpu": "{app} segurou {pct}% da placa de vídeo",
  "analysis.why.app.cpu": "{app} segurou {pct}% do processador",
  "analysis.why.app.memory":
    "{app} chegou a {gb} GB com a memória do PC em {pct}%",
  "analysis.why.effect.render":
    "{delay} o OBS pulou {count} quadros ao montar a cena",
  "analysis.why.effect.encode":
    "{delay} o OBS não conseguiu codificar {count} quadros",
  "analysis.why.effect.renderLag":
    "{delay} o OBS passou a levar até {ms} ms por quadro",
  "analysis.why.effect.dropped":
    "{delay} as plataformas ficaram sem {count} quadros",
  "analysis.why.mech.render": "O OBS pulou {count} quadros ao montar a cena",
  "analysis.why.mech.encode": "O OBS não conseguiu codificar {count} quadros",
  "analysis.why.mech.renderLag": "O OBS passou a levar até {ms} ms por quadro",
  "analysis.why.mech.dropped": "As plataformas ficaram sem {count} quadros",
  "analysis.why.scope.pcOnly":
    "A internet e as plataformas seguiram normais — o gargalo foi dentro do PC",
  "analysis.why.scope.allTargets":
    "Todas as plataformas sentiram ao mesmo tempo",
  "analysis.why.scope.oneTarget":
    "Só {target} sentiu; as outras seguiram normais",
  "analysis.why.machine.gpu":
    "A placa de vídeo estava em {pct}%, mas nenhum programa sozinho explica",
  "analysis.why.machine.cpu":
    "O processador estava em {pct}%, mas nenhum programa sozinho explica",
  "analysis.why.machine.memory": "A memória do PC estava em {pct}%",
  "analysis.why.machine.headroom": "Placa de vídeo e processador tinham folga",
  "analysis.why.own.obs.gpu": "O próprio OBS chegou a {pct}% da placa de vídeo",
  "analysis.why.own.obs.cpu": "O próprio OBS chegou a {pct}% do processador",
  "analysis.why.own.corneta.gpu":
    "A própria Corneta chegou a {pct}% da placa de vídeo",
  "analysis.why.own.corneta.cpu":
    "A própria Corneta chegou a {pct}% do processador",
  "analysis.why.local.congested":
    "O envio do OBS pra Corneta ficou limitado em {pct}%",
  "analysis.why.local.beforeInternet":
    "Isso acontece antes de o vídeo sair do PC — internet e plataformas não entram nessa",
  "analysis.why.network.reconnect": "{targets} reconectaram ao mesmo tempo",
  "analysis.why.network.bitrate":
    "A qualidade enviada caiu pra todas as plataformas de uma vez",
  "analysis.why.network.pcFine":
    "O OBS e o PC estavam bem — o problema começou depois que o vídeo saiu daqui",
  "analysis.why.network.limit":
    "Com esses dados não dá pra separar internet, rota e plataforma",
  "analysis.why.platform.limit":
    "Pode ser a rota até {target} ou a própria plataforma — esses dados não separam os dois",
  "analysis.why.signal.stopped": "O OBS parou de mandar vídeo pra Corneta",
  "analysis.why.signal.blank":
    "Todas as plataformas ficaram sem imagem ao mesmo tempo",
  "analysis.verdict.patch.one": "trecho",
  "analysis.verdict.patch.other": "trechos",
  "analysis.verdict.stretch.one": "trecho",
  "analysis.verdict.stretch.other": "trechos",
  "reports.channel.audienceLatest": "Última leitura: {status}",
  "reports.channel.audienceUnavailable":
    "audiência indisponível nessa consulta",
  "reports.alerts.bitsTotal": "bits no total",
  "reports.alerts.kind.follow.one": "follow",
  "reports.alerts.kind.follow.other": "follows",
  "reports.alerts.kind.member.one": "membro",
  "reports.alerts.kind.member.other": "membros",
  "reports.alerts.kind.raid.one": "raid",
  "reports.alerts.kind.raid.other": "raids",
  "reports.alerts.kind.resub.one": "resub",
  "reports.alerts.kind.resub.other": "resubs",
  "reports.alerts.kind.sub.one": "inscrição",
  "reports.alerts.kind.sub.other": "inscrições",
  "reports.alerts.kind.subgift.one": "gift",
  "reports.alerts.kind.subgift.other": "gifts",
  "reports.alerts.kind.superchat.one": "super chat",
  "reports.alerts.kind.superchat.other": "super chats",
  "reports.alerts.kind.charity.one": "doação pra caridade",
  "reports.alerts.kind.charity.other": "doações pra caridade",
  "reports.alerts.kind.gift.one": "presente",
  "reports.alerts.kind.gift.other": "presentes",
  "reports.alerts.kind.kicks.one": "envio de KICKs",
  "reports.alerts.kind.kicks.other": "envios de KICKs",
  "reports.alerts.kind.reward.one": "resgate",
  "reports.alerts.kind.reward.other": "resgates",
  "reports.alerts.kind.streak.one": "sequência",
  "reports.alerts.kind.streak.other": "sequências",
  "reports.alerts.kind.upgrade.one": "continuação de presente",
  "reports.alerts.kind.upgrade.other": "continuações de presente",
  "reports.alerts.title": "Alertas da live",
  "reports.alerts.topRaid": "🚀 Maior raid: {user} (+{n})",
  "reports.bitrate.title": "Bitrate por plataforma (Mbps)",
  "reports.channel.avg": "méd",
  "reports.channel.peak": "pico",
  "reports.channel.share": "{pct}% da audiência",
  "reports.channels.followersNote":
    "💜 Seguidores vêm do contador da própria plataforma, então é o número líquido: quem deixou de seguir durante a live subtrai. Pode não bater com a contagem de alertas do Streamlabs/StreamElements.",
  "reports.channels.oldChatNote":
    "💬 Esta live é anterior à contagem de chat por canal — só o total dela aparece. Nas próximas, o chat também vem repartido.",
  "reports.channels.title": "Audiência por canal",
  "reports.channels.unattributed":
    "{n} alerta(s) sem canal identificado (vindos de Streamlabs/StreamElements, que não dizem de qual canal vieram).",
  "reports.chart.allChannels": "Somando os canais:",
  "reports.chat.series": "msgs/min",
  "reports.chat.summary": "Total {total} · pico {peak}/min · média {avg}/min",
  "reports.chat.title": "Atividade do chat (msgs/min)",
  "reports.clips.action": "Exportar clipes MP4",
  "reports.clips.action.hint":
    "Recorta todos os momentos escolhidos da gravação de uma vez em uma pasta",
  "reports.clips.cancel": "Cancelar lote",
  "reports.clips.cancelling": "Cancelando…",
  "reports.clips.exportMore": "Exportar outro lote",
  "reports.clips.format.copy.desc":
    "Cópia instantânea, sem perda de qualidade e quase zero CPU.",
  "reports.clips.format.copy.title": "16:9 Original",
  "reports.clips.format.label": "Formato de saída",
  "reports.clips.format.vertical.desc":
    "Recorte vertical pronto pra Shorts, TikTok e Reels usando GPU quando disponível.",
  "reports.clips.format.vertical.splitDesc":
    "Aplica seu enquadramento Câmera + Gameplay pronto pra Shorts, TikTok e Reels.",
  "reports.clips.format.vertical.title": "9:16 Vertical",
  "reports.clips.liveBlocked":
    "Espere a live terminar pra gerar clipes 9:16 — no ar só o corte rápido 16:9 está liberado.",
  "reports.clips.modal.subtitle":
    "Escolha os momentos, a janela de corte e o formato — salvo tudo numerado numa única pasta.",
  "reports.clips.modal.title": "Exportar clipes MP4",
  "reports.clips.openFolder": "Abrir pasta dos clipes",
  "reports.clips.progress.working":
    "{done} de {total} concluídos · {active} em andamento · {failed} com falha",
  "reports.clips.result.cancelled.one": "1 clipe salvo antes de cancelar.",
  "reports.clips.result.cancelled.other":
    "{count} clipes salvos antes de cancelar.",
  "reports.clips.result.done.one": "1 clipe MP4 salvo na pasta escolhida.",
  "reports.clips.result.done.other":
    "{count} clipes MP4 salvos na pasta escolhida.",
  "reports.clips.result.partial":
    "{saved} salvo(s), mas {failed} falhou ao recortar.",
  "reports.clips.select.all": "Todos",
  "reports.clips.select.heading": "Momentos ({selected} de {total})",
  "reports.clips.select.markers": "Só marcadores",
  "reports.clips.select.none": "Nenhum",
  "reports.clips.select.suggestions": "Só sugestões",
  "reports.clips.select.noReaction":
    "Sem reação forte do chat. Escolha um evento se quiser recortá-lo.",
  "reports.clips.start": "Escolher pasta e exportar",
  "reports.clips.summary.count.one": "1 clipe pronto pra cortar",
  "reports.clips.summary.count.other": "{count} clipes prontos pra cortar",
  "reports.clips.summary.empty": "Marque pelo menos um momento acima.",
  "reports.clips.summary.estimate":
    "Total {dur} · saída estimada ~{mb} MB · espaço necessário {free} MB",
  "reports.clips.summary.merged.one": "1 momento próximo unido",
  "reports.clips.summary.merged.other": "{count} momentos próximos unidos",
  "reports.clips.window.label": "Janela em volta do momento",
  "reports.clips.window.option": "{pre}s antes + {post}s depois",
  "reports.copyTime": "Copiar tempo",
  "reports.copyTime.done": "Copiei o tempo.",
  "reports.csv.history.avgAudience": "media_audiencia",
  "reports.csv.history.bits": "bits",
  "reports.csv.history.chatMessages": "mensagens_chat",
  "reports.csv.history.date": "data",
  "reports.csv.history.durationMin": "duracao_min",
  "reports.csv.history.followersGained": "seguidores_ganhos",
  "reports.csv.history.mode": "modo",
  "reports.csv.history.peakAudience": "pico_audiencia",
  "reports.csv.history.platforms": "plataformas",
  "reports.csv.history.problemWindows": "trechos_com_problema",
  "reports.csv.history.raidViewers": "viewers_de_raid",
  "reports.csv.history.raids": "raids",
  "reports.csv.history.start": "inicio",
  "reports.csv.history.subs": "inscricoes",
  "reports.csv.history.verdict": "veredito",
  "reports.csv.moments.label": "descricao",
  "reports.csv.moments.liveTime": "tempo_na_live",
  "reports.csv.moments.recordingTime": "tempo_na_gravacao",
  "reports.csv.moments.type": "tipo",
  "reports.csv.series.bitrateKbpsFor": "bitrate_kbps_{target}",
  "reports.csv.series.chatPerMin": "chat_por_min",
  "reports.csv.series.chatPerMinFor": "chat_por_min_{source}",
  "reports.csv.series.clock": "horario",
  "reports.csv.series.cpuPct": "cpu_pct",
  "reports.csv.series.droppedFor": "quedas_{target}",
  "reports.csv.series.gpuPct": "gpu_pct",
  "reports.csv.series.memoryPct": "memoria_pct",
  "reports.csv.series.obsCongestionPct": "obs_congestao_pct",
  "reports.csv.series.obsRenderMs": "obs_render_ms",
  "reports.csv.series.relTimeS": "tempo_rel_s",
  "reports.csv.series.stateFor": "estado_{target}",
  "reports.csv.series.watchingLastKnownFor":
    "assistindo_ultimo_conhecido_{source}",
  "reports.delta.pct": "{pct}% vs última live",
  "reports.delta.same": "igual à última live",
  "reports.detail.back": "Voltar",
  "reports.detail.delete": "Excluir",
  "reports.detail.delete.confirm": "Excluir mesmo?",
  "reports.detail.delete.error":
    "Não consegui excluir o relatório — o arquivo continua na pasta. Tenta de novo ou abre a pasta e apaga na mão.",
  "reports.detail.deleted": "Excluí o relatório.",
  "reports.detail.download": "Baixar",
  "reports.detail.error.title": "Não consegui abrir esta live",
  "reports.detail.error.read":
    "Não consegui ler este relatório — o arquivo pode estar corrompido.",
  "reports.detail.heading": "Live de {date}",
  "reports.detail.loading": "Carregando relatório",
  "reports.detail.mode": "modo {mode}",
  "reports.detail.recap": "Montar recap",
  "reports.download.anon.desc":
    "Troca quem apareceu por “alguém”. Use ao mandar pra patrocinador ou agência — os números continuam todos lá.",
  "reports.download.anon.title": "Sem nomes de espectadores",
  "reports.download.csv.desc":
    "A live inteira, uma linha a cada ~2s, pronta pro Excel.",
  "reports.download.csv.label": "Planilha (CSV)",
  "reports.download.error": "Não consegui salvar o relatório: {err}",
  "reports.download.html.desc":
    "Abre em qualquer navegador, offline. Pra virar PDF: abra e use Imprimir → Salvar como PDF.",
  "reports.download.html.label": "Página (HTML)",
  "reports.download.json.desc":
    "O relatório já analisado, pra plugar em ferramenta própria.",
  "reports.download.json.label": "Dados (JSON)",
  "reports.download.modal.name": "Baixar relatório",
  "reports.download.saved": "Salvei o relatório.",
  "reports.file.history": "corneta-historico",
  "reports.file.live": "corneta-live",
  "reports.file.momentsSuffix": "-momentos",
  "reports.file.seriesSuffix": "-serie",
  "reports.dur.hours": "{h}h{m}",
  "reports.dur.minutes": "{m}min",
  "reports.events.title": "Eventos",
  "reports.error.retry": "Tentar novamente",
  "reports.highlights.chartHint":
    "As marcas no gráfico correspondem aos momentos abaixo.",
  "reports.highlights.note":
    "Os tempos contam do início da live. A prévia começa até 30 s antes da reação do chat. Raids, alertas e audiência ficam para escolha manual.",
  "reports.highlights.more.one": "Ver mais 1 momento",
  "reports.highlights.more.other": "Ver mais {count} momentos",
  "reports.highlights.title": "Reações e eventos da live",
  "reports.history.busy": "Montando…",
  "reports.history.button": "Exportar histórico (CSV)",
  "reports.history.error.none":
    "Não consegui ler nenhuma live — use o Abrir pasta pra conferir os arquivos.",
  "reports.history.error.save": "Não consegui exportar o histórico: {err}",
  "reports.history.ok.all": "{n} live(s) na planilha",
  "reports.history.ok.some":
    "{n} live(s) exportadas — {bad} ilegível(is) ficaram de fora",
  "reports.html.docTitle": "{title} — Corneta",
  "reports.html.followersNote":
    "Seguidores vêm do contador da plataforma: é o número líquido (quem deixou de seguir subtrai).",
  "reports.html.footer":
    "Gerado pela Corneta em {date} · multistream que roda no seu PC",
  "reports.html.highlights.note":
    "Os tempos contam do início da live — use pra achar o trecho na gravação.",
  "reports.html.highlights.title": "Momentos de destaque",
  "reports.html.table.channel": "Canal",
  "reports.html.table.chat": "Chat",
  "reports.html.table.followers": "Seguidores",
  "reports.html.table.share": "Fatia",
  "reports.html.tag": "Corneta · relatório da live",
  "reports.html.viewers.title": "Audiência ao vivo",
  "reports.list.empty.body":
    "Quando a live encerra, monto o relatório dela aqui.",
  "reports.list.empty.title": "Nenhuma live ainda",
  "reports.list.error.body":
    "A pasta de relatórios não respondeu. Seus arquivos continuam no PC.",
  "reports.list.error.title": "Não consegui carregar suas lives",
  "reports.list.archive": "Lives anteriores",
  "reports.list.archiveCount.one": "Mais 1 live no arquivo",
  "reports.list.archiveCount.other": "Mais {count} lives no arquivo",
  "reports.list.kicker": "Depois da live",
  "reports.list.latest": "Última live",
  "reports.list.noData":
    "Sem números nessa live — abre pra ver o que ficou registrado.",
  "reports.list.openStory": "Abrir a história da live",
  "reports.list.openFolder": "Abrir pasta",
  "reports.list.result": "Resumo",
  "reports.list.subtitle":
    "Reveja cada live: onde a galera chegou, onde ela saiu e em que minuto a transmissão engasgou.",
  "reports.list.title": "Suas lives",
  "reports.machine.dangerLine": "zona de perigo",
  "reports.machine.memory": "Memória",
  "reports.machine.title": "Carga da máquina (%)",
  "reports.marker.error": "● erro",
  "reports.marker.noSignal": "● sem sinal do OBS",
  "reports.marker.reconnect": "● reconexão",
  "reports.mode.hybrid": "Esperto",
  "reports.mode.passthrough": "Na lata",
  "reports.mode.perPlatform": "Caprichado",
  "reports.moments.chapters.action": "Copiar capítulos do YouTube",
  "reports.moments.chapters.copied":
    "Copiei {count} capítulos — é só colar na descrição do vídeo.",
  "reports.moments.chapters.copyError":
    "Não consegui copiar os capítulos. Tenta de novo.",
  "reports.moments.chapters.hint":
    "Lista pronta pra colar na descrição do vídeo no YouTube",
  "reports.moments.chapters.markMore":
    "Dá pra marcar mais momentos no replay, aqui em cima.",
  "reports.moments.chapters.opening": "Início",
  "reports.moments.chapters.tooFew":
    "O YouTube só mostra capítulos a partir de 3, com 10s ou mais cada — estes momentos não fecham a conta.",
  "reports.moments.csv.action": "Baixar planilha (CSV)",
  "reports.moments.csv.hint":
    "Uma linha por momento, com tempo, tipo e descrição",
  "reports.moments.edl.action": "Baixar pro editor (EDL)",
  "reports.moments.edl.filter": "Lista de edição (EDL)",
  "reports.moments.edl.hint":
    "Os momentos viram marcadores no editor de vídeo, como o DaVinci Resolve",
  "reports.moments.export.base.files":
    "Na exportação, os tempos contam do começo da gravação, com os {n} arquivos dela em sequência.",
  "reports.moments.export.base.live":
    "Esta live não tem gravação, então a exportação conta os tempos do início da transmissão — pra achar no VOD da plataforma.",
  "reports.moments.export.base.recording":
    "Na exportação, os tempos contam do começo da gravação, do jeito que o vídeo abre no editor.",
  "reports.moments.export.highlights.one": "1 destaque",
  "reports.moments.export.highlights.other": "{count} destaques",
  "reports.moments.export.markers.one": "1 marcador",
  "reports.moments.export.markers.other": "{count} marcadores",
  "reports.moments.export.outside.one":
    "1 momento caiu fora da gravação e não entra na exportação.",
  "reports.moments.export.outside.other":
    "{count} momentos caíram fora da gravação e não entram na exportação.",
  "reports.moments.export.title": "Exportar momentos",
  "reports.moments.kind.alert": "alerta",
  "reports.moments.kind.chat": "chat",
  "reports.moments.kind.marker": "marcador",
  "reports.moments.kind.raid": "raid",
  "reports.moments.kind.viewers": "audiência",
  "reports.moments.saveError": "Não consegui salvar os momentos: {err}",
  "reports.moments.saved": "Salvei os momentos.",
  "reports.obs.series": "Render lag",
  "reports.obs.title": "OBS — atraso pra montar o quadro (ms)",
  "reports.perTarget.avgBitrate": "~{mbps} Mbps méd.",
  "reports.perTarget.dropped": "{n} quadros perdidos",
  "reports.perTarget.reconnects": "{n} reconex.",
  "reports.perTarget.title": "Envio por plataforma",
  "reports.recap.copied":
    "Copiei a imagem — cola no WhatsApp/Discord/Twitter 📋",
  "reports.recap.copy": "Copiar imagem",
  "reports.recap.download": "Baixar PNG",
  "reports.recap.duration": "{duration} ao vivo",
  "reports.recap.error.canvas": "Não consegui desenhar o recap nesta máquina.",
  "reports.recap.error.copy": "Não consegui copiar; use o Baixar PNG",
  "reports.recap.error.download": "Não consegui baixar o recap: {err}",
  "reports.recap.error.draw": "Não consegui desenhar o recap: {err}",
  "reports.recap.footer": "transmitido com Corneta — multistream num app só",
  "reports.recap.modal.close": "Fechar recap",
  "reports.recap.modal.description":
    "Uma prévia vertical da live, pronta para copiar ou baixar.",
  "reports.recap.modal.format": "PNG · {width} × {height}",
  "reports.recap.modal.heading": "Recap pra postar",
  "reports.recap.modal.hint": "Revise a imagem inteira antes de compartilhar.",
  "reports.recap.modal.name": "Recap da live",
  "reports.recap.modal.ready": "Tudo cabe na prévia",
  "reports.recap.png": "Imagem (PNG)",
  "reports.recap.previewAria": "Prévia do recap da live",
  "reports.recap.saved": "Salvei a imagem.",
  "reports.recap.stat.avg": "média",
  "reports.recap.stat.bits": "bits",
  "reports.recap.stat.messages": "mensagens",
  "reports.recap.stat.newFollowers": "novos seguidores",
  "reports.recap.stat.onAir": "tempo no ar",
  "reports.recap.stat.peakViewers": "pico de audiência",
  "reports.recap.stat.raids": "raids",
  "reports.recap.stat.subs": "inscrições",
  "reports.recap.title": "Live de {date}",
  "reports.row.chat.title": "Mensagens no chat",
  "reports.row.clean": "limpa",
  "reports.row.clean.title": "Transmissão limpa",
  "reports.row.hasVideo": "gravada",
  "reports.row.hasVideo.title":
    "Esta live tem gravação — dá pra assistir junto com os gráficos",
  "reports.row.onAir": "{dur} no ar",
  "reports.row.peakViewers.title": "Pico de audiência",
  "reports.row.problems.one": "1 perrengue",
  "reports.row.problems.other": "{count} perrengues",
  "reports.row.problems.title": "Trechos com problema — abra pra ver",
  "reports.split.byChannel": "Por canal",
  "reports.split.total": "Total",
  "reports.stat.avg": "Média",
  "reports.stat.bits": "Bits",
  "reports.stat.followersNet": "Seguidores (líquido)",
  "reports.stat.maxCpu": "CPU máx.",
  "reports.stat.messages": "Mensagens",
  "reports.stat.newFollowers": "Novos seguidores",
  "reports.stat.peakViewers": "Pico de viewers",
  "reports.stat.raids": "Raids",
  "reports.stat.subs": "Inscrições",
  "reports.story.community.desc":
    "Chat, alertas e canais mostram onde a conversa ganhou força.",
  "reports.story.community.title": "A galera entrou na história",
  "reports.story.noEngagement":
    "Não registrei viewers, seguidores nem chat nesta live.",
  "reports.story.portrait.detail.chat":
    "Foram {duration} no ar, com a conversa marcando o ritmo da transmissão.",
  "reports.story.portrait.detail.duration":
    "A transmissão passou por {channels}.",
  "reports.story.portrait.detail.viewers":
    "Foram {duration} no ar, com média de audiência de {avg}.",
  "reports.story.portrait.detail.viewersChat":
    "Foram {duration} no ar, com média de audiência de {avg} e {messages} mensagens no chat.",
  "reports.story.portrait.title.chat.one": "1 mensagem deu o ritmo da live",
  "reports.story.portrait.title.chat.other":
    "{messages} mensagens deram o ritmo da live",
  "reports.story.portrait.title.duration": "{duration} ao vivo",
  "reports.story.portrait.title.viewers.one":
    "1 pessoa no melhor momento da live",
  "reports.story.portrait.title.viewers.other":
    "{peak} pessoas no melhor momento da live",
  "reports.story.replay.desc":
    "Clica num momento ou num ponto do gráfico e o vídeo pula pra lá.",
  "reports.story.replay.deletedBody":
    "O relatório continua aqui — só o vídeo foi embora.",
  "reports.story.replay.deletedTitle": "Você apagou a gravação desta live",
  "reports.story.replay.emptyBody":
    "Comecei a gravar, mas o arquivo ficou vazio. O resto do relatório tá logo abaixo.",
  "reports.story.replay.emptyDesc":
    "A gravação ficou vazia — o relatório segue sem o vídeo.",
  "reports.story.replay.emptyTitle": "A gravação não chegou a começar",
  "reports.story.replay.missingBody":
    "A gravação vem desligada. Liga em Configurações → Geral → Gravar a live e a próxima live já aparece aqui pra rever. Enquanto isso, a audiência, os destaques e o chat continuam logo abaixo.",
  "reports.story.replay.missingDesc":
    "Não há vídeo desta vez, então a história continua pelos sinais que a live deixou.",
  "reports.story.replay.missingTitle": "Esta live não foi gravada",
  "reports.story.replay.title": "A live, de novo",
  "reports.story.replay.turnOn": "Ligar a gravação",
  "reports.story.technical.clean": "Tudo em ordem",
  "reports.story.technical.desc":
    "Saúde do sinal, carga da máquina, possíveis causas e o registro de eventos ficam guardados aqui.",
  "reports.story.technical.review": "Tem nota técnica",
  "reports.story.technical.title": "Bastidores técnicos",
  "reports.story.timeline.desc":
    "A curva de audiência e os momentos marcantes mostram onde a transmissão mudou de ritmo.",
  "reports.story.timeline.title": "Como a live se desenrolou",
  "reports.story.verdict": "Em uma frase",
  "reports.technical.incidents.desc":
    "A Corneta cruza o que atrasou com o que estava pesado naquele instante. Abra só o que quiser investigar.",
  "reports.technical.incidents.confidence.high": "Causa provável",
  "reports.technical.incidents.confidence.low": "Pista, ainda sem confirmação",
  "reports.technical.incidents.confidence.medium": "Possível causa",
  "reports.technical.incidents.distribution":
    "Distribuição de {count} ocorrências ao longo da live",
  "reports.technical.incidents.groups":
    "Resumo por causa · total de pontos: {count}",
  "reports.technical.incidents.impact": "Impacto",
  "reports.technical.incidents.impact.allTargets": "todas as plataformas",
  "reports.technical.incidents.impact.from": "a partir de {time}",
  "reports.technical.incidents.confirm": "Como confirmar",
  "reports.technical.incidents.individual": "Ocorrências individuais",
  "reports.technical.incidents.longest": "Trechos mais longos",
  "reports.technical.incidents.next": "Pra próxima live",
  "reports.technical.pagination": "Páginas dos detalhes técnicos",
  "reports.technical.pagePrevious": "Anterior",
  "reports.technical.pageNext": "Próxima",
  "reports.technical.pageCount": "{page} de {pages}",
  "reports.technical.incidents.occurrences.one": "1 trecho",
  "reports.technical.incidents.occurrences.other": "{count} trechos",
  "reports.technical.incidents.signalsMore": "mais {count} evidências",
  "reports.technical.incidents.title": "Pontos técnicos, agrupados",
  "reports.technical.incidents.total": "{duration} somados",
  "reports.technical.incidents.why": "Por que eu acho isso",
  "reports.technical.showAll": "Ver todos ({count})",
  "reports.technical.showLess": "Mostrar menos",
  "reports.technical.tabs.events": "Registro",
  "reports.technical.tabs.label": "Escolha o detalhe técnico",
  "reports.technical.tabs.machine": "Máquina",
  "reports.technical.tabs.obs": "OBS",
  "reports.technical.tabs.platforms": "Plataformas",
  "reports.technical.tabs.signal": "Transmissão",
  "reports.trends.chart.aria":
    "Evolução da audiência média e do pico nas últimas lives",
  "reports.trends.chart.avg": "Audiência média",
  "reports.trends.chart.heading": "Audiência live a live",
  "reports.trends.chart.hint":
    "Clique num ponto (ou use as setas e Enter) pra abrir a live",
  "reports.trends.chart.peak": "Pico",
  "reports.trends.loadingMore": "carregando histórico…",
  "reports.trends.stat.airtime": "Tempo no ar",
  "reports.trends.stat.avgDuration": "Média de {avg} por live",
  "reports.trends.stat.avgViewers": "Audiência média",
  "reports.trends.stat.bestPeak": "Maior pico",
  "reports.trends.stat.cadence": "Média {avg} · ~{rate} lives/sem",
  "reports.trends.stat.chat": "Conversa",
  "reports.trends.stat.chatRate": "{rate}/min",
  "reports.trends.stat.chatTotal.one": "1 mensagem",
  "reports.trends.stat.chatTotal.other": "{count} mensagens",
  "reports.trends.stat.deltaHint":
    "Comparação com a janela imediatamente anterior de lives com leitura de público",
  "reports.trends.stat.markers.one": "1 momento marcado",
  "reports.trends.stat.markers.other": "{count} momentos marcados",
  "reports.trends.stat.markersOnly.one": "1 momento",
  "reports.trends.stat.markersOnly.other": "{count} momentos",
  "reports.trends.stat.measuredAll": "Em todas as {n} lives do recorte",
  "reports.trends.stat.measuredShare":
    "Em {measured} de {total} lives com leitura de público",
  "reports.trends.stat.noAudience": "Sem leitura de público nesse recorte",
  "reports.trends.stat.noChat": "Sem mensagens registradas nesse recorte",
  "reports.trends.subtitle.one": "Resumo de 1 live recente",
  "reports.trends.subtitle.other": "Resumo das últimas {count} lives",
  "reports.trends.title": "Seu ritmo nas últimas lives",
  "reports.trends.window.all": "Todas",
  "reports.trends.window.label": "Recorte de lives",
  "reports.trends.window.last": "Últimas {n}",
  "reports.viewers.peak": "Pico",
  "reports.viewers.raidsLegend": "● raids",
  "reports.viewers.series": "Assistindo",
  "reports.viewers.startEnd": "Começo {start} → fim {end}",
  "reports.viewers.title": "Audiência ao vivo (quanto da galera ficou)",
  "reports.windows.note": "Copie o tempo do trecho e ache ele no VOD.",
  "reports.windows.title": "Pontos técnicos para revisar",
  "reports.clips.timeline.label": "Mapa dos cortes na gravação ({dur})",
  "reports.clips.timeline.merged": "Momentos unidos",
  "reports.clips.timeline.single": "Clipe simples",
  "reports.list.deltaHint":
    "Audiência média desta live comparada à média das últimas lives",
  "reports.list.moments.one": "1 momento",
  "reports.list.moments.other": "{count} momentos",
  "reports.list.search": "Buscar por canal, data ou modo",
  "reports.list.noMatches": "Nenhuma live encontrada",
} as const;
