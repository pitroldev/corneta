// Desktop pt-BR dictionary and Dict type source. Follow docs/VOICE-AND-TONE.md before changing copy.

export const pt = {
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
  "analysis.highlight.chatSpike": "Chat explodiu ({rate}/min)",
  "analysis.highlight.raid": "Raid de {user} (+{n})",
  "analysis.highlight.subgift": "{user} presenteou {n} subs",
  "analysis.highlight.superchat": "Super chat gordo de {user}",
  "analysis.highlight.viewerJump": "+{delta} assistindo de uma vez",
  "analysis.parse.alert.userFallback": "alguém",
  "analysis.parse.marker.labelFallback": "Momento",
  "analysis.recap.bestMoment": "Melhor momento",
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

  // This copy appears on air to viewers, not only in the app.
  "brb.slate.subtitle": "já já tô de volta — segura a corneta 📣",
  "brb.slate.title": "JÁ VOLTO",

  "chat.account.brokerError":
    "Login oficial da Corneta fora do ar: {error}. Dá pra entrar com credenciais próprias nas opções avançadas.",
  "chat.account.byok.hide": "ocultar opções avançadas",
  "chat.account.byok.show": "usar credenciais próprias",
  "chat.account.desktopOnly": "Disponível no app instalado.",
  "chat.account.footer":
    "Sem entrar, a Corneta lê o chat mas não manda mensagem nem aplica timeout.",
  "chat.account.kick.forgot.toast": "Esqueci suas credenciais da Kick",
  "chat.account.kick.official.toast": "Login oficial da Kick de volta",
  "chat.account.kick.ownCreds.toast": "Usando suas credenciais da Kick 🔒",
  "chat.account.needChannel":
    "Adicione um canal da **Twitch**, **YouTube** ou **Kick** na aba Canais pra logar.",
  "chat.account.privacy.link": "Política de Privacidade",
  "chat.account.privacy.text":
    "A Corneta usa sua conta só pro que tá na {link}. Dá pra desconectar quando quiser.",
  "chat.account.youtube.forgot.toast": "Esqueci suas credenciais do YouTube",
  "chat.account.youtube.official.toast": "Login oficial do YouTube de volta",
  "chat.account.youtube.ownCreds.toast":
    "Usando suas credenciais do YouTube 🔒",
  "chat.action.configure": "Configurar",
  "chat.action.connect": "Conectar",
  "chat.action.connect.needChannel": "Adicione um canal primeiro",
  "chat.action.disconnect": "Desconectar",
  "chat.action.popout": "Janela flutuante",
  "chat.action.popout.title":
    "Uma janelinha do chat que fica por cima de tudo.",
  "chat.action.reconnect": "Reconectar",
  "chat.action.reconnect.title": "Religa as fontes que caíram.",
  "chat.alerts.button": "Alertas",
  "chat.alerts.button.count": "Alertas ({n})",
  "chat.alerts.clear.confirmLabel": "Limpar?",
  "chat.alerts.clear.confirmTitle": "Clique pra confirmar",
  "chat.alerts.clear.title": "Limpar alertas",
  "chat.alerts.newPulse": "Chegou alerta novo!",
  "chat.alerts.sourceDown":
    "{source} caiu — confere o token em Configurar → Fontes de alerta",
  "chat.alertsrc.add": "Adicionar fonte",
  "chat.alertsrc.collapse": "Recolher fonte",
  "chat.alertsrc.empty":
    "Nenhuma fonte de alerta. Adicione **Streamlabs** ou **StreamElements** pra ver doações.",
  "chat.alertsrc.expand": "Expandir fonte",
  "chat.alertsrc.hint.streamelements":
    'StreamElements → seu perfil → Channels → "Show secrets" → JWT Token. ⚠️ Expira a cada ~2 semanas — é só colar de novo.',
  "chat.alertsrc.hint.streamlabs":
    'Streamlabs → Account Settings → API Settings → "Your Socket API Token". Pega doações, follows, subs e bits.',
  "chat.alertsrc.lede":
    "Cole o token do **Streamlabs** ou **StreamElements** — as doações caem no feed de Alertas.",
  "chat.alertsrc.noToken": "sem token",
  "chat.alertsrc.remove": "Remover fonte",
  "chat.alertsrc.replace": "Trocar",
  "chat.alertsrc.section": "Fontes de alerta",
  "chat.alertsrc.status.dropped": "caiu",
  "chat.alertsrc.status.error": "erro",
  "chat.alertsrc.status.invalidToken": "token inválido",
  "chat.alertsrc.status.live": "no ar",
  "chat.alertsrc.tokenSaved": "token salvo",
  "chat.alertsrc.tokenStored.chip": "Token no cofre",
  "chat.alertsrc.tokenStored.toast": "Guardei o token no cofre 🔒",
  "chat.autoconnect.hint": "Sem clicar em Conectar toda live.",
  "chat.autoconnect.label": "Conectar o chat sozinho quando eu entrar no ar",
  "chat.byok.forget": "esquecer minhas credenciais",
  "chat.byok.officialDown":
    "(o oficial não respondeu na última checagem — suas credenciais ficam salvas de qualquer jeito)",
  "chat.byok.useOfficial": "Voltar pro login oficial da Corneta",
  "chat.byok.useSaved": "Usar as credenciais que já salvei",
  "chat.channels.add": "Adicionar canal",
  "chat.channels.empty":
    "Nenhum canal ainda. Adicione um da **Twitch**, **Kick**, **YouTube** ou **Cinefy (experimental)** — pode repetir a mesma (ex.: 2 Twitches).",
  "chat.channels.fromAccounts": "Das suas contas conectadas",
  "chat.channels.fromAccounts.add": "Adicionar o chat",
  "chat.channels.section": "Canais",
  "chat.channels.which": "De qual?",
  "chat.clear": "Limpar",
  "chat.clear.confirm": "Limpar mesmo?",
  "chat.common.cancel": "Cancelar",
  "chat.common.copied": "Copiado",
  "chat.common.copy": "Copiar",
  "chat.common.paste": "Colar",
  "chat.common.removeConfirm": "Remover mesmo?",
  "chat.common.save": "Salvar",
  "chat.common.test": "Testar",
  "chat.common.testing": "Testando…",
  "chat.config.tab.account": "Conta",
  "chat.config.tab.alerts": "Alertas",
  "chat.config.tab.channels": "Canais",
  "chat.config.tab.display": "Exibição",
  "chat.config.tab.overlays": "Overlays",
  "chat.config.title": "Configurar o chat",
  "chat.display.alertFontSize": "Tamanho da fonte dos alertas",
  "chat.display.badges": "Badges",
  "chat.display.badges.hint": "selos de sub/mod/VIP",
  "chat.display.chatFontSize": "Tamanho da fonte do chat",
  "chat.display.emotes": "Emotes",
  "chat.display.emotes.hint": "figurinhas no lugar do :código:",
  "chat.display.platform": "Plataforma",
  "chat.display.platform.hint": "de qual plataforma veio",
  "chat.display.section": "O que mostrar no feed",
  "chat.display.source": "Canal",
  "chat.display.source.hint": "útil com 2+ canais na mesma plataforma",
  "chat.display.timestamps": "Horário",
  "chat.display.timestamps.hint": "hora da mensagem",
  "chat.display.viewers": "Quem assiste",
  "chat.display.viewers.hint": "contador de espectadores",
  "chat.error.connect": "Não consegui conectar o chat — confira os canais.",
  "chat.alerts.empty":
    "Inscrições, gifts, bits, raids e super chats de todas as plataformas aparecem aqui.",
  "chat.alerts.detail.bits": "{n} bits",
  "chat.alerts.detail.months.one": "1 mês",
  "chat.alerts.detail.months.other": "{count} meses",
  "chat.alerts.detail.raidViewers": "{n} viewers",
  "chat.alerts.detail.subs.one": "1 sub",
  "chat.alerts.detail.subs.other": "{count} subs",
  "chat.alerts.detail.jewels": "{n} Jewels",
  "chat.alerts.detail.kicks": "{n} KICKs",
  "chat.alerts.detail.streak.one": "1 live seguida",
  "chat.alerts.detail.streak.other": "{count} lives seguidas",
  "chat.alerts.verb.bits": "mandou bits",
  "chat.alerts.verb.follow": "seguiu",
  "chat.alerts.verb.member": "virou membro",
  "chat.alerts.verb.raid": "trouxe um raid",
  "chat.alerts.verb.resub": "renovou a inscrição",
  "chat.alerts.verb.sub": "se inscreveu",
  "chat.alerts.verb.subgift": "presenteou",
  "chat.alerts.verb.superchat": "mandou um Super Chat",
  "chat.alerts.verb.tip": "doou",
  "chat.alerts.verb.charity": "doou pra caridade",
  "chat.alerts.verb.gift": "mandou um presente",
  "chat.alerts.verb.kicks": "mandou KICKs",
  "chat.alerts.verb.milestone": "chegou a um marco",
  "chat.alerts.verb.payforward": "passou o presente adiante",
  "chat.alerts.verb.reward": "resgatou",
  "chat.alerts.verb.streak": "tá numa sequência",
  "chat.alerts.verb.upgrade": "continuou a inscrição de presente",
  "chat.feed.accounts.connect": "Ligar o chat",
  "chat.feed.accounts.other": "Adicionar outro canal",
  "chat.feed.empty.disconnected.body":
    "Adicione um canal (Twitch, Kick, YouTube ou Cinefy experimental) e clique em Conectar pra puxar o chat.",
  "chat.feed.empty.disconnected.title": "Chat desconectado",
  "chat.feed.empty.filtered.body":
    "Você desligou todas as plataformas. Religa uma ali em cima pra ver o chat de novo.",
  "chat.feed.empty.filtered.title": "Filtro escondeu tudo",
  "chat.feed.empty.waiting.body":
    "Assim que a galera mandar mensagem, aparece aqui.",
  "chat.feed.empty.waiting.title": "Esperando mensagens…",
  "chat.feed.deleted.body": "mensagem apagada",
  "chat.feed.deleted.stamp": "apagada",
  "chat.feed.follow": "Acompanhar chat",
  "chat.feed.highlight.announcement": "Anúncio",
  "chat.feed.highlight.celebration": "Celebração",
  "chat.feed.highlight.effect": "Efeito na mensagem",
  "chat.feed.highlight.error": "Aviso da plataforma",
  "chat.feed.highlight.first": "Primeira mensagem",
  "chat.feed.highlight.highlighted": "Mensagem destacada",
  "chat.feed.highlight.paid": "Mensagem paga",
  "chat.feed.highlight.pinned": "Fixada",
  "chat.feed.highlight.redeemed": "Resgate de pontos",
  "chat.feed.highlight.returning": "Voltou pro chat",
  "chat.feed.hint.accounts":
    "Você já entrou nessas contas. Eu puxo o chat delas e junto tudo aqui.",
  "chat.feed.openLink": "Abrir no navegador: {url}",
  "chat.feed.reply": "respondendo {author}",
  "chat.feed.shared": "Veio do chat compartilhado",
  "chat.modes.emoteOnly": "Só emotes",
  "chat.modes.followersOnly": "Só seguidores",
  "chat.modes.followersOnlyFor": "Seguidores há {n} min",
  "chat.modes.membersOnly": "Só membros",
  "chat.modes.slow": "Modo lento: {n}s",
  "chat.modes.subsOnly": "Só inscritos",
  "chat.modes.uniqueChat": "Sem mensagens repetidas",
  "chat.pin.label": "Fixada",
  "chat.poll.ended": "encerrada",
  "chat.poll.poll": "Enquete",
  "chat.poll.prediction": "Palpite",
  "chat.poll.votes.one": "1 voto",
  "chat.poll.votes.other": "{count} votos",
  "chat.feed.hint.ready":
    "Enquanto não ligar, a Corneta não lê nada do seu chat.",
  "chat.feed.hint.setup":
    "Adicione um canal (Twitch, Kick, YouTube ou Cinefy experimental) e clique em Conectar.",
  "chat.header.subtitle":
    "Twitch, Kick, YouTube e Cinefy experimental no mesmo feed — até 2 Twitches.",
  "chat.header.title": "Chat unificado",
  "chat.highlight.action.clear": "Tirar destaque da tela do OBS",
  "chat.highlight.action.show": "Mostrar mensagem na tela do OBS",
  "chat.highlight.bar.clear": "Tirar da tela",
  "chat.highlight.bar.label": "Na tela do OBS: {author}",
  "chat.kick.creds.openDeveloper": "abrir Developer",
  "chat.kick.creds.redirect":
    "Use o redirect **http://localhost:7395/callback**. O segredo fica só no cofre do sistema.",
  "chat.kick.creds.saved.toast": "Credenciais da Kick no cofre 🔒",
  "chat.login.prompt": "Entre na sua conta pra **enviar** e **moderar**",
  "chat.login.prompt.cta": "Configurar →",
  "chat.loginrow.browser.note":
    "Abri a autorização no navegador — é só confirmar.",
  "chat.loginrow.browser.openAgain": "Abrir de novo",
  "chat.loginrow.device.note":
    "Já copiei o código e abri a página do Google pra você — é só colar e autorizar.",
  "chat.loginrow.device.openPage": "Abrir a página",
  "chat.loginrow.device.step1": "Copie o código",
  "chat.loginrow.device.step2": "Cole na página que eu abri",
  "chat.loginrow.device.step3": "Autorize e pronto — a Corneta entra sozinha.",
  "chat.loginrow.device.title": "Falta 1 passo — autorizar no navegador:",
  "chat.loginrow.device.waitingParens": "(aguardando…)",
  "chat.loginrow.signedIn": "logado",
  "chat.loginrow.signedInAs": "logado como @{login}",
  "chat.loginrow.missingScopes":
    "Este login é de antes das permissões novas. Reconecte para liberar os alertas de seguidor e a chave pela conta.",
  "chat.loginrow.reconnect": "Reconectar",
  "chat.loginrow.signin": "Entrar",
  "chat.loginrow.signout": "Sair",
  "chat.loginrow.signout.unconfirmed":
    "Saí da {label} neste PC. Não consegui confirmar a revogação lá no site — se quiser, remova a Corneta nas conexões da sua conta.",
  "chat.loginrow.unavailable": "indisponível nesta versão",
  "chat.loginrow.waiting": "aguardando…",
  "chat.mod.action.ban": "Banir",
  "chat.mod.action.delete": "Apagar",
  "chat.mod.action.timeout": "Timeout 10 min",
  "chat.mod.banned": "Bani do chat",
  "chat.mod.deleted": "Apaguei a mensagem",
  "chat.mod.kickReconnect":
    "Pra dar timeout e banir na Kick, a Corneta precisa de mais uma permissão.",
  "chat.mod.timeout": "Dei 10 min de timeout",
  "chat.overlay.addToObs": "Adicionar no OBS",
  "chat.overlay.added.toast": "Pus o overlay de {block} no OBS",
  "chat.overlay.aria.alertPosition": "Posição do overlay de alertas",
  "chat.overlay.aria.alertSize": "Tamanho do overlay de alertas",
  "chat.overlay.aria.badges": "Selos",
  "chat.overlay.aria.chatPosition": "Posição do overlay de chat",
  "chat.overlay.aria.fade": "Sumir após",
  "chat.overlay.aria.hideCommands": "Esconder comandos",
  "chat.overlay.aria.highlightDuration": "Tempo do destaque na tela",
  "chat.overlay.aria.highlightPosition": "Posição do destaque de mensagem",
  "chat.overlay.aria.highlightTheme": "Tema do destaque de mensagem",
  "chat.overlay.aria.maxMessages": "Máximo de mensagens",
  "chat.overlay.block.alerts": "Alertas",
  "chat.overlay.block.chat": "Chat",
  "chat.overlay.block.highlight": "Destaque de mensagem",
  "chat.overlay.chatPos.bottom": "Embaixo (sobe)",
  "chat.overlay.chatPos.top": "Em cima (desce)",
  "chat.overlay.fetchError":
    "Overlay ligado, mas não consegui pegar as URLs — tenta de novo.",
  "chat.overlay.highlightDur.15": "15 segundos",
  "chat.overlay.highlightDur.30": "30 segundos",
  "chat.overlay.highlightDur.60": "60 segundos",
  "chat.overlay.highlightDur.manual": "Manual (até você tirar)",
  "chat.overlay.highlightTheme.dark": "Escuro",
  "chat.overlay.highlightTheme.light": "Claro",
  "chat.overlay.lede":
    "Servidor local que joga os **alertas**, o **chat** (com emotes) e o **destaque de mensagem** no OBS. Adicione a URL como **Browser Source** — uma vez só.",
  "chat.overlay.opt.badges": "Selos (mod/sub)",
  "chat.overlay.opt.duration": "Tempo na tela",
  "chat.overlay.opt.fade": "Sumir após (0 = nunca)",
  "chat.overlay.opt.follows": "Mostrar seguidores",
  "chat.overlay.opt.fontSize": "Tamanho da fonte",
  "chat.overlay.opt.hideCommands": "Esconder comandos (!)",
  "chat.overlay.opt.maxMessages": "Máx. de mensagens",
  "chat.overlay.opt.platformIcon": "Ícone da plataforma",
  "chat.overlay.opt.position": "Posição",
  "chat.overlay.opt.size": "Tamanho",
  "chat.overlay.opt.sound": "Som ao aparecer",
  "chat.overlay.opt.theme": "Tema do cartão",
  "chat.overlay.pos.bottom": "Embaixo",
  "chat.overlay.pos.bottomLeft": "Canto inf. esquerdo",
  "chat.overlay.pos.bottomRight": "Canto inf. direito",
  "chat.overlay.pos.center": "No centro",
  "chat.overlay.pos.top": "Em cima",
  "chat.overlay.pos.topLeft": "Canto sup. esquerdo",
  "chat.overlay.pos.topRight": "Canto sup. direito",
  "chat.overlay.reAddNote":
    "Mudou uma opção? Clique **Adicionar no OBS** de novo (ou atualize a URL da fonte lá).",
  "chat.overlay.reopenTab": "Overlay ligado — reabra esta aba pra ver as URLs.",
  "chat.overlay.scale.lg": "Grande",
  "chat.overlay.scale.md": "Médio",
  "chat.overlay.scale.sm": "Pequeno",
  "chat.overlay.section": "Overlays pro OBS",
  "chat.overlay.source.highlight": "Corneta · Destaque",
  "chat.overlay.starting": "Ligando o overlay…",
  "chat.overlay.test.alerts": "Mandei um alerta de teste — olha no OBS 📣",
  "chat.overlay.test.chat": "Mandei uma mensagem de teste — olha no OBS",
  "chat.overlay.test.highlight": "Mandei um destaque de teste — olha no OBS",
  "chat.popout.alertFont": "Fonte dos alertas",
  "chat.popout.alertsFirst": "Alertas antes do chat",
  "chat.popout.bothLayout.arrangement": "Disposição",
  "chat.popout.bothLayout.auto": "Automático",
  "chat.popout.bothLayout.col": "Empilhado",
  "chat.popout.bothLayout.row": "Lado a lado",
  "chat.popout.bothLayout.section": "Layout do “Ambos”",
  "chat.popout.chatFont": "Fonte do chat",
  "chat.popout.clear.chat": "Limpar chat",
  "chat.popout.displaySettings": "Configurar exibição",
  "chat.popout.divider": "Redimensionar chat e alertas",
  "chat.popout.feed.hint.ready": "Clique em Conectar pra puxar o chat.",
  "chat.popout.feed.hint.setup":
    "Configure os canais na janela principal da Corneta e conecte por aqui.",
  "chat.popout.needSetup": "Configure os canais na janela principal da Corneta",
  "chat.popout.openMain": "Abrir a Corneta",
  "chat.popout.tab.alerts": "Alertas",
  "chat.popout.tab.alerts.count": "Alertas {n}",
  "chat.popout.tab.both": "Ambos",
  "chat.popout.tab.chat": "Chat",
  "chat.popout.win.close": "Fechar",
  "chat.popout.win.maximize": "Maximizar",
  "chat.popout.win.minimize": "Minimizar",
  "chat.popout.win.restore": "Restaurar",
  "chat.popout.windowTitle": "Chat da Corneta",
  "chat.reply.action": "Responder",
  "chat.reply.cancel": "Cancelar resposta",
  "chat.reply.to": "Respondendo a {author} em {source}",
  "chat.send.button": "Mandar",
  "chat.send.placeholder": "Manda no chat",
  "chat.send.status.connect": "{label}: conecte o chat pra logar",
  "chat.send.status.invalidToken": "{label}: token de envio inválido",
  "chat.send.status.reconnect": "{label}: reconecte o chat pra logar",
  "chat.send.status.signIn": "{label}: entre no {platform}",
  "chat.send.status.signedIn": "{platform} logado",
  "chat.send.target.aria": "Pra qual plataforma mandar",
  "chat.send.target.all": "Todas",
  "chat.source.collapse": "Recolher canal",
  "chat.source.expand": "Expandir canal",
  "chat.source.hint.kick":
    "O nome que aparece no link: kick.com/SEUNOME. Às vezes a Kick bloqueia a leitura e não conecta.",
  "chat.source.hint.cinefy":
    "O nome no link da Cinefy. Chat e audiência de lives próprias, somente leitura. Players de outras plataformas não entram no total. A integração depende de endpoints não documentados e pode mudar sem aviso.",
  "audience.details": "Audiência por canal",
  "audience.partial": "Total parcial: inclui apenas as audiências disponíveis.",
  "audience.external": "outra plataforma",
  "audience.embeddedCount":
    "Player incorporado ({platform}): {n} espectadores; audiência não somada.",
  "audience.live": "Ao vivo",
  "audience.offline": "Fora do ar",
  "audience.unavailable": "Audiência indisponível — vou consultar de novo.",
  "audience.embedded": "Live incorporada da {platform}; audiência não somada.",
  "audience.embedded.unknown":
    "Live de outra plataforma; audiência não somada.",
  "audience.startedAt": "Início informado: {date}, às {time}",
  "components.connect.cancel": "Cancelar",
  "components.connect.fetching": "Pegando a chave…",
  "components.connect.login": "Entrar {platform}",
  "components.connect.pasteInstead": "ou colar a chave",
  "components.connect.pastePlaceholder": "Cole a chave",
  "components.connect.turningOnAuto": "Ligando o YouTube automático…",
  "components.connect.waitBrowser":
    "Abri o login no navegador — é só autorizar e voltar pra cá.",
  "components.connect.waitCode":
    "Cole este código na página que eu abri e autorize:",
  "components.connect.waiting": "Esperando o login…",
  "components.connect.whereKey": "Onde acho a chave?",
  "components.connect.youtubeReady":
    "YouTube automático ligado: eu crio a transmissão quando você der BORA AO VIVO.",
  "components.drawer.close": "Fechar",
  "components.encoder.byHand.body":
    "Nele eu não consigo configurar nem dar o play. Você cola dois campos uma vez e inicia a transmissão por lá.",
  "components.encoder.byHand.detected":
    "Achei o Streamlabs neste PC e já deixei ele marcado.",
  "components.encoder.byHand.other.done": "Programa apontado à mão",
  "components.encoder.byHand.other.title": "Aponta o seu programa pra Corneta",
  "components.encoder.byHand.streamlabs.done": "Streamlabs apontado à mão",
  "components.encoder.byHand.streamlabs.title":
    "Aponta o Streamlabs pra Corneta",
  "components.encoder.label": "Programa de transmissão",
  "components.encoder.obs.name": "OBS Studio",
  "components.encoder.obs.sub": "configuro e dou o play",
  "components.encoder.other.inSentence": "seu programa",
  "components.encoder.other.label": "Programa",
  "components.encoder.other.name": "Outro programa",
  "components.encoder.other.sub": "XSplit, vMix e outros",
  "components.encoder.streamlabs.name": "Streamlabs",
  "components.encoder.streamlabs.sub": "você cola dois campos",
  "components.obsLights.menu.edit": "Editar",
  "components.obsLights.menu.enable": "Ativar servidor WebSocket",
  "components.obsLights.menu.file": "Arquivo",
  "components.obsLights.menu.tools": "Ferramentas",
  "components.obsLights.menu.view": "Exibir",
  "components.obsLights.menu.websocket": "Configurações do servidor WebSocket",
  "components.obsLights.menu.wizard": "Assistente de configuração automática",
  "components.obsLights.open.checking": "Procurando o OBS neste PC…",
  "components.obsLights.open.closed.body":
    "Abre ele que eu sigo daqui sozinha.",
  "components.obsLights.open.closed.cta": "Abrir o OBS",
  "components.obsLights.open.closed.title": "O OBS tá fechado",
  "components.obsLights.open.failed":
    "Não consegui abrir o OBS. Abre ele pelo menu Iniciar.",
  "components.obsLights.open.missing.body":
    "A Corneta recebe a imagem do OBS. Instala ele e volta aqui, que eu percebo sozinha.",
  "components.obsLights.open.missing.cta": "Baixar o OBS",
  "components.obsLights.open.missing.title": "Não achei o OBS neste PC",
  "components.obsLights.open.ok": "OBS aberto",
  "components.obsLights.pointed.again": "Configurar de novo",
  "components.obsLights.pointed.title": "Transmissão apontada pra Corneta",
  "components.obsLights.pointed.todo.body":
    "Eu mudo três campos no OBS (serviço, servidor e chave) e confiro o vídeo.",
  "components.obsLights.pointed.todo.title":
    "Falta apontar a transmissão pra cá",
  "components.obsLights.pointed.waiting.body": "Eu aponto e confiro o vídeo.",
  "components.obsLights.remote.checking.body": "Conferindo…",
  "components.obsLights.remote.off.body":
    "É por ele que eu aponto a transmissão e dou o play na hora da live. No OBS ele se chama WebSocket e vem desligado de fábrica.",
  "components.obsLights.remote.off.steps":
    "No OBS: **Ferramentas → Configurações do servidor WebSocket** e marque **Ativar servidor WebSocket**. Esta luz acende sozinha.",
  "components.obsLights.remote.off.title":
    "O controle remoto do OBS tá desligado",
  "components.obsLights.remote.ok": "Controle remoto ligado",
  "components.obsLights.remote.password.title":
    "O OBS pediu uma senha que eu não consegui ler",
  "components.obsLights.remote.retry.body":
    "Ele pode estar terminando de abrir. Se continuar assim, um firewall pode estar barrando a porta {port}.",
  "components.obsLights.remote.retry.title": "O OBS ainda não respondeu",
  "components.obsLights.remote.waiting.body": "Confiro assim que o OBS abrir.",
  "components.obsLights.remote.waiting.title": "Controle remoto do OBS",
  "components.obsSetup.connecting.body":
    "Conectando pelo WebSocket do OBS e apontando a transmissão pra cá.",
  "components.obsSetup.connecting.title": "Procurando o OBS…",
  "components.obsSetup.cta": "Configurar o OBS pra mim",
  "components.obsSetup.ok.connected": "Conectei no OBS",
  "components.obsSetup.ok.pointed": "Apontei a transmissão do OBS pra Corneta",
  "components.obsSetup.ok.video": "Vídeo do OBS: {video}",
  "components.obsSetup.ok.videoChecking": "Conferindo o vídeo do OBS…",
  "components.rehearsal.again": "Ensaiar de novo",
  "components.rehearsal.cause.dialog": "O OBS abriu um aviso na tela dele",
  "components.rehearsal.cause.dialog.body":
    "Dá uma olhada na janela do OBS e confirma o que ele pedir. Se o play não foi, clica em Iniciar transmissão.",
  "components.rehearsal.cause.elsewhere":
    "O OBS tá transmitindo pra outro lugar",
  "components.rehearsal.cause.elsewhere.body":
    "A transmissão dele pode não estar mais apontada pra Corneta.",
  "components.rehearsal.cause.elsewhere.cta": "Conferir o OBS",
  "components.rehearsal.frame.alt": "Imagem que chegou do OBS durante o ensaio",
  "components.rehearsal.intro.platforms":
    "Plataformas com modo de teste ou transmissão privada recebem de verdade, sem aparecer pra ninguém.",
  "components.rehearsal.intro.rest":
    "As outras ficam pra primeira live, e eu aviso quais são.",
  "components.rehearsal.intro.signal":
    "Eu dou o play no OBS e confiro se a imagem e o som chegam na Corneta.",
  "components.rehearsal.intro.signal.byHand":
    "Você inicia a transmissão no {app}, e eu confiro se a imagem e o som chegam na Corneta.",
  "components.rehearsal.privateVideo":
    "Ficou um vídeo privado deste ensaio no seu YouTube. Dá pra apagar no YouTube Studio.",
  "components.rehearsal.running": "Ensaio rodando · faltam uns {seconds} s",
  "components.rehearsal.signal.kbps": "Chegando a uns {kbps} kbps.",
  "components.rehearsal.signal.missing": "A imagem do OBS não chegou",
  "components.rehearsal.signal.ok": "Imagem e som do OBS chegando",
  "components.rehearsal.signal.pressPlay": "Dá o play no OBS",
  "components.rehearsal.signal.pressPlay.body":
    "Não consegui apertar por você. Clica em Iniciar transmissão no OBS que eu sigo daqui.",
  "components.rehearsal.signal.pressPlay.byHand":
    "Inicia a transmissão no {app}",
  "components.rehearsal.signal.pressPlay.byHand.body":
    "Clica no botão de entrar ao vivo dele que eu sigo daqui.",
  "components.rehearsal.signal.silent": "A imagem chegou, mas sem som",
  "components.rehearsal.signal.waiting":
    "Dei o play no OBS. Esperando a imagem…",
  "components.rehearsal.start": "Começar o ensaio",
  "components.rehearsal.startFailed": "Não consegui começar o ensaio: {erro}",
  "components.rehearsal.starting": "Ligando o servidor da Corneta…",
  "components.rehearsal.stop": "Parar o ensaio",
  "components.rehearsal.target.failed": "Não recebeu a transmissão.",
  "components.rehearsal.target.pending": "Testando…",
  "components.rehearsal.target.receivedPrivate":
    "Recebeu numa transmissão privada.",
  "components.rehearsal.target.receivedTest":
    "Recebeu em modo de teste. Não aparece no canal.",
  "components.rehearsal.target.refused": "Recusou a chave ou a conta.",
  "components.rehearsal.target.skipped":
    "Não tem modo de teste. Fica pra primeira live.",
  "components.rehearsal.target.skippedNoKey":
    "Ainda sem chave. Conecta a conta ou cola a chave pra ela entrar.",
  "components.rehearsal.target.warned": "Recebeu, mas avisou: {issue}.",
  "components.rehearsal.target.warned.fix":
    "Na live, o botão Corrigir agora resolve em um clique.",
  "components.rehearsal.verdict.cancelled.lead": "Parei tudo e nada foi ao ar.",
  "components.rehearsal.verdict.cancelled.title": "Ensaio interrompido",
  "components.rehearsal.verdict.failed.lead":
    "A imagem do OBS chegou na Corneta, mas uma plataforma não aceitou. Nada apareceu pra ninguém.",
  "components.rehearsal.verdict.failed.title":
    "Quase. Uma plataforma não recebeu.",
  "components.rehearsal.verdict.noSignal.lead":
    "Esperei 15 segundos pela imagem. As plataformas nem foram chamadas: nada foi ao ar.",
  "components.rehearsal.verdict.noSignal.title":
    "Quase. A imagem do OBS não chegou.",
  "components.rehearsal.verdict.notes.lead":
    "O ensaio levou sua imagem até as plataformas. Tem um ajuste anotado abaixo.",
  "components.rehearsal.verdict.notes.title": "Passou, com um ajuste.",
  "components.rehearsal.verdict.passed.lead":
    "O ensaio levou sua imagem até as plataformas, e ninguém viu.",
  "components.rehearsal.verdict.passed.title": "Passou. Pode entrar no ar.",
  "components.rehearsal.verdict.local.title": "Sinal recebido pelo Corneta",
  "components.rehearsal.verdict.local.lead":
    "O ensaio verificou o sinal de entrada. A entrega aos destinos ainda precisa ser confirmada.",
  "components.setup.aria": "Configuração inicial da Corneta",
  "components.setup.cta.back": "Voltar",
  "components.setup.cta.finish": "Ir pro painel",
  "components.setup.cta.later": "Fazer depois",
  "components.setup.cta.next": "Continuar",
  "components.setup.cta.rehearsal": "Continuar pro ensaio",
  "components.setup.cta.start": "Começar",
  "components.setup.deck.alerts.body":
    "Tela preta, mic mudo, raid ou alguém te marcando: um toque resolve.",
  "components.setup.deck.alerts.title": "Avisos que já trazem a solução",
  "components.setup.deck.asked":
    "O celular pediu pra entrar: confira o código e clique em Permitir.",
  "components.setup.deck.cta": "Ligar e parear agora",
  "components.setup.deck.flow.allow": "Permite no PC",
  "components.setup.deck.flow.code": "Confere o código",
  "components.setup.deck.flow.scan": "Escaneia o QR",
  "components.setup.deck.keys.body":
    "Marcar momento, JÁ VOLTO, microfone, cena e cortar segurando.",
  "components.setup.deck.keys.title": "Botões grandes, sem alt-tab",
  "components.setup.deck.kicker": "Bônus · opcional",
  "components.setup.deck.lead":
    "Marque momentos, ligue o JÁ VOLTO e acompanhe o chat sem dar alt-tab no jogo. Sem app e sem conta: o celular fala direto com o PC pelo Wi-Fi de casa.",
  "components.setup.deck.notNow": "Agora não",
  "components.setup.deck.note":
    "Fica desligado até você ligar e só funciona no Wi-Fi de casa. Dá pra fazer depois em Configurações → Geral → Modo deck.",
  "components.setup.deck.paired.body":
    "Quando você entrar no ar, os botões já funcionam. Deixe o celular no mesmo Wi-Fi do PC.",
  "components.setup.deck.paired.more": "Parear outro celular",
  "components.setup.deck.paired.title": "Pareado com {name}!",
  "components.setup.deck.preview":
    "Prévia do deck no celular, com os botões de marcar momento, JÁ VOLTO, microfone, cena e cortar",
  "components.setup.deck.previewBrb": "JÁ VOLTO no ar",
  "components.setup.deck.previewMarked": "Marquei o momento 📍",
  "components.setup.deck.scan": "Aponte a câmera do celular pro QR",
  "components.setup.deck.starting": "Ligando o modo deck…",
  "components.setup.deck.title": "Seu celular vira o painel da live",
  "components.setup.deck.watch.body":
    "Chat de todas as plataformas, espectadores e bitrate, em pé, deitado ou no tablet.",
  "components.setup.deck.watch.title": "Chat e saúde na palma da mão",
  "components.setup.obs.lead":
    "Eu confiro o que falta e resolvo o que der. Você só acompanha as três luzes.",
  "components.setup.obs.lead.byHand":
    "É dele que vem a imagem da live. Você aponta ele pra Corneta uma vez e pronto.",
  "components.setup.obs.title": "Agora o OBS",
  "components.setup.obs.title.other": "Agora o seu programa",
  "components.setup.obs.title.streamlabs": "Agora o Streamlabs",
  "components.setup.platforms.count.one": "{count} pronta",
  "components.setup.platforms.count.other": "{count} prontas",
  "components.setup.platforms.lead":
    "Entre com a sua conta e a Corneta pega a chave de transmissão sozinha. Sem conta à mão? Dá pra colar a chave.",
  "components.setup.platforms.more":
    "TikTok, X ou um RTMP seu ficam em Plataformas → Adicionar.",
  "components.setup.platforms.needOne": "Conecte pelo menos uma",
  "components.setup.platforms.notNow": "Não usar {platform}",
  "components.setup.platforms.ready": "Pronta pra transmitir.",
  "components.setup.platforms.readyAuto":
    "YouTube automático: eu crio a transmissão no BORA AO VIVO.",
  "components.setup.platforms.title": "Onde você faz live?",
  "components.setup.platforms.use": "Usar {platform}",
  "components.setup.privacy.note":
    "Dá pra mudar quando quiser em Configurações.",
  "components.setup.privacy.title": "Sua privacidade",
  "components.setup.rail.net.bad":
    "A live pede uns {mbps} Mbps, mais do que a sua internet sobe.",
  "components.setup.rail.net.measured": "Medi enquanto você conectava.",
  "components.setup.rail.net.ok": "A live usa uns {mbps} Mbps. Cabe com folga.",
  "components.setup.rail.net.title": "{mbps} Mbps de upload",
  "components.setup.rail.net.warn":
    "A live usa uns {mbps} Mbps. Cabe, mas fica justo.",
  "components.setup.rail.obs": "OBS",
  "components.setup.rail.obs.sub": "de onde a imagem vem",
  "components.setup.rail.platforms": "Plataformas",
  "components.setup.rail.platforms.sub": "onde a live aparece",
  "components.setup.rail.rehearsal": "Ensaio",
  "components.setup.rail.rehearsal.sub": "a prova, sem plateia",
  "components.setup.rail.skip": "Pular a configuração",
  "components.setup.rail.subtitle": "configuração inicial",
  "components.setup.rail.time":
    "Uns 3 minutos. Dá pra parar e terminar depois.",
  "components.setup.rehearsal.lead":
    "Ligo tudo por uns 30 segundos pra provar que a live chega nas plataformas. Ninguém vê.",
  "components.setup.rehearsal.skip": "Pular o ensaio",
  "components.setup.rehearsal.title": "Ensaio geral, sem plateia",
  "components.setup.welcome.lead":
    "Você manda uma live do OBS e a Corneta espalha pra Twitch, YouTube, Kick e Facebook ao mesmo tempo. Vamos deixar tudo pronto agora.",
  "components.setup.welcome.promise":
    "São três passos, e você termina com um **ensaio de verdade**: a live chega nas plataformas, sem ninguém ver.",
  "components.setup.welcome.title": "Opa! Bora cornetar?",
  "deck.again":
    "Pra parear de novo, gere um QR novo no PC em {where} e escaneie com a câmera.",
  "deck.alert.black.action": "Trocar cena",
  "deck.alert.black.body":
    "Faz alguns segundos que a imagem do OBS tá toda preta.",
  "deck.alert.black.title": "Sua live tá com a tela preta",
  "deck.alert.frozen.action": "Trocar cena",
  "deck.alert.frozen.body": "Faz mais de 20 s que a imagem do OBS não mexe.",
  "deck.alert.frozen.title": "A imagem da sua live congelou",
  "deck.alert.close": "Fechar o aviso: {title}",
  "deck.alert.mic.action": "Abrir microfone",
  "deck.alert.mic.body": "O microfone tá mutado no OBS e a live tá no ar.",
  "deck.alert.mic.title": "Você tá no mudo",
  "deck.alert.reconnecting.body":
    "Volta sozinho. As outras plataformas seguem no ar.",
  "deck.alert.reconnecting.title": "Reconectando: {platforms}",
  "deck.alert.silent.body": "Faz mais de 30 s que não sai som nenhum do OBS.",
  "deck.alert.silent.title": "Sua live tá sem som",
  "deck.alert.signal.body":
    "A Corneta não tá recebendo nada do OBS. Vê se ele ainda tá transmitindo.",
  "deck.alert.signal.bodyBrb": "O JÁ VOLTO entrou no lugar até o OBS voltar.",
  "deck.alert.signal.title": "O sinal do OBS caiu",
  "deck.catalog.brb": "Põe a tela JÁ VOLTO no ar e tira de novo.",
  "deck.catalog.break":
    "Liga o JÁ VOLTO, muta o mic, avisa nos chats e marca o momento.",
  "deck.catalog.bye":
    "Agradece nos chats e marca a despedida. Não corta a live.",
  "deck.catalog.groupChat": "Chat",
  "deck.catalog.groupCombos": "Combos",
  "deck.catalog.groupLive": "Live",
  "deck.catalog.groupObs": "OBS",
  "deck.catalog.lede": "Escolha o que o botão faz. Dá pra ter até 10.",
  "deck.catalog.mark":
    "Crava um marcador no relatório e no VOD, onde a plataforma deixa.",
  "deck.catalog.mic": "Muta e abre o microfone no OBS.",
  "deck.catalog.newCombo": "Junte cena, marcação, chat e mais num botão",
  "deck.catalog.pause": "Tira só {platform} do ar, sem mexer nas outras.",
  "deck.catalog.pauseHint":
    "Os botões de pausar uma plataforma aparecem quando ela tá ligada no PC.",
  "deck.catalog.say":
    "Manda uma mensagem pronta ou sua em todos os chats ou num só.",
  "deck.catalog.scene": "Escolhe a cena do OBS que vai pro ar.",
  "deck.catalog.stop":
    "Encerra a transmissão em todas as plataformas, segurando o botão.",
  "deck.catalog.streamInfo":
    "Troca título e jogo nas plataformas em que você entrou pela Corneta.",
  "deck.catalog.title": "Adicionar botão",
  "deck.catalog.used": "Já tá no deck",
  "deck.chat.empty":
    "As mensagens de todas as plataformas aparecem aqui assim que chegarem.",
  "deck.chat.emptyTitle": "Chat quietinho",
  "deck.chat.first": "1ª vez",
  "deck.chat.highlight.clear": "Tirar da tela",
  "deck.chat.highlight.onScreen": "Na tela: {author}",
  "deck.chat.highlight.show": "Mostrar na tela",
  "deck.chat.message": "Mensagem",
  "deck.chat.noSend": "Pra mandar mensagem daqui, ligue o envio do chat no PC.",
  "deck.chat.placeholder": "Escrever no chat…",
  "deck.chat.reply": "Responder",
  "deck.chat.returning": "Voltou",
  "deck.chat.send": "Mandar",
  "deck.chat.to": "Mandar pra",
  "deck.chat.toAll": "Todos os chats",
  "deck.chat.toAllShort": "Todos",
  "deck.chat.toCycle": "Mandar pra: {platform}. Toque pra trocar.",
  "deck.code.cancel": "Cancelar",
  "deck.code.label": "Código {code}",
  "deck.code.lede":
    "A Corneta vai perguntar no PC se este celular pode controlar a live. Se o código for igual, clique em {allow} lá.",
  "deck.code.title": "Confere o código no PC",
  "deck.code.waiting": "Esperando você permitir no PC…",
  "deck.combo.addStep": "Adicionar passo",
  "deck.combo.addThis": "Adicionar",
  "deck.combo.brbOff": "Desligar",
  "deck.combo.brbOn": "Ligar",
  "deck.combo.break.chat": "Pausa rápida, volto em 5 min!",
  "deck.combo.bye.chat": "Valeu demais pela live, até a próxima! 👋",
  "deck.combo.bye.mark": "Despedida",
  "deck.combo.delete": "Apagar combo",
  "deck.combo.deleteConfirm": "Toque de novo pra apagar",
  "deck.combo.down": "Descer: {step}",
  "deck.combo.editTitle": "Editar combo",
  "deck.combo.fullSteps": "Dá pra ter até {n} passos por combo.",
  "deck.combo.lede":
    "Os passos rodam em ordem. Se um falhar, os outros continuam e eu te aviso.",
  "deck.combo.markLabel": "Nome do momento (opcional)",
  "deck.combo.micMute": "Mutar",
  "deck.combo.micOpen": "Abrir",
  "deck.combo.name": "Nome do botão",
  "deck.combo.namePlaceholder": "Patrocínio",
  "deck.combo.newTitle": "Novo combo",
  "deck.combo.noSteps": "Adicione pelo menos um passo.",
  "deck.combo.pause": "Pausar",
  "deck.combo.platform": "Plataforma",
  "deck.combo.removeStep": "Tirar: {step}",
  "deck.combo.resume": "Retomar",
  "deck.combo.save": "Salvar combo",
  "deck.combo.sceneName": "Nome da cena no OBS",
  "deck.combo.short.brbOff": "Voltei",
  "deck.combo.short.brbOn": "JÁ VOLTO",
  "deck.combo.short.mark": "Marcar",
  "deck.combo.short.micMute": "Mic mudo",
  "deck.combo.short.micOpen": "Mic aberto",
  "deck.combo.short.say": "Chat",
  "deck.combo.short.wait": "{n} s",
  "deck.combo.step.brbOff": "Desligar o JÁ VOLTO",
  "deck.combo.step.brbOn": "Ligar o JÁ VOLTO",
  "deck.combo.step.mark": "Marcar o momento",
  "deck.combo.step.markNamed": "Marcar “{label}”",
  "deck.combo.step.micMute": "Mutar o microfone",
  "deck.combo.step.micOpen": "Abrir o microfone",
  "deck.combo.step.pause": "Pausar {platform}",
  "deck.combo.step.resume": "Retomar {platform}",
  "deck.combo.step.sayAll": "Mandar em todos os chats: “{text}”",
  "deck.combo.step.sayOne": "Mandar no chat ({platform}): “{text}”",
  "deck.combo.step.scene": "Trocar pra cena “{scene}”",
  "deck.combo.step.wait": "Esperar {n} s",
  "deck.combo.steps": "Passos",
  "deck.combo.type.brb": "JÁ VOLTO",
  "deck.combo.type.mark": "Marcar momento",
  "deck.combo.type.mic": "Microfone",
  "deck.combo.type.pause": "Pausar plataforma",
  "deck.combo.type.say": "Mandar no chat",
  "deck.combo.type.scene": "Trocar cena",
  "deck.combo.type.wait": "Esperar",
  "deck.combo.up": "Subir: {step}",
  "deck.combos.empty": "Nenhum combo ainda. Que tal um de patrocínio?",
  "deck.combos.full": "Dá pra ter até {n} combos.",
  "deck.combos.lede":
    "Um botão que faz vários passos em ordem. Ficam salvos no PC e valem em todos os celulares pareados.",
  "deck.combos.new": "Criar combo",
  "deck.combos.title": "Combos",
  "deck.desktop.alreadyLive": "A live já tá no ar.",
  "deck.edit.add": "Adicionar",
  "deck.edit.done": "Pronto",
  "deck.edit.empty": "O deck tá vazio. Adicione pelo menos um botão.",
  "deck.edit.hint":
    "Toque em dois botões pra trocar de lugar. O primeiro fica grande.",
  "deck.edit.hintPicked":
    "Agora toque no botão que vai trocar de lugar com “{label}”.",
  "deck.edit.remove": "Tirar {label} do deck",
  "deck.edit.reset": "Padrão",
  "deck.edit.title": "Editar botões",
  "deck.edit.wide": "Fica grande, em cima",
  "deck.event.markRaid": "Marcar o momento",
  "deck.event.mention": "{user} te marcou no chat · {platform}",
  "deck.event.thank": "Agradecer no chat",
  "deck.event.thanks": "Valeu demais, {user}! 💛",
  "deck.notice.ingestRestarted.body":
    "Ele caiu e a Corneta subiu de novo sozinha. O OBS reconecta em alguns segundos.",
  "deck.notice.ingestRestarted.title": "O servidor de ingestão voltou",
  "deck.expired.lede":
    "Ninguém permitiu no PC a tempo. Por segurança, o pedido vale 2 minutos.",
  "deck.expired.title": "O pedido expirou",
  "deck.forgotten.lede":
    "Ele saiu da lista de celulares no PC e não controla mais a live.",
  "deck.forgotten.title": "Desconectei este celular",
  "deck.full.title": "Já tem celular demais",
  "deck.head.brb": "JÁ VOLTO",
  "deck.head.elapsed": "No ar há {time}",
  "deck.head.live": "NO AR",
  "deck.head.off": "FORA DO AR",
  "deck.head.starting": "ENTRANDO NO AR…",
  "deck.head.viewers": "espectadores",
  "deck.head.viewersHint": "Espectadores somados das plataformas",
  "deck.health.armed": "Armado",
  "deck.health.cpu": "Processador",
  "deck.health.dropped": "{n} quadros perdidos",
  "deck.health.fps": "{n} fps",
  "deck.health.gpu": "Placa de vídeo",
  "deck.health.mic": "Microfone",
  "deck.health.micHint": "Conecte o OBS no PC pra controlar o microfone.",
  "deck.health.micMuted": "Mutado no OBS · ninguém te ouve",
  "deck.health.micOpen": "Aberto no OBS",
  "deck.health.mute": "Mutar",
  "deck.health.off": "Desligado",
  "deck.health.offDetail": "Entra no ar com o BORA AO VIVO",
  "deck.health.pausedDetail": "Fora do ar só nessa plataforma",
  "deck.health.pc": "Seu PC",
  "deck.health.pcHint": "o que a live e o jogo estão usando",
  "deck.health.platforms": "Plataformas",
  "deck.health.protect.autoBitrate": "Auto-bitrate",
  "deck.health.protect.autoBitrate.desc": "Baixa a qualidade antes de travar",
  "deck.health.protect.blackScreen": "Alerta de tela preta",
  "deck.health.protect.blackScreen.desc": "Avisa aqui se a imagem ficar preta",
  "deck.health.protect.brb": "JÁ VOLTO",
  "deck.health.protect.brb.desc": "Se o OBS cair, a tela de pausa entra",
  "deck.health.protect.frozen": "Alerta de imagem congelada",
  "deck.health.protect.frozen.desc": "Avisa aqui se a imagem travar",
  "deck.health.protect.silent": "Alerta de live sem som",
  "deck.health.protect.silent.desc": "Avisa aqui se o som sumir",
  "deck.health.protections": "Proteções",
  "deck.health.watching": "{n} vendo",
  "deck.how.control": "Você manda",
  "deck.how.controlBody":
    "Dá pra remover o celular no PC quando quiser, e o deck desliga junto com a Corneta.",
  "deck.how.lede": "O deck é uma página que a própria Corneta serve no seu PC.",
  "deck.how.ok": "Entendi",
  "deck.how.screen": "Deixe a tela acesa",
  "deck.how.screenBody":
    "Ajuste o celular pra não apagar a tela enquanto usa o deck.",
  "deck.how.secrets": "Nada sensível sai do PC",
  "deck.how.secretsBody":
    "Chaves de transmissão, senhas e tokens nunca vêm pro celular.",
  "deck.how.title": "Como funciona",
  "deck.how.wifi": "Só no mesmo Wi-Fi",
  "deck.how.wifiBody":
    "O celular fala direto com o PC, sem servidor nenhum na internet no meio. Evite Wi-Fi público.",
  "deck.invalid.lede": "Cada QR serve uma vez só e vale 2 minutos.",
  "deck.invalid.title": "Esse QR não vale mais",
  "deck.key.brb": "JÁ VOLTO",
  "deck.key.brb.sub": "Põe a tela de pausa no ar",
  "deck.key.brb.subOn": "No ar agora · toque pra voltar",
  "deck.key.break": "Pausa rápida",
  "deck.key.break.sub": "JÁ VOLTO, mic e aviso",
  "deck.key.bye": "Despedida",
  "deck.key.bye.sub": "Agradece nos chats",
  "deck.key.holding": "Segura…",
  "deck.key.mark": "Marcar momento",
  "deck.key.mark.last": "Último: {at}",
  "deck.key.mark.lastLabel": "Último: {at} · {label}",
  "deck.key.mark.sub": "Fica no relatório da live",
  "deck.key.mark.withName": "Marcar com nome",
  "deck.key.mic": "Microfone",
  "deck.key.mic.muted": "Mic mudo",
  "deck.key.mic.none": "Não achei o microfone no OBS",
  "deck.key.mic.sub": "Aberto · toque pra mutar",
  "deck.key.mic.subMuted": "Toque pra abrir",
  "deck.key.obsOff": "O OBS não tá conectado",
  "deck.key.pause": "Pausar {platform}",
  "deck.key.pause.blocked": "Só dá com {platform} no ar",
  "deck.key.pause.sub": "As outras continuam",
  "deck.key.pause.subPaused": "Em pausa · toque pra voltar",
  "deck.key.resume": "Retomar {platform}",
  "deck.key.say": "Recado no chat",
  "deck.key.say.none": "Ligue o chat no PC primeiro",
  "deck.key.say.sub": "Mensagem pronta ou sua",
  "deck.key.scene": "Cena",
  "deck.key.scene.pick": "Escolher a cena do OBS",
  "deck.key.scene.sub": "No ar: {scene}",
  "deck.key.stop": "Cortar",
  "deck.key.stop.hint": "Segure por 1,5 s pra cortar a transmissão",
  "deck.key.stop.sub": "Segure 1,5 s pra encerrar",
  "deck.key.title": "Título e jogo",
  "deck.key.title.sub": "Muda nas plataformas",
  "deck.labels.break": "Pausa",
  "deck.labels.clip": "Pra corte",
  "deck.labels.fail": "Fail",
  "deck.labels.funny": "Engraçado",
  "deck.labels.goodPlay": "Jogada boa",
  "deck.labels.lede": "O nome vai pro relatório e pro marcador da plataforma.",
  "deck.labels.mark": "Marcar",
  "deck.labels.other": "Outro nome…",
  "deck.labels.otherLabel": "Outro nome pro momento",
  "deck.labels.raid": "Raid",
  "deck.labels.sponsor": "Patrocínio",
  "deck.labels.title": "Marcar com nome",
  "deck.link.body": "Tentando de novo sozinha…",
  "deck.link.bodyLive": "Tentando de novo… A live continua no ar no PC.",
  "deck.link.offToast": "Sem conexão com o PC agora. Tento de novo sozinha.",
  "deck.link.retry": "Tentar agora",
  "deck.link.title": "Sem conexão com o PC",
  "deck.lost.lede": "O celular perdeu o PC enquanto esperava você permitir.",
  "deck.lost.title": "A conexão caiu no meio",
  "deck.menu.combos": "Combos",
  "deck.menu.combosHint": "Vários passos num botão só",
  "deck.menu.connected": "Conectado à Corneta do PC {pc} pela rede de casa.",
  "deck.menu.edit": "Editar botões",
  "deck.menu.editHint": "Trocar, reordenar e adicionar",
  "deck.menu.forget": "Desconectar este celular",
  "deck.menu.forgetConfirm": "Toque de novo pra desconectar",
  "deck.menu.how": "Como funciona e segurança",
  "deck.menu.howHint": "O que o celular pode e não pode fazer",
  "deck.menu.open": "Menu do deck",
  "deck.menu.prefs": "Personalizar",
  "deck.menu.prefsHint": "Avisos, vibração e tamanhos deste celular",
  "deck.name.field": "Nome deste celular",
  "deck.name.found": "Achei a Corneta no PC.",
  "deck.name.go": "Parear",
  "deck.name.help": "Até 32 letras.",
  "deck.name.lede":
    "É o nome que aparece no PC na hora de permitir e na lista de celulares.",
  "deck.name.looking": "Procurando o PC na rede…",
  "deck.name.placeholder": "Celular da live",
  "deck.name.title": "Como chamar este celular?",
  "deck.notfound.guest": "Não é Wi-Fi de visitante?",
  "deck.notfound.guestBody":
    "Rede de visitante não deixa os aparelhos se verem. Use a rede principal.",
  "deck.notfound.lede":
    "O celular não conseguiu falar com o PC. Confere estas três coisas:",
  "deck.notfound.open": "A Corneta tá aberta no PC?",
  "deck.notfound.openBody":
    "Pode estar na bandeja, perto do relógio. O modo deck precisa estar ligado.",
  "deck.notfound.retry": "Tentar de novo",
  "deck.notfound.title": "Não achei a Corneta",
  "deck.notfound.trying": "Tentando…",
  "deck.notfound.wifi": "O celular tá no mesmo Wi-Fi do PC?",
  "deck.notfound.wifiBody": "Dados móveis não chegam no PC.",
  "deck.paired.keys": "Marque momentos e ligue o JÁ VOLTO",
  "deck.paired.keysBody": "Sem sair do jogo nem decorar atalho.",
  "deck.paired.lede":
    "Este celular agora controla a Corneta do PC {pc}. Ele funciona enquanto estiver no mesmo Wi-Fi do PC.",
  "deck.paired.open": "Abrir o deck",
  "deck.paired.secretsBody": "Chaves e senhas nunca vêm pro celular.",
  "deck.paired.see": "Veja a live inteira",
  "deck.paired.seeBody": "Espectadores, chat e avisos de todas as plataformas.",
  "deck.paired.title": "Pronto, tá pareado!",
  "deck.prefs.alertSample": "zeca_br trouxe um raid",
  "deck.prefs.alertSampleBody": "180 viewers · Twitch",
  "deck.prefs.alertTime": "Tempo dos avisos",
  "deck.prefs.alertTime.normal": "12 s",
  "deck.prefs.alertTime.normalName": "12 segundos",
  "deck.prefs.alertTime.short": "5 s",
  "deck.prefs.alertTime.shortName": "5 segundos",
  "deck.prefs.alertTime.sticky": "Até fechar",
  "deck.prefs.alertTimeHint":
    "Raids, presentes e menções. Os de problema ficam enquanto o problema durar.",
  "deck.prefs.alerts": "Avisos",
  "deck.prefs.alwaysOn":
    "Tela preta, sinal do OBS e conexão com o PC sempre avisam: são eles que salvam a live. Erros também sempre aparecem.",
  "deck.prefs.chat": "Texto do chat",
  "deck.prefs.chatSample": "KKKKKK que jogada!",
  "deck.prefs.columns": "Botões por linha",
  "deck.prefs.columnsHint": "No celular em pé",
  "deck.prefs.columnsName": "{n} por linha",
  "deck.prefs.density.compact": "Compactos",
  "deck.prefs.density.large": "Grandes",
  "deck.prefs.density.normal": "Normais",
  "deck.prefs.hand": "Mão",
  "deck.prefs.hand.left": "Canhoto",
  "deck.prefs.hand.right": "Destro",
  "deck.prefs.handHint":
    "Canhoto: nomes do momento e menu à esquerda; com o celular deitado, os botões ficam do lado esquerdo.",
  "deck.prefs.keys": "Botões",
  "deck.prefs.keysHint": "Os compactos escondem a descrição pra caber mais",
  "deck.prefs.lede":
    "Vale só pra este aparelho: o PC e os outros celulares continuam como estão.",
  "deck.prefs.look": "Aparência",
  "deck.prefs.notify": "Me avisar de",
  "deck.prefs.notify.actions": "Outras confirmações",
  "deck.prefs.notify.actionsHint": "JÁ VOLTO, microfone, cena, chat e título",
  "deck.prefs.notify.marks": "Momentos marcados",
  "deck.prefs.notify.marksHint": "A confirmação “Marquei o momento”",
  "deck.prefs.notify.mentions": "Menções no chat",
  "deck.prefs.notify.mentionsHint": "Quando alguém escreve @ com o seu nome",
  "deck.prefs.notify.micMuted": "Mic mudo durante a live",
  "deck.prefs.notify.micMutedHint": "Desligue se você muta o mic de propósito",
  "deck.prefs.notify.money": "Doações e bits",
  "deck.prefs.notify.moneyHint": "Doações, bits, Super Chats e KICKs",
  "deck.prefs.notify.raids": "Raids",
  "deck.prefs.notify.subs": "Inscrições e presentes",
  "deck.prefs.notify.subsHint": "Subs, renovações, presentes e membros",
  "deck.prefs.reset": "Voltar ao padrão",
  "deck.prefs.size": "Tamanho",
  "deck.prefs.size.l": "G",
  "deck.prefs.size.lName": "Grande",
  "deck.prefs.size.m": "M",
  "deck.prefs.size.mName": "Médio",
  "deck.prefs.size.s": "P",
  "deck.prefs.size.sName": "Pequeno",
  "deck.prefs.size.xl": "GG",
  "deck.prefs.size.xlName": "Extra grande",
  "deck.prefs.theme": "Tema",
  "deck.prefs.theme.contrast": "Contraste",
  "deck.prefs.theme.contrastName": "Alto contraste",
  "deck.prefs.theme.dark": "Escuro",
  "deck.prefs.theme.light": "Claro",
  "deck.prefs.themeHint": "Claro e alto contraste ajudam na rua, no sol.",
  "deck.prefs.title": "Personalizar",
  "deck.prefs.ui": "Interface",
  "deck.prefs.uiHint": "Aumenta ou diminui tudo de uma vez",
  "deck.prefs.vibrate": "Vibrar o celular",
  "deck.prefs.vibrateHint": "Nos toques e nos avisos, onde o navegador deixa",
  "deck.prompt.allow": "Permitir",
  "deck.prompt.allowed": "Pareei “{name}”. Ele já controla a live.",
  "deck.prompt.body":
    "Ele vai poder marcar momentos, ligar o JÁ VOLTO, trocar cena, mandar no chat, entrar no ar e cortar a transmissão. Dá pra remover quando quiser em Configurações.",
  "deck.prompt.code": "Confira se o celular mostra este código:",
  "deck.prompt.refuse": "Recusar",
  "deck.prompt.title": "Deixar “{name}” controlar a live?",
  "deck.ready.connecting": "Conectando…",
  "deck.ready.count": "{n} de {total}",
  "deck.ready.errorTitle": "A última tentativa deu erro",
  "deck.ready.goLive": "BORA AO VIVO",
  "deck.ready.goLiveHint": "Segure 1 s pra entrar no ar, igual ao botão do PC.",
  "deck.ready.holdHint": "Segure por 1 s pra entrar no ar",
  "deck.ready.lede": "Confere aqui e entra no ar sem levantar do lugar.",
  "deck.ready.mic": "Microfone",
  "deck.ready.micMuted": "{name} · mutado",
  "deck.ready.noPlatforms": "Ligue uma plataforma no PC pra entrar no ar.",
  "deck.ready.obs": "OBS",
  "deck.ready.obsOff": "Não achei o OBS. Abra ele no PC.",
  "deck.ready.obsOn": "Conectado",
  "deck.ready.obsScene": "Conectado · cena {scene}",
  "deck.ready.platforms": "Plataformas",
  "deck.ready.platformsNone":
    "Nenhuma plataforma ligada. Ligue pelo menos uma no PC.",
  "deck.ready.protections": "Proteções",
  "deck.ready.protectionsNone": "Nenhuma ligada",
  "deck.ready.startingLede":
    "Conectando nas plataformas. Pode soltar o celular.",
  "deck.ready.startingTitle": "Entrando no ar…",
  "deck.ready.title": "Tudo pronto pra live?",
  "deck.ready.titleEmpty": "Sem título ainda",
  "deck.ready.titleHint": "Toque pra mudar",
  "deck.ready.titleSection": "Título da live",
  "deck.refused.lede": "Alguém clicou em Recusar na Corneta do PC.",
  "deck.refused.title": "O PC recusou",
  "deck.repair.lede":
    "O Modo Deck agora criptografa toda a sessão pela rede de casa. Escaneie um novo QR na Corneta do PC pra reconectar este celular.",
  "deck.repair.title": "Pareie o celular de novo",
  "deck.revoked.lede":
    "Alguém tirou este celular da lista na Corneta do PC. Ele não controla mais a live.",
  "deck.revoked.title": "Este celular foi removido",
  "deck.say.back5": "Volto em 5 min!",
  "deck.say.lede": "Mando em todos os chats ligados.",
  "deck.say.ledeOne": "Mando só pro chat: {platform}.",
  "deck.say.thanks": "Valeu demais pelo apoio! 💛",
  "deck.say.title": "Recado no chat",
  "deck.say.welcome": "Bem-vindos à live! 👋",
  "deck.scene.lede": "Escolhe o que vai pro ar. Mudo a cena direto no OBS.",
  "deck.scene.none": "O OBS não tem cenas.",
  "deck.scene.onAir": "No ar",
  "deck.scene.title": "Trocar cena",
  "deck.searching.lede":
    "Tô procurando o seu PC na rede de casa. Leva só um instante.",
  "deck.searching.title": "Procurando a Corneta…",
  "deck.side.label": "Chat e saúde",
  "deck.summary.copy": "Copiar momentos",
  "deck.summary.done": "Voltar pro início",
  "deck.summary.lede": "Pico de {peak} somando as plataformas.",
  "deck.summary.ledeMarks":
    "Pico de {peak} somando as plataformas, e {marks} pra virar corte.",
  "deck.summary.ledeOnlyMarks": "{marks} pra virar corte.",
  "deck.summary.ledeQuiet": "Os detalhes ficam no relatório do PC.",
  "deck.summary.length": "{time} no ar.",
  "deck.summary.marks.one": "{n} momento marcado",
  "deck.summary.marks.other": "{n} momentos marcados",
  "deck.summary.moment": "Momento",
  "deck.summary.moments": "Momentos",
  "deck.summary.none": "Nenhum momento marcado",
  "deck.summary.noneHint":
    "Na próxima, toque em Marcar momento quando rolar algo bom.",
  "deck.summary.people.one": "{n} pessoa",
  "deck.summary.people.other": "{n} pessoas",
  "deck.summary.report":
    "O relatório completo, com replay e gráficos, tá no PC em Relatórios.",
  "deck.summary.title": "Cortou!",
  "deck.tabs.chat": "Chat",
  "deck.tabs.deck": "Deck",
  "deck.tabs.health": "Saúde",
  "deck.tabs.label": "Seções do deck",
  "deck.tabs.unread": "{n} mensagens novas",
  "deck.target.bitrate": "Bitrate",
  "deck.target.brb": "JÁ VOLTO",
  "deck.target.connecting": "Conectando",
  "deck.target.dropped": "Quadros perdidos",
  "deck.target.droppedHint": "Desde o começo da live",
  "deck.target.error": "Com erro",
  "deck.target.fps": "Quadros por segundo",
  "deck.target.ledeLive": "Tudo certo por aqui.",
  "deck.target.ledeOff": "Entra no ar junto com o BORA AO VIVO.",
  "deck.target.ledePaused":
    "Só esta tá fora do ar. As outras plataformas continuam.",
  "deck.target.ledeReconnecting":
    "A conexão caiu e eu tô reconectando sozinha.",
  "deck.target.ledeSignal": "A Corneta parou de receber a imagem do OBS.",
  "deck.target.live": "No ar",
  "deck.target.off": "Fora do ar",
  "deck.target.pause": "Pausar só {platform}",
  "deck.target.paused": "Em pausa",
  "deck.target.reconnecting": "Reconectando",
  "deck.target.resume": "Voltar {platform} pro ar",
  "deck.target.signalLost": "Sem sinal do OBS",
  "deck.target.twins": "Pausa todos os canais de {platform} juntos.",
  "deck.target.viewers": "Espectadores",
  "deck.title.field": "Título",
  "deck.title.game": "Jogo ou categoria",
  "deck.title.gameKeep": "Deixe vazio pra manter",
  "deck.title.lede":
    "Atualizo nas plataformas em que você entrou pela Corneta.",
  "deck.title.save": "Salvar o título",
  "deck.title.saveLive": "Atualizar nas plataformas",
  "deck.title.title": "Título e jogo",
  "deck.toast.brbOff": "Voltou! Conteúdo no ar de novo",
  "deck.toast.brbOffMic": "Voltou! Abri o microfone de novo",
  "deck.toast.brbOn": "JÁ VOLTO no ar — pode ir tranquilo",
  "deck.toast.break":
    "Pausa rápida: JÁ VOLTO no ar, aviso nos chats e momento marcado",
  "deck.toast.breakNoChat": "Pausa rápida: JÁ VOLTO no ar e momento marcado",
  "deck.toast.bye":
    "Agradeci nos chats e marquei a despedida. A live continua no ar.",
  "deck.toast.byeNoChat": "Marquei a despedida. A live continua no ar.",
  "deck.toast.close": "Fechar o aviso",
  "deck.toast.combo": "Rodei o combo “{name}”",
  "deck.toast.comboDeleted": "Apaguei o combo “{name}”",
  "deck.toast.comboPartial":
    "Combo “{name}”: {done} de {total} passos deram certo. {error}",
  "deck.toast.comboSaved": "Salvei o combo “{name}”",
  "deck.toast.copied": "Copiei os momentos com o horário de cada um",
  "deck.toast.copyFailed": "Este navegador não deixou copiar.",
  "deck.toast.failed": "Não consegui falar com o PC. Tenta de novo.",
  "deck.toast.highlightCleared": "Tirei a mensagem da tela do OBS",
  "deck.toast.highlighted": "Destaquei {author} na tela do OBS",
  "deck.toast.layoutSaved": "Salvei seus botões",
  "deck.toast.markedLabel": "Marquei “{label}” 📍 — tá no relatório",
  "deck.toast.micMuted": "Mutei seu microfone no OBS",
  "deck.toast.micOpen": "Abri seu microfone no OBS",
  "deck.toast.paused": "Pausei: {platform}. As outras seguem no ar.",
  "deck.toast.resumed": "Voltou pro ar: {platform}",
  "deck.toast.scene": "Coloquei a cena “{scene}” no ar",
  "deck.toast.sentAll": "Mandei em todos os chats",
  "deck.toast.sentOne": "Mandei no chat: {platform}",
  "deck.toast.stopped": "Cortou! Tá fora do ar 👋",
  "deck.toast.titleAll": "Atualizei o título: {platforms}",
  "deck.toast.titleSaved":
    "Guardei o título no PC. Ele vai pras plataformas em que você entrar pela Corneta.",
  "deck.unknown.lede":
    "Ele pode ter sido removido, ou a Corneta foi reinstalada.",
  "deck.unknown.title": "O PC não reconheceu este celular",
  "deck.welcome.lede":
    "No PC, abra a Corneta em {where}, clique em Parear celular e escaneie o QR com a câmera.",
  "deck.welcome.scan": "Um QR novo a cada pareamento",
  "deck.welcome.scanBody": "Cada QR vale 2 minutos e serve uma vez só.",
  "deck.welcome.title": "Pareie este celular",
  "deck.welcome.wifi": "Mesmo Wi-Fi do PC",
  "deck.welcome.wifiBody":
    "O celular fala direto com o PC, sem passar pela internet.",
  "deck.where": "Configurações → Geral → Modo deck",
  "encoding.wizard.manual.confirm": "Já colei no OBS",
  "encoding.wizard.manual.confirm.other": "Já colei no meu programa",
  "encoding.wizard.manual.confirm.streamlabs": "Já colei no Streamlabs",
  "encoding.wizard.manual.confirmed":
    "Marcado como colado à mão. Eu não consigo conferir daqui.",
  "encoding.wizard.manual.undo": "Desfazer",
  "golive.bar.fix": "Resolver",
  "golive.bar.liveCount": "{live} de {total} no ar",
  "golive.bar.noPlatform": "Nenhuma plataforma ligada.",
  "golive.bar.noPlatform.detail":
    "Liga pelo menos uma pra live ter onde aparecer.",
  "golive.bar.obs": "O OBS ainda não aponta pra cá.",
  "golive.bar.obs.detail":
    "Configura agora ou entra e liga o OBS depois — eu espero o sinal.",
  "golive.bar.partial.detail":
    "Dá pra entrar agora nas outras e deixar {names} pra depois.",
  "golive.bar.pending": "Ainda falta: {names}.",
  "golive.bar.pending.detail":
    "Entre com a conta ou cole a chave pra entrar no ar.",
  "golive.bar.ready": "Tudo pronto pra entrar no ar.",
  "golive.bar.readyCount.one": "{count} plataforma",
  "golive.bar.readyCount.other": "{count} plataformas",
  "golive.bar.readyTight": "Pronto, mas a internet pode não dar conta.",
  "golive.bar.readyUpload": "usa {need} de {have} Mbps",
  "golive.brb.armHint.title":
    "Pra pausar com um clique, ligue o JÁ VOLTO em Proteções antes da próxima live.",
  "golive.chat.cantSend": "Entre na conta pra mandar mensagem",
  "golive.chat.connect": "Conectar o chat",
  "golive.chat.connected": "conectado",
  "golive.chat.none.body":
    "Escolha os canais uma vez e o chat das plataformas aparece aqui, tudo junto.",
  "golive.chat.none.title": "Chat unificado",
  "golive.chat.off.body": "Seus canais já estão configurados — é só conectar.",
  "golive.chat.off.title": "Chat desconectado",
  "golive.chat.open": "Abrir",
  "golive.chat.placeholder": "Mandar no chat de todas",
  "golive.chat.send": "Mandar mensagem",
  "golive.chat.setup": "Configurar o chat",
  "golive.chat.title": "Chat",
  "golive.cta.aria.partial": "Bora ao vivo sem {names}",
  "golive.cta.without": "sem {names}",
  "golive.deckOffer.body":
    "Marca momento, liga o JÁ VOLTO e acompanha o chat sem dar alt-tab. Sem app e sem conta.",
  "golive.deckOffer.cta": "Parear o celular",
  "golive.deckOffer.title": "Na próxima live, quer controlar pelo celular?",
  "golive.destinations.add": "Adicionar",
  "golive.destinations.auto": "automático",
  "golive.destinations.manage": "Ver detalhes",
  "golive.destinations.off": "fora desta live",
  "golive.destinations.pending": "falta configurar",
  "golive.destinations.ready": "tudo certo",
  "golive.destinations.title": "Pra onde a live vai",
  "golive.drawer.internet.fit.bad":
    "No modo {mode}, sua live usa uns {mbps} Mbps — mais do que o seu upload aguenta. Escolha um modo mais leve ou desligue uma plataforma.",
  "golive.drawer.internet.fit.ok":
    "No modo {mode}, sua live usa uns {mbps} Mbps — cabe com folga.",
  "golive.drawer.internet.fit.unknown":
    "No modo {mode}, sua live usa uns {mbps} Mbps. Meça o upload pra saber se cabe.",
  "golive.drawer.internet.fit.warn":
    "No modo {mode}, sua live usa uns {mbps} Mbps — cabe, mas sem folga. Se a internet oscilar, a live pode engasgar.",
  "golive.drawer.internet.measured": "de upload na última medição",
  "golive.drawer.internet.modes": "Qualidade",
  "golive.drawer.internet.more": "Ajuste fino da qualidade",
  "golive.drawer.internet.subtitle":
    "Cada plataforma usa o upload da sua internet.",
  "golive.drawer.internet.title": "Banda de upload",
  "golive.drawer.internet.unknown": "Ainda não medi o seu upload.",
  "golive.drawer.obs.manual": "Prefiro configurar na mão",
  "golive.drawer.obs.notPointing":
    "falta apontar pra cá — use “Configura pra mim” aqui embaixo",
  "golive.drawer.obs.subtitle":
    "A Corneta recebe a imagem do OBS e manda pra cada plataforma.",
  "golive.drawer.encoder.subtitle":
    "A Corneta recebe a imagem dele e manda pra cada plataforma.",
  "golive.drawer.encoder.title": "Liga no {app}",
  "golive.drawer.obs.title": "Liga no OBS",
  "golive.drawer.platforms.add": "Adicionar plataforma",
  "golive.drawer.platforms.empty": "Você ainda não tem nenhuma plataforma.",
  "golive.drawer.platforms.fixUrl": "Arrumar o endereço em Plataformas",
  "golive.drawer.platforms.issue.noKey": "falta a chave",
  "golive.drawer.platforms.issue.url": "falta o endereço do servidor",
  "golive.drawer.platforms.manage": "Gerenciar plataformas",
  "golive.drawer.platforms.off": "fora desta live",
  "golive.drawer.platforms.ready": "tudo certo",
  "golive.drawer.platforms.subtitle":
    "Liga, desliga e conecta as contas sem sair daqui.",
  "golive.drawer.platforms.title": "Plataformas",
  "golive.drawer.platforms.youtubeAuto":
    "automático — eu crio a transmissão no BORA AO VIVO",
  "golive.drawer.safety.more": "Mais ajustes de segurança",
  "golive.drawer.safety.note": "Proteção ajuda, mas não é garantia.",
  "golive.drawer.safety.subtitle":
    "O que eu faço sozinha se algo der errado no meio da live.",
  "golive.drawer.safety.title": "Proteções",
  "golive.error.help": "Pedir ajuda",
  "golive.error.help.body":
    "Manda estes códigos junto com o diagnóstico (Configurações → Geral → Exportar diagnóstico). Eles não levam chave nem senha.",
  "golive.error.ingest.hint":
    "Nada foi pras plataformas. Tenta de novo; se repetir, pede ajuda.",
  "golive.error.ingest.title":
    "Não entrou no ar: o servidor da Corneta não subiu",
  "golive.error.port.cta": "Usar outra porta e tentar de novo",
  "golive.error.port.hint":
    "É por essa porta que o OBS me manda a imagem. Costuma ser outro programa de stream aberto junto. Suas plataformas não receberam nada.",
  "golive.error.port.repoint":
    "Troquei a porta, mas não consegui avisar o OBS. Aponte ele de novo no cartão do OBS antes de entrar no ar.",
  "golive.error.port.title":
    "Não entrou no ar: outro programa tá usando a porta da Corneta",
  "golive.error.retryOnly": "Só tentar de novo",
  "golive.header.subtitle.live":
    "Tá no ar. Acompanhe cada plataforma e o chat daqui.",
  "golive.header.subtitle.starting":
    "Entrando no ar — cada plataforma aparece aqui assim que conectar.",
  "golive.list.join": "{head} e {last}",
  "golive.partial.turnedOff":
    "Deixei {names} fora desta live. Liga de novo em Plataformas quando resolver.",
  "golive.rehearsal.cta": "Ensaiar",
  "golive.rehearsal.hint":
    "Testa a live por uns 30 segundos sem aparecer pra ninguém",
  "golive.rehearsal.title": "Ensaio sem plateia",
  "golive.streamInfo.subtitle":
    "Muda o título nas plataformas em que você entrou, sem abrir cada painel.",
  "golive.streamInfo.youtubeOptions": "Opções do YouTube · {privacy}",
  "golive.tile.aria": "{label}: {value}. {sub}. Ver detalhes",
  "golive.tile.internet.label": "Internet",
  "golive.tile.internet.testing": "Medindo…",
  "golive.tile.internet.testingSub": "testando o upload",
  "golive.tile.internet.unknown": "Não medida",
  "golive.tile.internet.unknownSub": "Medir agora",
  "golive.tile.internet.uses": "a live usa ~{mbps} Mbps",
  "golive.tile.obs.auth": "Senha recusada",
  "golive.tile.obs.checking": "Verificando…",
  "golive.tile.obs.checkingSub": "conferindo o OBS",
  "golive.tile.obs.fixSub": "Configura pra mim",
  "golive.tile.obs.label": "OBS",
  "golive.tile.obs.manual": "Colado à mão",
  "golive.tile.obs.manualSub": "sem conferência automática",
  "golive.tile.obs.missing": "Não configurado",
  "golive.tile.obs.notPointing": "Falta apontar pra cá",
  "golive.tile.obs.ok": "Configurado",
  "golive.tile.obs.okSub": "apontando pra Corneta",
  "golive.tile.platforms.label": "Plataformas",
  "golive.tile.platforms.missing.one": "falta: {names}",
  "golive.tile.platforms.missing.other": "faltam: {names}",
  "golive.tile.platforms.none": "Nenhuma ligada",
  "golive.tile.platforms.noneSub": "Escolher plataformas",
  "golive.tile.platforms.partial": "{ready} de {total} prontas",
  "golive.tile.platforms.ready.one": "{count} pronta",
  "golive.tile.platforms.ready.other": "{count} prontas",
  "golive.tile.safety.count": "{on} de {total} ligadas",
  "golive.tile.safety.label": "Proteções",
  "golive.tile.safety.noneSub": "nenhuma ligada",
  "golive.toast.stopArmed": "Aperte o atalho de novo pra encerrar a live.",
  "platforms.footer.hint":
    "Arraste pela alça pra mudar a ordem. As chaves ficam no cofre do sistema, nunca em arquivo.",
  "platforms.picker.experimental":
    "Funcionam, mas ainda podem mudar ou falhar.",
  "platforms.summary.allReady.one": "{count} plataforma pronta pra live.",
  "platforms.summary.allReady.other":
    "Todas as {count} plataformas ligadas estão prontas.",
  "platforms.summary.noneOn":
    "Nenhuma plataforma ligada — ligue as que vão receber a live.",
  "platforms.summary.partial":
    "{ready} de {total} ligadas estão prontas. Resolva o que falta direto na lista.",
  "platforms.target.sub.noKey": "Falta a chave de transmissão",
  "platforms.target.sub.noUrl":
    "Falta o endereço do servidor — abra pra preencher",
  "platforms.target.sub.off": "Fora das próximas lives",
  "platforms.target.sub.ready": "Chave guardada no cofre do sistema",
  "platforms.target.sub.youtubeAuto":
    "YouTube automático — eu crio a transmissão no BORA AO VIVO",
  "reports.channel.audienceLatest": "Última leitura: {status}",
  "reports.channel.audienceUnavailable":
    "audiência indisponível nessa consulta",
  "chat.source.hint.twitch":
    "Só o nome do canal — o que vem depois de twitch.tv/.",
  "chat.source.hint.youtube": "Seu canal (@handle, URL ou ID).",
  "chat.source.nickname": "Apelido",
  "chat.source.nickname.optional": "(opcional)",
  "chat.source.nickname.placeholder": "ex.: Pitrol",
  "chat.source.noChannel": "sem canal",
  "chat.source.placeholder.kick": "ex.: xqc",
  "chat.source.placeholder.cinefy": "ex.: kett",
  "chat.source.placeholder.twitch": "ex.: pitrol",
  "chat.source.placeholder.youtube": "ex.: @seucanal",
  "chat.source.platformLabel": "Plataforma",
  "chat.source.remove": "Remover canal",
  "chat.source.toggle": "Ligar ou desligar {name}",
  "chat.source.value.kick": "Nome no link",
  "chat.source.value.cinefy": "Nome no link",
  "chat.source.value.twitch": "Canal",
  "chat.source.value.youtube": "Canal",
  "chat.status.connecting": "conectando…",
  "chat.status.empty": "Nenhum canal ainda",
  "chat.status.explain.connecting": "conectando…",
  "chat.status.explain.error":
    "caiu — confira o nome do canal; tô tentando de novo sozinho",
  "chat.status.explain.error.kick":
    "caiu — às vezes a Kick bloqueia a leitura; tô tentando de novo sozinho",
  "chat.status.explain.error.cinefy":
    "caiu — a integração experimental da Cinefy não respondeu; tô tentando de novo sozinho",
  "chat.status.explain.error.youtube":
    "caiu — confira o canal (@handle ou URL); tô tentando de novo sozinho",
  "chat.status.explain.live": "no ar",
  "chat.status.explain.waiting":
    "esperando a live começar — conecto sozinho quando ela subir",
  "chat.status.explain.waiting.youtube":
    "esperando sua live do YouTube começar — conecto sozinho quando ela subir",
  "chat.status.label.connecting": "conectando",
  "chat.status.label.dropped": "caiu",
  "chat.status.label.live": "no ar",
  "chat.status.label.waiting": "aguardando",
  "chat.status.ready": "Tudo pronto — é só conectar",
  "chat.status.ready.auto":
    "Tudo pronto — conecte, ou entre no ar que eu ligo sozinho",
  "chat.status.tooltip": "{source}: {explain}",
  "chat.viewers.count": "{n} assistindo",
  "chat.viewers.tooltip.hide": "Clique pra esconder (volta na config)",
  "chat.viewers.tooltip.row": "{source}: {n}",
  "chat.youtube.apikey.check": "Verificar",
  "chat.youtube.apikey.checking": "Verificando…",
  "chat.youtube.apikey.label": "Chave da API do YouTube",
  "chat.youtube.apikey.optional": "· opcional (bom ter)",
  "chat.youtube.apikey.placeholder": "cole sua API key (Data API v3)",
  "chat.youtube.apikey.tooltip":
    "Sem ela a Corneta já lê o chat e, com o YouTube conectado na aba Conta, atualiza o “assistindo” a cada 2 minutos. Com ela, a contagem atualiza a cada 30 segundos e não depende do login.",
  "chat.youtube.creds.guide.hide": "ocultar guia",
  "chat.youtube.creds.guide.show": "como conseguir?",
  "chat.youtube.creds.saved.toast": "Credenciais do YouTube no cofre 🔒",
  "settings.deck.desc":
    "Use o celular como painel da live: marque momentos, ligue o JÁ VOLTO, troque cena e acompanhe o chat sem sair do jogo.",
  "settings.deck.device.connected": "Conectado agora",
  "settings.deck.device.paired": "Pareado em {date}",
  "settings.deck.device.remove": "Remover",
  "settings.deck.device.removeConfirm": "Clique de novo pra remover",
  "settings.deck.device.removed":
    "Removi “{name}”. Ele não controla mais a live.",
  "settings.deck.devices": "Celulares pareados",
  "settings.deck.devices.empty": "Nenhum celular pareado ainda.",
  "settings.deck.note":
    "Só funciona no mesmo Wi-Fi. Chaves de transmissão, senhas e tokens nunca saem do PC. Evite usar em Wi-Fi público.",
  "settings.deck.pair": "Parear celular",
  "settings.deck.pair.close": "Fechar",
  "settings.deck.pair.copied":
    "Copiei o link. Abra no celular em até 2 minutos.",
  "settings.deck.pair.copy": "Copiar link",
  "settings.deck.pair.expired": "Este QR expirou. Gere outro.",
  "settings.deck.pair.expires": "Este QR vale por mais {time}.",
  "settings.deck.pair.lede": "Escaneie com a câmera do celular.",
  "settings.deck.pair.loading": "Gerando o QR…",
  "settings.deck.pair.qrAlt": "QR pra parear o celular",
  "settings.deck.pair.renew": "Gerar outro",
  "settings.deck.pair.step1": "Deixe o celular no mesmo Wi-Fi do PC.",
  "settings.deck.pair.step2": "Aponte a câmera pro QR e abra o link.",
  "settings.deck.pair.step3":
    "Confira o código e clique em Permitir aqui no PC.",
  "settings.deck.pair.title": "Parear celular",
  "settings.deck.status.noNetwork":
    "Ligado, mas não achei a rede de casa. Conecte o PC no Wi-Fi ou no cabo.",
  "settings.deck.status.on": "Pronto na rede de casa em {address}",
  "settings.deck.status.starting": "Ligando…",
  "settings.deck.title": "Modo deck",
  "settings.deck.toggle": "Ligar o modo deck",
  "settings.deck.toggle.desc":
    "Abre uma página na rede de casa só pros celulares que você parear. Na primeira vez, o sistema pode pedir acesso à rede local: permita na sua rede privada.",
  "sidebar.aria": "Navegação principal",
  "sidebar.group.live": "Na live",
  "sidebar.group.prepare": "Preparar",
  "sidebar.pending.title": "Tem plataforma esperando configuração",
  "youtube.recovery.open": "Recuperar YouTube",
  "youtube.recovery.loading": "Consultando a recuperação desta instalação…",
  "youtube.recovery.loadFailed":
    "Não consegui consultar a pendência. Tente novamente.",
  "youtube.recovery.none":
    "Nenhuma transmissão pendente nesta instalação. Você pode usar o YouTube automático novamente.",
  "youtube.recovery.pending":
    "A Corneta ainda não confirmou o encerramento da transmissão anterior. Tentar novamente encerra essa live se ela estiver ativa no YouTube. Se ela ainda não começou, cancele o agendamento no YouTube Studio e consulte novamente. A Corneta não exclui transmissões automaticamente.",
  "youtube.recovery.unknown":
    "A conexão caiu durante a criação e o YouTube não confirmou o resultado. Abra o YouTube Studio e encerre ou cancele qualquer transmissão pendente criada pela Corneta antes de liberar uma nova tentativa.",
  "youtube.recovery.studio": "Abrir YouTube Studio",
  "youtube.recovery.stopFirst":
    "Pare a transmissão na Corneta antes de recuperar o YouTube.",
  "youtube.recovery.confirm":
    "Conferi o YouTube Studio e encerrei ou cancelei as transmissões pendentes criadas pela Corneta.",
  "youtube.recovery.acknowledge":
    "Confirmar conferência e liberar nova tentativa",
  "youtube.recovery.retry": "Tentar encerrar a transmissão pendente",
  "youtube.recovery.check": "Consultar novamente",
  "chat.youtube.guide.step1":
    "Abra o Google Cloud Console e crie um projeto (dê qualquer nome, ex.: “Corneta”). Quando terminar, confira lá no topo se o projeto novo é o que está selecionado.",
  // Bold labels must match the corresponding localized Google interface.
  "chat.youtube.guide.step2":
    "No menu **☰ → APIs e serviços → Biblioteca**, busque por **YouTube Data API v3** e clique em **Ativar**.",
  "chat.youtube.guide.step3":
    "Ainda em **APIs e serviços**, procure por **Tela de permissão OAuth** (nas versões novas isso aparece como **Público-alvo** ou **Branding**). Se pedir o **Tipo de usuário**, escolha **Externo** e siga.",
  "chat.youtube.guide.step4":
    "Preencha os **campos obrigatórios**: **Nome do app** (o que quiser), **E-mail de suporte do usuário** (o seu e-mail) e, mais pra baixo, **E-mail de contato do desenvolvedor** (o seu e-mail de novo). Salve e continue.",
  "chat.youtube.guide.step5":
    "Procure a seção **Usuários de teste** (fica na aba **Público-alvo** / “Audience”) e **adicione o e-mail da sua conta do YouTube**. Sem isso o login nem funciona.",
  "chat.youtube.guide.step6":
    "Em **Credenciais → Criar credenciais → ID do cliente OAuth**, escolha o tipo **TVs e dispositivos de entrada limitada** e crie.",
  "chat.youtube.guide.step7":
    "Copie o **Client ID** e o **Client Secret** e cole aqui embaixo. ↓",
  "chat.youtube.guide.warn.label": "⚠️ Importante:",
  "chat.youtube.guide.warn.text":
    "enquanto o app ficar em modo **“Teste” (Testing)** — o normal, sem passar pela verificação do Google — o login do YouTube **expira a cada ~7 dias**. Quando cair, é só voltar aqui e clicar em **Entrar** de novo. Por isso o passo de se colocar como **Usuário de teste** é obrigatório (publicar/verificar o app é opcional e bem mais burocrático).",

  "components.app.live.aria.error": "Erro na transmissão",
  "components.app.live.aria.live": "No ar em todas as plataformas",
  "components.app.live.aria.live.down.one":
    "No ar, mas {count} plataforma fora",
  "components.app.live.aria.live.down.other":
    "No ar, mas {count} plataformas fora",
  "components.app.live.aria.connectingTargets":
    "OBS conectado; conectando às plataformas",
  "components.app.live.aria.starting": "Aguardando o OBS conectar",
  "components.app.live.aria.stopped": "Fora do ar",
  "components.app.loading.boot": "Abrindo sua bancada…",
  "components.app.loading.error":
    "Não consegui ler a sua configuração. Tenta de novo — se continuar assim, abre os logs e me manda.",
  "components.app.loading.screen": "Afinando esta tela…",
  "components.legal.accept":
    "Ao continuar, você aceita os {terms} e a {privacy}.",
  "components.legal.link.privacy": "Política de Privacidade",
  "components.legal.link.terms": "Termos de Uso",
  "components.onboarding.dismissed.toast":
    "Sem pressa — a configuração inicial fica em Sobre → Refazer a configuração inicial.",
  "components.onboarding.legalUpdate.body":
    "A gente atualizou os Termos de Uso e a Política de Privacidade. Dá uma olhada no que mudou — seguir usando a Corneta significa aceitar a versão nova.",
  "components.onboarding.legalUpdate.cta": "Aceitar e continuar",
  "components.onboarding.legalUpdate.title": "Os termos mudaram",
  "components.telemetry.crashes.body":
    "Sem escolha anterior, vem ligado. Manda a etapa e o código da falha, com nomes, caminhos e textos seus apagados antes de sair.",
  "components.telemetry.crashes.title": "Enviar relatórios de falha",
  "components.telemetry.notice.allowed":
    "Pode sair: versão, tela/etapa, resultado, plataforma em enum, categorias do sistema e IDs aleatórios de correlação.",
  "components.telemetry.notice.details":
    "O que pode — e o que nunca pode — ser enviado",
  "components.telemetry.notice.error":
    "Não consegui salvar sua escolha. Confira as opções e tente novamente.",
  "components.telemetry.notice.forbidden":
    "Nunca entra no evento: chave de live, token, chat, título/categoria, OCR, imagem, áudio, vídeo, caminho local, hostname, IP como propriedade ou log cru.",
  "components.telemetry.notice.none": "Desligar as duas",
  "components.telemetry.notice.privacy":
    "São dados técnicos pseudonimizados, tratados pelo PostHog por até 90 dias.",
  "components.telemetry.notice.privacyLink": "Leia a política de privacidade",
  "components.telemetry.notice.save": "Salvar minhas escolhas",
  "components.telemetry.notice.saved": "Salvei sua escolha.",
  "components.telemetry.notice.subtitle":
    "Sem escolha anterior, dados de uso ficam desligados e relatos de falhas ficam ligados. Suas escolhas anteriores são mantidas. Você pode mudar aqui ou em Configurações.",
  "components.telemetry.notice.title": "Suas escolhas de telemetria",
  "components.telemetry.usage.body":
    "Só envia se você ativar: etapas, versão, categorias do sistema e resultados futuros — nunca conteúdo da live nem eventos anteriores à ativação.",
  "components.telemetry.usage.title": "Enviar dados de uso",
  "components.toaster.dismiss.aria": "Fechar aviso",
  "components.toaster.region.aria": "Avisos",
  "components.ui.copied": "Copiado",
  "components.ui.copy": "Copiar",
  "components.ui.copy.aria": "Copiar {label}",
  "components.ui.experimental.label": "experimental",
  "components.ui.experimental.title":
    "Feature experimental — ainda em teste, pode falhar ou mudar",
  "components.ui.hint.aria": "Ajuda",
  "components.update.blocked.live":
    "Você tá no ar — instalar agora derrubaria a live.",
  "components.update.check.busy": "Olhando…",
  "components.update.check.cta": "Ver se tem versão nova",
  "components.update.store.check": "Verificar na Microsoft Store",
  "components.update.store.headline":
    "Atualização disponível na Microsoft Store",
  "components.update.store.found":
    "A Store tem uma atualização — o aviso tá lá em cima.",
  "components.update.store.current":
    "Nenhuma atualização disponível para este dispositivo na Microsoft Store.",
  "components.update.store.ready":
    "A Microsoft Store vai pedir sua confirmação. A Corneta pode fechar durante a instalação.",
  "components.update.store.installing": "Concluindo pela Microsoft Store…",
  "components.update.cancelled":
    "Atualização cancelada. Você pode tentar novamente quando quiser.",
  "components.update.check.error": "Não consegui checar agora: {error}",
  "components.update.check.found":
    "Saiu a Corneta {version} — o aviso tá lá em cima.",
  "components.update.check.none":
    "Nada novo por aqui — você já tá na {version}.",
  "components.update.cta": "Atualizar agora",
  "components.update.cta.blocked.title": "Não dá pra reiniciar no meio da live",
  "components.update.dismiss.aria": "Fechar o aviso da atualização",
  "components.update.dismiss.title":
    "Fechar o aviso — eu volto a avisar na próxima checagem",
  "components.update.downloading": "Baixando…",
  "components.update.downloading.pct": "Baixando {pct}%",
  "components.update.headline": "Saiu a Corneta {version}",
  "components.update.inProgress": "Corneta atualizando",
  "components.update.installing": "Instalando e reiniciando…",
  "components.update.install.error": "Não consegui instalar: {error}",
  "components.update.installed.toast":
    "Instalei — feche e abra a Corneta pra terminar.",
  "components.update.ready": "Instalo e abro de novo num instante.",

  "core.auth.login.error.fallback": "erro no login",
  "core.config.saveFailed":
    "Não consegui salvar suas configurações. Confira o espaço em disco e tente de novo.",
  "core.config.setAside":
    "Não consegui ler suas configurações e comecei do zero. O arquivo antigo ficou guardado como {file}.",
  "core.chat.autoConnect.failed":
    "Não consegui ligar o chat sozinho — vá na tela Chat e clique em Conectar.",
  "core.mesa.camera.blocked":
    "Não consegui abrir a câmera e o microfone — o sistema tá bloqueando. Libera aí na privacidade.",
  "core.mesa.camera.busy":
    "Não consegui abrir a câmera — outro app tá usando ela? Fecha ele e liga de novo.",
  "core.mesa.camera.failed":
    "Não consegui abrir a câmera — vê se outro programa não tá usando ela.",
  "core.mesa.error.badInviteAddress":
    "O endereço do convite é inválido — pede um convite novo pro host.",
  "core.mesa.error.hostGone": "A Mesa caiu ou o host saiu de vez.",
  "core.mesa.error.hostUnreachable":
    "Não consegui alcançar o host — vocês estão na mesma rede?",
  "core.mesa.error.joinRefused":
    "A Mesa recusou a entrada — confere o convite ou pede um novo pro host.",
  "core.mesa.error.peerTaken":
    "Alguém já tá no seu lugar na Mesa — espera um instante e tenta de novo.",
  "core.mesa.error.roomFull":
    "A Mesa tá cheia — cabem {max} pessoas. Espera alguém sair e tenta de novo.",
  "core.mesa.invite.invalid": "Convite inválido. Confere o código.",
  "core.mesa.invite.loopback":
    "Esse convite aponta pra um endereço local. Pede um convite novo pro host.",
  "core.mesa.needsInstalledApp":
    "A Mesa precisa do app instalado — ela roda um servidor no seu PC.",
  "core.mesa.noLanNetwork":
    "Sem rede local — não consigo gerar um convite que a galera alcance.",
  "core.mesa.obs.addFailed":
    "Não consegui pôr a Mesa no OBS — vê se ele tá aberto com o WebSocket ligado.",
  "core.mesa.obs.added": "Pus a Mesa na sua cena do OBS 🎥",
  "core.mesa.obs.connecting": "Conectando à Mesa… tenta de novo num instante.",
  "core.mesa.obs.layoutUpdateFailed":
    "Não consegui atualizar a grade no OBS — vê se ele tá aberto.",
  "core.mesa.obs.layoutUpdated": "Atualizei a grade no OBS",
  "core.mesa.obs.removeFailed":
    "Não consegui tirar a Mesa do OBS — vê se ele tá aberto.",
  "core.mesa.obs.removed": "Tirei a Mesa do OBS.",
  "core.mesa.peer.unknownName": "convidado",
  "core.mesa.server.startFailed":
    "Não consegui subir o servidor da Mesa — tem outra Corneta aberta? Fecha e tenta de novo.",
  "core.mock.alert.resub.message": "valeu demais!",
  "core.mock.alert.reward.message": "toca aquela do começo",
  "core.mock.alert.reward.title": "Pedir música",
  "core.mock.chat.announcement": "Torneio da comunidade hoje às 21h!",
  "core.mock.chat.first": "primeira vez aqui, que massa",
  "core.mock.chat.pinned": "Regras do chat: respeito acima de tudo 👇",
  "core.mock.chat.poll.a": "Terror",
  "core.mock.chat.poll.b": "Corrida",
  "core.mock.chat.poll.c": "Luta",
  "core.mock.chat.poll.question": "Qual jogo na próxima live?",
  "core.mock.chat.reply": "concordo demais",
  "core.mock.chat.streak": "{user} assistiu 7 lives seguidas",
  "core.mock.alert.superchat.message": "manda salve!",
  "core.mock.alert.tier.member": "Membro",
  "core.mock.alertToken.ok": "demo: token válido",
  "core.mock.captureFrame.unavailable":
    "captura de frame só no app instalado (e ao vivo)",
  "core.mock.chat.msg.1": "salve salve!",
  "core.mock.chat.msg.10": "📣📣📣",
  "core.mock.chat.msg.11": "cornetou demais",
  "core.mock.chat.msg.12": "GG",
  "core.mock.chat.msg.13": "alguém mais travando?",
  "core.mock.chat.msg.14": "joga de novo!",
  "core.mock.chat.msg.2": "kkkkk",
  "core.mock.chat.msg.3": "qual a build?",
  "core.mock.chat.msg.4": "primeiro 🎉",
  "core.mock.chat.msg.5": "tá lagando aí?",
  "core.mock.chat.msg.6": "som tá baixo",
  "core.mock.chat.msg.7": "boa live!",
  "core.mock.chat.msg.8": "manda um salve pro RJ",
  "core.mock.chat.msg.9": "que jogo é esse?",
  "core.mock.chat.self": "você",
  "core.mock.marker.twitchDropped": "Twitch caiu",
  "core.mock.target.test.ok": "demo: alcançável",
  "core.mock.youtubeKey.ok": "demo: chave válida",
  "core.platform.custom.name": "Personalizado",
  "core.platform.custom.note":
    "Você informa o endereço RTMP ou RTMPS — serve pra qualquer destino compatível fora da lista.",
  "core.platform.facebook.note":
    "Só entra com conexão criptografada (RTMPS). O modo antigo sem proteção saiu de cena — aqui já vai do jeito certo.",
  "core.platform.instagram.note":
    "O Instagram não recebe transmissão de fora oficialmente — use um serviço que gere uma URL RTMP pro seu perfil e cole a URL e a chave aqui. Ainda é experimental e pode falhar.",
  "core.platform.kick.note":
    "A chave sai do painel de criador da Kick. A URL já vem preenchida com o servidor padrão — se o seu painel mostrar outra, é só trocar aqui.",
  "core.platform.tagline.custom": "Qualquer servidor RTMP ou RTMPS",
  "core.platform.tagline.facebook": "Live pra página ou perfil",
  "core.platform.tagline.instagram":
    "Vídeo em pé — sem entrada oficial, pode falhar",
  "core.platform.tagline.kick": "No estilo da Twitch",
  "core.platform.tagline.tiktok": "Vídeo em pé — precisa de conta liberada",
  "core.platform.tagline.twitch": "A live de sempre",
  "core.platform.tagline.x": "A chave sai do Media Studio",
  "core.platform.tagline.youtube": "Aguenta qualidade alta numa boa",
  "core.platform.tiktok.note":
    "Vídeo em pé (720×1280, formato de celular). Pra transmitir, a TikTok precisa liberar sua conta — e nem todo mundo consegue a chave sozinho.",
  "core.platform.twitch.note":
    "Sem ser parceiro, a Twitch aguenta uns 6000 kbps. O servidor dela mais perto daqui fica em São Paulo — quanto mais perto, menos engasgo.",
  "core.platform.x.note":
    "A URL e a chave saem do Media Studio do X (aba Producer) — o link aqui embaixo te leva lá.",
  "core.platform.youtube.note":
    "Peça pro seu OBS mandar um keyframe (quadro que reinicia a imagem) a cada 2 s — no máximo 4 s.",
  "core.profile.default.name": "Padrão",
  "core.target.issue.badUrl": "URL inválida — use rtmp:// ou rtmps://",
  "core.target.issue.noKey": "sem chave",
  "core.target.issue.noName": "nome vazio",
  "core.target.issue.noUrl": "URL não definida",

  "encoding.band.cta.hybridOk": "Usar o Esperto — cabe na sua banda",
  "encoding.band.cta.hybridWarn": "Usar o Esperto — fica no limite, mas passa",
  "encoding.band.fix.passthrough":
    "Baixe a **Taxa de bits no OBS** ({link}) ou tire uma plataforma.",
  "encoding.band.fix.passthrough.link": "ver o guia →",
  "encoding.band.fix.tuning":
    "Baixe a qualidade no {link} ou tire uma plataforma.",
  "encoding.band.fix.tuning.link": "ajuste fino",
  "encoding.band.over.body":
    "Este modo pede **{bitrate}** de upload, mas a sua internet mediu **{mbps} Mbps**. Vai engasgar no meio da live.",
  "encoding.card.upload.label": "Upload",
  "encoding.close": "Fechar",
  "encoding.encoder.cpu": "Processador (x264)",
  "encoding.encoder.gpu": "Placa de vídeo ({label})",
  "encoding.encoders.error":
    "Não consegui ver o que esta máquina tem pra recodificar — tenta de novo.",
  "encoding.encoders.loading": "Vendo o que esta máquina tem…",
  "encoding.encoders.noHw":
    "Sem placa de vídeo por aqui — funciona no processador, só pesa mais.",
  "encoding.encoders.title": "O que recodifica nesta máquina",
  "encoding.encoders.unavailable.sr": "(indisponível nesta máquina)",
  "encoding.empty.cta": "Ligar uma plataforma",
  "encoding.empty.title": "Nenhuma plataforma ligada",
  "encoding.fit.bad": "acima da sua banda",
  "encoding.fit.ok": "cabe folgado na sua banda",
  "encoding.fit.warn": "no limite da sua banda",
  "encoding.guide.badge.redo": "eu refaço",
  "encoding.guide.copy.suffix": "— recebem **exatamente** o que sai do OBS",
  "encoding.guide.done": "Deixei o OBS certinho",
  "encoding.guide.encoder.error":
    "Não consegui ver os encoders desta máquina — tenta de novo em Qualidade.",
  "encoding.guide.encoder.checking": "Verificando a placa de vídeo…",
  "encoding.guide.encoder.cpuOnly": "Processador — é o que essa máquina tem",
  "encoding.guide.noPlatforms":
    "(nenhuma plataforma ativa ainda — os números abaixo assumem 1080p)",
  "encoding.guide.nohw.fps30":
    "Sem placa de vídeo, seu PC pode penar em {res}30: se a live engasgar ou o jogo travar, baixe a saída pra 720p (aba Vídeo) e, fora jogo muito rápido, ninguém nota.",
  "encoding.guide.nohw.fps60":
    "Sem placa de vídeo, seu PC pode penar em {res}60: se a live engasgar ou o jogo travar, baixe o FPS pra 30 (aba Vídeo) — pesa quase metade e, fora jogo muito rápido, ninguém nota.",
  "encoding.guide.path.lede": "O OBS encoda seu vídeo **uma vez**. Daí:",
  "encoding.guide.path.title": "O que cada plataforma recebe hoje",
  "encoding.guide.row.bitrate": "Taxa de bits",
  "encoding.guide.row.bitrate.noteCopy": "acima disso, {platform} trava a live",
  "encoding.guide.row.bitrate.noteFree":
    "quanto melhor o sinal, melhor a saída",
  "encoding.guide.row.encoder": "Encoder",
  "encoding.guide.row.keyframe": "Intervalo de quadro-chave",
  "encoding.guide.row.rateControl": "Controle de taxa",
  "encoding.guide.row.video": "Vídeo (aba Vídeo)",
  "encoding.guide.row.video.note720":
    "suas plataformas saem em 720p — mandar mais que isso só pesa no PC, sem ganho",
  "encoding.guide.row.video.noteFullHd":
    "mesma resolução da saída — evita borrar a imagem",
  "encoding.guide.setup.title":
    "Configure assim: OBS → Configurações → **Saída**",
  "encoding.guide.simpleMode":
    "No modo **Simples** do OBS, só bitrate e encoder aparecem — já resolve. Esses ajustes são na mão mesmo.",
  "encoding.guide.title": "Qualidade certa no OBS",
  "encoding.guide.why.cbr":
    "**CBR + quadro-chave 2 s** é exigência das plataformas — fora disso a live buferiza pros espectadores.",
  "encoding.guide.why.changed.strong": "Mudou as plataformas?",
  "encoding.guide.why.changed.text":
    "Volta aqui — os números acima acompanham a sua config.",
  "encoding.guide.why.onepass.strong": "Uma passada só.",
  "encoding.guide.why.onepass.text":
    "Refazer o vídeo à toa perde qualidade de graça.",
  "encoding.header.subtitle":
    "Quanta qualidade sai pra cada plataforma — e quanto sua máquina vai suar por isso.",
  "encoding.header.title": "Qualidade",
  "encoding.load.label": "Peso no PC (estimado)",
  "encoding.load.word.easy": "tranquilo",
  "encoding.load.word.heavy": "pega pesado",
  "encoding.load.word.max": "no limite",
  "encoding.load.word.warm": "esquenta",
  "encoding.mode.hybrid.desc":
    "Ajusta cada plataforma só onde precisa. Decide sozinho.",
  "encoding.mode.hybrid.tag": "Recomendado",
  "encoding.mode.hybrid.title": "Esperto",
  "encoding.mode.passthrough.desc":
    "A mesma imagem vai pra todas as plataformas, no mesmo padrão.",
  "encoding.mode.passthrough.tag": "Mais leve",
  "encoding.mode.passthrough.title": "Na lata",
  "encoding.mode.perPlatform.desc":
    "Melhor imagem possível pra cada plataforma, mas é o mais pesado.",
  "encoding.mode.perPlatform.tag": "Máx. qualidade",
  "encoding.mode.perPlatform.title": "Caprichado",
  "encoding.obs.guideLink": "Ver o guia completo do OBS →",
  "encoding.obs.lcd":
    "Plataformas **em cópia** precisam do OBS em **~{bitrate}** — é o máximo que **{platform}** aceita.",
  "encoding.obs.noCopy":
    "Nenhuma plataforma **em cópia** agora: quanto melhor o sinal do OBS, melhor a saída.",
  "encoding.obs.path": "No OBS: Configurações → Saída → Taxa de bits. ",
  "encoding.sessions.over.hybrid":
    "Este modo pede **{n} recodificações na placa de vídeo** ao mesmo tempo, mas ela deve aguentar umas **{max}**. Pode falhar no meio da live — volte algumas plataformas pra **Copiar** no ajuste fino.",
  "encoding.sessions.over.other":
    "Este modo pede **{n} recodificações na placa de vídeo** ao mesmo tempo, mas ela deve aguentar umas **{max}**. Pode falhar no meio da live — use o **Esperto** ou tire uma plataforma.",
  "encoding.target.bitrate.aria": "Bitrate de {platform} em kbps",
  "encoding.target.bitrate.close": "fechar",
  "encoding.target.bitrate.edit": "ajustar número",
  "encoding.target.bitrate.range": "entre {min} e {max}",
  "encoding.target.bitrate.useRecommended": "usar recomendado ({kbps})",
  "encoding.target.codecReason":
    "Convertido pra H.264 porque {platform} não aceita {codec}.",
  "encoding.target.copy.badge": "em cópia",
  "encoding.target.copy.body":
    "A qualidade se define no OBS (bitrate, resolução, fps).",
  "encoding.target.copy.codecWarn":
    "⚠ {platform} não aceita {codec} em cópia — troque pra “Recodificar”",
  "encoding.target.copy.headline": "vai exatamente como sai do OBS",
  "encoding.target.copy.resolution": "resolução e fps: os do OBS",
  "encoding.target.copy.verticalWarn":
    "⚠ vai sair torta aqui — troque pra “Recodificar”",
  "encoding.target.encoder.aria": "Quem recodifica em {platform}",
  "encoding.target.encoder.auto": "Automático",
  "encoding.target.encoder.hint":
    "A placa de vídeo poupa o processador. O processador entrega a melhor imagem, mas pesa mais no PC.",
  "encoding.target.encoder.label": "Quem recodifica",
  "encoding.target.encoder.uses": "usa {encoder}",
  "encoding.target.override.auto.copy": "Auto (copia)",
  "encoding.target.override.auto.transcode": "Auto (recodifica)",
  "encoding.target.override.copy": "Copiar",
  "encoding.target.override.transcode": "Recodificar",
  "encoding.target.quality.custom": "personalizado",
  "encoding.target.quality.hint":
    "Imagem melhor pede mais upload. O Padrão é o recomendado da plataforma.",
  "encoding.target.quality.label": "Qualidade da imagem",
  "encoding.target.quality.summary": "{stop} · {bitrate} · {link}",
  "encoding.target.reframe": "Enquadrar 9:16",
  "encoding.target.stop.eco": "Econômico",
  "encoding.target.stop.sharp": "Bonitão",
  "encoding.target.stop.standard": "Padrão",
  "encoding.tuning.advanced": "(avançado)",
  "encoding.tuning.noPlatforms":
    "Nenhuma plataforma ativa. Ative uma em Plataformas pra ajustar a qualidade dela.",
  "encoding.tuning.passthrough.empty":
    "No **Na lata** não tem o que ajustar — a qualidade se define no OBS. ",
  "encoding.tuning.passthrough.guideLink": "Ver o guia do OBS →",
  "encoding.tuning.title": "Ajuste fino por plataforma",
  "encoding.upload.measure.error":
    "Não consegui medir o upload — sem internet?",
  "encoding.upload.measureAgain": "medir de novo",
  "encoding.upload.measureNow": "medir agora",
  "encoding.upload.measured": "Sua internet sobe **~{mbps} Mbps**. ",
  "encoding.upload.measuring": "medindo…",
  "encoding.upload.onair": "A medição fica pra depois da live.",
  "encoding.upload.unmeasured": "Ainda não medi sua internet. ",
  "encoding.vertical.cta.auto": "Voltar pro Auto — ajusta em pé",
  "encoding.vertical.cta.hybrid": "Usar o Esperto — ele arruma isso sozinho",
  "encoding.vertical.warn.copy":
    "Em cópia vai o vídeo deitado pra **{platforms}**, que só aceita vídeo em pé — a live vai sair torta ou nem entrar.",
  "encoding.vertical.warn.join": " e ",
  "encoding.vertical.warn.passthrough":
    "Na lata manda o vídeo deitado pra **{platforms}**, que só aceita vídeo em pé — a live vai sair torta ou nem entrar.",
  "encoding.wizard.cta.connecting": "Conectando…",
  "encoding.wizard.cta.done": "Fechar o guia",
  "encoding.wizard.cta.retry": "Tentar de novo",
  "encoding.wizard.error.auth.tip1":
    "Pegue a senha certa no OBS: Ferramentas → Configurações do servidor WebSocket → Mostrar informações da conexão.",
  "encoding.wizard.error.auth.tip2":
    "Cole ela no passo 2 aqui em cima e tente de novo.",
  "encoding.wizard.error.auth.tip3":
    "Se “Habilitar autenticação” estiver desmarcado no OBS, é porque não tem senha — deixe o campo vazio.",
  "encoding.wizard.error.auth.title": "A senha do WebSocket não bateu.",
  "encoding.wizard.error.details": "Ver detalhe técnico",
  "encoding.wizard.error.generic.tip1":
    "Vê se o OBS tá aberto e com o WebSocket ligado (Ferramentas → Configurações do servidor WebSocket).",
  "encoding.wizard.error.generic.tip2":
    "Sem estresse: dá pra configurar na mão logo abaixo.",
  "encoding.wizard.error.generic.title":
    "Não consegui configurar o OBS sozinha.",
  "encoding.wizard.error.notfound.tip1": "O OBS tá aberto aí no seu PC?",
  "encoding.wizard.error.notfound.tip2":
    "O WebSocket tá ligado? Ferramentas → Configurações do servidor WebSocket → Ativar servidor WebSocket.",
  "encoding.wizard.error.notfound.tip3": "A porta continua a padrão, 4455?",
  "encoding.wizard.error.notfound.tip4":
    "Algum firewall pode estar barrando a conexão — libere o OBS pra mim.",
  "encoding.wizard.error.notfound.title": "Não achei o OBS pra conectar.",
  "encoding.wizard.manual.key": "Chave de transmissão",
  "encoding.wizard.manual.lede":
    "Na mão também é rápido. No OBS: **Configurações → Transmissão → Serviço “Personalizado”** e cole estes dois campos:",
  "encoding.wizard.manual.lede.other":
    "No seu programa, procura nas configurações de transmissão a opção de **servidor personalizado (RTMP)** e cola estes dois campos:",
  "encoding.wizard.manual.lede.streamlabs":
    "No Streamlabs, abre as configurações de transmissão, clica em **Transmitir para ingestão personalizada** (em inglês, **Stream to custom ingest**) e cola estes dois campos:",
  "encoding.wizard.manual.note.autostart":
    "Com isso colado, na hora do **BORA AO VIVO** eu tento dar o play no OBS pra você — se nada acontecer, dê **Iniciar transmissão** nele.",
  "encoding.wizard.manual.note.manual":
    "Colou os dois no OBS? Então ele já aponta pra Corneta — sem WebSocket nenhum no meio.",
  "encoding.wizard.manual.note.other":
    "Na hora da live, aperta **BORA AO VIVO** aqui primeiro e depois inicia a transmissão no seu programa.",
  "encoding.wizard.manual.note.streamlabs":
    "Na hora da live, aperta **BORA AO VIVO** aqui primeiro e depois inicia a transmissão no Streamlabs.",
  "encoding.wizard.manual.server": "Servidor",
  "encoding.wizard.manual.toggle": "Prefiro configurar na mão",
  "encoding.wizard.ok.autostart":
    "Conectado! O OBS já aponta pra Corneta. Quando você der **BORA AO VIVO**, eu mando o OBS transmitir sozinho.",
  "encoding.wizard.ok.manual":
    "Conectado! O OBS já aponta pra Corneta. Na hora da live, é só clicar **Iniciar transmissão** no OBS.",
  "encoding.wizard.step2.body":
    "Se **Habilitar autenticação** estiver marcado, clique em **Mostrar informações da conexão**, copie e cole aqui. Sem senha? Deixe vazio.",
  "encoding.wizard.step2.placeholder": "senha do WebSocket",
  "encoding.wizard.step2.title": "Senha (se tiver)",
  "encoding.wizard.subtitle": "A Corneta configura o OBS sozinha.",
  "encoding.wizard.title": "Conectar ao OBS",

  "golive.band.test": "Medir agora",
  "golive.band.test.disabledTitle":
    "A live tá subindo — medir agora ia roubar banda dela",
  "golive.band.testing": "Testando…",
  "golive.bar.dismiss.aria": "Dispensar o aviso",
  "golive.bar.down": "{n} plataforma(s) fora",
  "golive.bar.error.aria": "Abrir o painel ao vivo — a transmissão caiu",
  "golive.bar.error.hint": "clica aqui pra ver o que houve e tentar de novo",
  "golive.bar.error.title": "A transmissão caiu",
  "golive.bar.onAir": "no ar",
  "golive.bar.open.aria": "Abrir o painel ao vivo",
  "golive.bar.panel": "Painel",
  "golive.bar.protection.bitrate": "Auto-bitrate",
  "golive.bar.protection.brb": "JÁ VOLTO",
  "golive.bar.connectingTargets": "OBS conectado · conectando às plataformas…",
  "golive.bar.waitingObs": "Aguardando o OBS…",
  "golive.bar.watching": "assistindo",
  "golive.block.updating":
    "A Corneta está atualizando. Espere ela reabrir antes de começar a live.",
  "golive.brb.back": "Voltei!",
  "golive.brb.now": "JÁ VOLTO agora",
  "golive.brb.title.back": "Tira o aviso do ar e volta pro seu conteúdo",
  "golive.brb.title.on": "Põe a tela “JÁ VOLTO” no ar (com o mic mudo)",
  "golive.brb.toast.back": "Voltou! Conteúdo no ar de novo",
  "golive.brb.toast.on": "JÁ VOLTO no ar — pode ir tranquilo, o mic tá mudo",
  "golive.cancel": "Cancelar",
  "golive.checkup.checking": "verificando…",
  "golive.checkup.encoder": "Encoder disponível",
  "golive.checkup.obsPointing": "OBS apontando pra Corneta",
  "golive.checkup.state.bad": "com problema",
  "golive.checkup.state.ok": "feito",
  "golive.checkup.state.warn": "falta",
  "golive.checkup.tip":
    "No OBS, em {caminho}, confira {taxa} e {keyframe}. O modo Simples não mostra o intervalo de keyframes, e o YouTube costuma pedir 2 s.",
  "golive.checkup.tip.keyframe": "Intervalo de keyframes: 2",
  "golive.checkup.tip.path":
    "Configurações → Saída → Modo de saída: Avançado → aba Transmissão",
  "golive.checkup.tip.rateControl": "Controle de taxa: CBR",
  "golive.cta": "BORA AO VIVO",
  "golive.cta.aria": "Bora ao vivo",
  "golive.error.body": "A transmissão parou. Vê os logs ou tenta de novo.",
  "golive.error.errorId": "ID do erro",
  "golive.error.logs": "Ver logs",
  "golive.error.operationId": "ID da operação",
  "golive.error.retry": "Tentar de novo",
  "golive.error.title": "Não consegui deixar sua live no ar",
  "golive.header.subtitle":
    "Confere se tá tudo pronto, dá um título e entra no ar em todas de uma vez.",
  "golive.header.title": "Ao vivo",
  "golive.machine.label": "Máquina",
  "golive.marker.button": "Marcar momento",
  "golive.marker.title": "Cravar um marcador no relatório",
  "golive.marker.titleShortcut":
    "Cravar um marcador no relatório (atalho: {shortcut})",
  "golive.obs.check": "Verificar OBS",
  "golive.obs.field.key": "Chave de transmissão",
  "golive.obs.field.server": "Servidor",
  "golive.obs.fixForMe": "Configura pra mim",
  "golive.obs.hint": "No OBS: {caminho} e cole os dois campos abaixo.",
  "golive.obs.hint.path":
    "Configurações → Transmissão → Serviço “Personalizado”",
  "golive.obs.key.note":
    "Essa chave é só entre o OBS e a Corneta — não é de nenhuma plataforma.",
  "golive.obs.qualityGuide": "Qual a melhor qualidade pro OBS? Guia rápido →",
  "golive.obs.startStreamingButton": "Iniciar transmissão",
  "golive.onlyWhenLive": "Disponível quando estiver no ar",
  "golive.preflight.body":
    "Dá pra entrar no ar mesmo assim — a live só começa quando o OBS mandar o vídeo.",
  "golive.preflight.goAnyway": "Ir assim mesmo",
  "golive.preflight.title": "O OBS ainda não tá apontando pra cá",
  "golive.rescue.authFailed":
    "Achei o OBS, mas a senha do WebSocket não bateu — confere em Configurações → OBS.",
  "golive.rescue.body": "Ele tá aberto? Deu {botao}?",
  "golive.rescue.notPointing":
    "Achei o OBS, mas ele não tá apontando pra Corneta.",
  "golive.rescue.notReachable":
    "Não achei o OBS por aqui — parece fechado ou sem o WebSocket ligado.",
  "golive.rescue.title": "O OBS ainda não conectou",
  "golive.security.bitrate.desc":
    "se a internet apertar, baixo a qualidade antes de a live travar",
  "golive.security.bitrate.desc.off":
    "se a internet apertar, a live trava em vez de só baixar a qualidade",
  "golive.security.bitrate.label": "Auto-bitrate",
  "golive.security.blackScreen.desc":
    "te aviso se a imagem do OBS ficar toda preta por mais de 10 s",
  "golive.security.blackScreen.desc.off":
    "se a captura apagar, ninguém te avisa que a live tá preta",
  "golive.security.blackScreen.label": "Alerta de tela preta",
  "golive.security.brb.desc":
    "se o OBS cair, corto pro JÁ VOLTO e a live nem pisca",
  "golive.security.brb.desc.off":
    "se o OBS cair, a galera fica olhando uma tela congelada",
  "golive.security.brb.label": "JÁ VOLTO",
  "golive.security.frozen.desc":
    "te aviso se a imagem do OBS ficar parada por mais de 20 s",
  "golive.security.frozen.desc.off":
    "se a captura travar, ninguém te avisa que a imagem congelou",
  "golive.security.frozen.label": "Alerta de imagem congelada",
  "golive.security.loudness.desc": "acerto o seu volume sozinha",
  "golive.security.loudness.label": "Normalizador de áudio",
  "golive.security.silent.desc":
    "te aviso se não sair som nenhum do OBS por mais de 30 s",
  "golive.security.silent.desc.off":
    "se o microfone mutar no fio, ninguém te avisa que a live tá sem som",
  "golive.security.silent.label": "Alerta de live sem som",
  "golive.blackScreen.body":
    "Faz mais de 10 s que a imagem do OBS tá toda preta. Confira a cena e a captura do jogo ou da tela — quando a imagem voltar, este aviso some sozinho.",
  "golive.blackScreen.title": "Sua live tá com a tela preta",
  "golive.frozen.body":
    "Faz mais de 20 s que a imagem do OBS não mexe. Confira a captura do jogo ou da câmera — quando a imagem voltar a mexer, este aviso some sozinho.",
  "golive.frozen.title": "A imagem da sua live congelou",
  "golive.silent.body":
    "Faz mais de 30 s que não sai som nenhum do OBS. Confira o microfone (o botão no fio também) e o áudio do jogo — quando o som voltar, este aviso some sozinho.",
  "golive.silent.title": "Sua live tá sem som",
  "golive.watch.dismiss": "É de propósito",
  "golive.signalLost.body":
    "Pros espectadores a tela congelou. Confira o OBS (fechou? parou de transmitir?) — quando o sinal voltar, eu retomo sozinha.",
  "golive.signalLost.title": "O sinal do OBS sumiu — sua live tá sem imagem",
  "golive.starting.autoObs":
    "Chamei o OBS pra transmitir — se esta tela não mudar, dê {botao} nele.",
  "golive.starting.manualObs":
    "No OBS, clique {botao} — a Corneta entra no ar sozinha.",
  "golive.starting.connectingTargets":
    "OBS conectado — abrindo as plataformas…",
  "golive.starting.waiting": "Aguardando o OBS conectar…",
  "golive.stat.bitrate": "Bitrate",
  "golive.stat.drops": "Quedas",
  "golive.stat.fps": "FPS",
  "golive.stat.uptime": "No ar",
  "golive.state.brb": "JÁ VOLTO no ar",
  "golive.state.connecting": "Conectando",
  "golive.state.error": "Erro",
  "golive.state.idle": "Aguardando",
  "golive.state.live": "No ar",
  "golive.state.paused": "Pausado",
  "golive.state.reconnecting": "Reconectando",
  "golive.state.signalLost": "Sem sinal do OBS",
  "golive.state.waiting": "Aguardando sinal",
  "golive.stop": "Cortar transmissão",
  "golive.stop.confirm": "Cortar mesmo? (clica de novo)",
  "golive.streamInfo.applied": "Atualizei o título em {n} plataforma(s)",
  "golive.streamInfo.apply": "Mandar pras plataformas",
  "golive.streamInfo.game.placeholder": "Jogo / categoria (opcional)",
  "golive.streamInfo.game.suggestions": "Categorias encontradas",
  "golive.streamInfo.profile.label": "Perfil",
  "golive.streamInfo.profile.locked":
    "Dá pra trocar de perfil quando a live acabar",
  "golive.streamInfo.needTitle": "Digite um título",
  "golive.streamInfo.partial": "{ok}/{total} ok — veja os detalhes",
  "golive.streamInfo.signIn": "Entrar na conta →",
  "golive.streamInfo.teaser":
    "Entre na sua conta e defina o título (e o jogo) de todas as plataformas daqui — sem abrir Studio nem dashboard.",
  "golive.streamInfo.title": "Título da live",
  "golive.streamInfo.title.placeholder":
    "Título da transmissão (vale pra todas)",
  "golive.streamInfo.youtubeAuto.desc":
    " — a Corneta cria a transmissão no BORA AO VIVO, sem abrir o Studio.",
  "golive.streamInfo.youtubeAuto.title": "YouTube automático",
  "golive.streamInfo.youtubeKids.desc":
    " — o YouTube desliga o chat da live. Marque só se for feito para crianças.",
  "golive.streamInfo.youtubeKids.title": "É conteúdo para crianças",
  "golive.streamInfo.youtubeNote":
    "No YouTube dá pra mudar só o {titulo} (não o jogo).",
  "golive.streamInfo.youtubePrivacy.label": "Quem vê a live",
  "golive.streamInfo.youtubePrivacy.private": "Privada (só você)",
  "golive.streamInfo.youtubePrivacy.public": "Pública",
  "golive.streamInfo.youtubePrivacy.unlisted":
    "Não listada (só quem tem o link)",
  "golive.target.openChannel.aria": "Abrir o canal de {nome}",
  "golive.target.openChannel.title": "Abrir o canal na plataforma",
  "golive.target.pause": "Pausar",
  "golive.target.pause.title": "Pausar esta plataforma",
  "golive.target.platform.confirmed":
    "{platform} confirmou que você está no ar",
  "golive.target.platform.fix": "Corrigir agora",
  "golive.target.platform.fix.title":
    "A Corneta recodifica este destino até o fim da live. Ele passa uns segundos em Reconectando e usa mais GPU ou CPU.",
  "golive.target.platform.guide.audio":
    "No OBS: Configurações → Áudio → Taxa de amostragem: 48 kHz, e Configurações → Saída → Taxa de bits do áudio: 160.",
  "golive.target.platform.guide.bitrate":
    "No OBS: Configurações → Saída → Taxa de bits do vídeo (no modo Avançado, aba Transmissão → Taxa de bits). Use o valor que a plataforma recomenda para a sua resolução e FPS.",
  "golive.target.platform.guide.frameRate":
    "No OBS: Configurações → Vídeo → Valores comuns de FPS: 30 ou 60.",
  "golive.target.platform.guide.keyframes":
    "No OBS: Configurações → Saída → Modo de saída: Avançado → aba Transmissão → Intervalo de keyframes: 2. O modo Avançado guarda o codificador e a taxa de bits à parte: confira os dois.",
  "golive.target.platform.guide.other":
    "No OBS, confira Configurações → Saída e Configurações → Vídeo: a plataforma pediu um ajuste de configuração.",
  "golive.target.platform.guide.resolution":
    "No OBS: Configurações → Vídeo → Resolução de saída (escala): 1920x1080 ou 1280x720.",
  "golive.target.platform.guide.toggle": "Como evitar no OBS",
  "golive.target.platform.issue":
    "{platform} confirmou a live, mas avisa: {issue}",
  "golive.target.platform.notLive":
    "{platform} ainda não mostra sua live. Confira a chave e o canal.",
  "golive.target.platform.reencoded":
    "Recodificado pela Corneta até o fim da live.",
  "golive.target.platform.reencodedPending":
    "Recodificado pela Corneta. O aviso da plataforma pode levar alguns minutos para sumir.",
  "golive.target.platform.transcoded":
    "A Corneta já recodifica este destino: ajuste o preset dele em Qualidade.",
  "golive.target.platform.transcoded.open": "Abrir Qualidade",
  "golive.target.platform.topic.audio": "áudio fora do recomendado",
  "golive.target.platform.topic.bitrateHigh": "bitrate acima do recomendado",
  "golive.target.platform.topic.bitrateLow": "bitrate abaixo do recomendado",
  "golive.target.platform.topic.frameRate": "FPS fora do recomendado",
  "golive.target.platform.topic.keyframes":
    "intervalo de quadros-chave fora do recomendado (use 2 s)",
  "golive.target.platform.topic.other": "configuração fora do recomendado",
  "golive.target.platform.topic.resolution": "resolução fora do recomendado",
  "golive.target.platform.topic.signal": "o sinal está fraco",
  "golive.target.platform.topic.slowUpload":
    "o vídeo está chegando devagar; sua conexão pode estar no limite",
  "golive.target.resume": "Retomar",
  "golive.target.resume.title": "Retomar esta plataforma",
  "golive.target.retry": "Tentar de novo",
  "golive.target.swapKey": "Trocar a chave →",
  "golive.timer.onAir": "no ar",
  "golive.toast.canceled": "Cancelei — você não chegou a entrar no ar.",
  "golive.toast.live": "No ar! A corneta tá tocando 📣",
  "golive.toast.marker.failed":
    "Não deu pra marcar no VOD {platform} agora. No relatório ficou.",
  "golive.toast.marker.reconnect":
    "Não deu pra marcar no VOD {platform}: reconecte a conta em Plataformas. No relatório ficou.",
  "golive.toast.marker.unavailable":
    "Não deu pra marcar no VOD {platform}: só dá quando a live fica salva no canal (VOD ligado). No relatório ficou.",
  "golive.toast.markerSaved": "Marquei o momento 📍 — aparece no relatório",
  "golive.toast.markerSavedOn":
    "Marquei o momento 📍 — tá no relatório e no VOD {platforms}",
  "golive.toast.obsPlay": "Mandei o OBS transmitir — entrando no ar…",
  "golive.toast.obsPlayFailed":
    "Não consegui dar play no OBS — dê play manualmente.",
  "golive.toast.obsPlayFailed.action": "Configurar OBS",
  "golive.toast.serverUp": "Servidor no ar! Agora é só dar play no OBS",
  "golive.obs.openSetup": "Abrir a configuração",
  "golive.toast.serverUp.byHand":
    "Servidor no ar! Agora inicia a transmissão no {app}",
  "golive.toast.reencoding":
    "{target}: a Corneta recodifica este destino até o fim da live.",
  "golive.toast.startFailed": "Não consegui entrar no ar: {erro}",
  "golive.toast.stopped": "Cortou! Tá fora do ar 👋",
  "golive.toast.stopped.action": "Ver relatório",
  "golive.toast.uploadTestFailed":
    "Não consegui medir o upload — sem internet?",
  "golive.viewers.label": "assistindo",

  "obs.video.adjusted": "O OBS está em {current}, com um ajuste da Corneta.",
  "obs.video.advancedBitrate":
    "No modo avançado de saída, a Corneta não mexe no bitrate: confira no OBS, em Configurações → Saída, se ele está em até {kbps} kbps.",
  "obs.video.applied":
    "Ajustei o OBS para {proposal}. Dá pra desfazer quando quiser.",
  "obs.video.apply": "Ajustar o OBS",
  "obs.video.format": "{w}×{h} a {fps} fps",
  "obs.video.formatKbps": "{w}×{h} a {fps} fps e {kbps} kbps",
  "obs.video.ok":
    "O OBS manda {current}, que já cabe em todos os destinos ativos.",
  "obs.video.over":
    "O OBS manda {current}. Pra todos os destinos ativos receberem sem recodificar, o ideal é {proposal}.",
  "obs.video.title": "Vídeo do OBS",
  "obs.video.undo": "Desfazer",

  "platforms.about.blog.sub": "Meu blog e meus projetos.",
  "platforms.about.footer.made":
    "Corneta é grátis e de código aberto. Feita com {heart} e código.",
  "platforms.about.hero.body":
    "Fiz a Corneta pra matar um perrengue meu: um stream do OBS vira live na Twitch, YouTube, Kick e cia. de uma vez só — grátis.",
  "platforms.about.hero.title": "Oi, sou o Petro",
  "platforms.about.legal.privacy": "Política de Privacidade",
  "platforms.about.legal.terms": "Termos de Uso",
  "platforms.about.replayTour": "Refazer a configuração inicial",
  "platforms.about.site.sub": "Site oficial, dúvidas e download.",
  "platforms.about.title": "Sobre",
  "platforms.about.version": "Corneta v{version} · multi-stream",
  "platforms.add": "Adicionar",
  "platforms.chatBridge.ask": "Quer o chat {platform} aqui na Corneta também?",
  "platforms.chatBridge.cta": "Configurar",
  "platforms.empty.body":
    "Sua corneta ainda não aponta pra lugar nenhum. Bora colocar a primeira plataforma?",
  "platforms.empty.cta": "Adicionar plataforma",
  "platforms.empty.title": "Cadê as plataformas?",
  "platforms.key.cancelEdit": "Cancelar a troca da chave",
  "platforms.key.change": "Trocar",
  "platforms.key.fetch": "Pegar da conta",
  "platforms.key.fetchTitle":
    "Busca a chave da conta @{login} na Twitch e guarda no cofre",
  "platforms.key.fetchTitleKick":
    "Busca a chave da sua conta na Kick e guarda no cofre",
  "platforms.key.fetchedToast": "Chave de @{login} guardada no cofre 🔒",
  "platforms.key.fetchedToastAccount":
    "Chave da sua conta guardada no cofre 🔒",
  "platforms.key.hide": "Ocultar a chave",
  "platforms.key.pasteSave": "Colar e salvar",
  "platforms.key.pasteSaveTitle":
    "Cola da área de transferência e já guarda no cofre",
  "platforms.key.pastedUrlOnly":
    "Isso é o endereço do servidor, não a chave — cole a stream key que fica ao lado dele no painel 🔑",
  "platforms.key.placeholder":
    "Cole a chave de transmissão (stream key) que a plataforma te deu",
  "platforms.key.remove": "Remover",
  "platforms.key.removeConfirm": "Remover mesmo?",
  "platforms.key.removeFailed": "Não consegui remover a chave: {err}",
  "platforms.key.removed": "Tirei a chave do cofre",
  "platforms.key.save": "Salvar",
  "platforms.key.saveFailed": "Não consegui guardar a chave: {err}",
  "platforms.key.saved": "Chave no cofre",
  "platforms.key.savedToast": "Chave guardada no cofre 🔒",
  "platforms.key.show": "Mostrar a chave",
  "platforms.key.strippedUrl":
    "Isso parecia a URL completa — guardei só a chave 👍",
  "platforms.mesa.art.invite": "Convite",
  "platforms.mesa.art.you": "Você",
  "platforms.mesa.cam.off": "Sem vídeo",
  "platforms.mesa.cam.on": "Câmera",
  "platforms.mesa.camOn": "Liguei sua câmera",
  "platforms.mesa.cameraLabel": "Câmera",
  "platforms.mesa.conn.connecting": "ligando…",
  "platforms.mesa.conn.dropped": "caiu",
  "platforms.mesa.conn.left": "saiu",
  "platforms.mesa.conn.live": "no ar",
  "platforms.mesa.demoNotice":
    "Modo demonstração — a Mesa de verdade só roda no app instalado. Aqui dá pra testar a câmera e ver a interface.",
  "platforms.mesa.deviceDefault": "Padrão",
  "platforms.mesa.full.body":
    "No P2P direto cada câmera sai pra todo mundo — a conta de conexões explode e seu upload vai no talo passando de ~5. Modo servidor (SFU) pra mesas grandes tá vindo.",
  "platforms.mesa.full.title": "Mesa cheia pesa no upload",
  "platforms.mesa.full.uploadLabel": "seu upload",
  "platforms.mesa.full.uploadValue": "no talo",
  "platforms.mesa.grid.count": "Na Mesa ({n})",
  "platforms.mesa.grid.self": "{name} (você)",
  "platforms.mesa.guest": "convidado",
  "platforms.mesa.guestDefaultName": "Convidado",
  "platforms.mesa.hideSelfAria": "Esconder minha câmera na grade",
  "platforms.mesa.hideSelfLabel": "esconder minha câmera na grade",
  "platforms.mesa.host.body":
    "Você vira o host. A Corneta gera um convite — manda pra galera, eles entram, e as câmeras chegam direto na sua máquina.",
  "platforms.mesa.host.cta": "Abrir a Mesa",
  "platforms.mesa.host.title": "Criar uma Mesa",
  "platforms.mesa.hostDefaultName": "Host",
  "platforms.mesa.invite.body":
    "Manda esse código pra galera entrar. Na mesma rede conecta na hora; pela internet, só se der pra chegar no seu PC de fora.",
  "platforms.mesa.invite.label": "Convite",
  "platforms.mesa.invite.title": "Convite da Mesa",
  "platforms.mesa.join.body":
    "Recebeu um convite? Cola aqui pra entrar na Mesa de outro streamer.",
  "platforms.mesa.join.cta": "Entrar",
  "platforms.mesa.join.note":
    "Por enquanto funciona na mesma rede (ou com o host acessível pela internet) — relay tá vindo.",
  "platforms.mesa.join.title": "Entrar numa Mesa",
  "platforms.mesa.leave": "Sair da Mesa",
  "platforms.mesa.mic.off": "Mudo",
  "platforms.mesa.mic.on": "Mic",
  "platforms.mesa.micLabel": "Microfone",
  "platforms.mesa.muted": "mudo",
  "platforms.mesa.nameLabel": "Seu nome na Mesa",
  "platforms.mesa.namePlaceholder": "ex.: Pitrol",
  "platforms.mesa.obs.add": "Adicionar no OBS",
  "platforms.mesa.obs.body":
    "Entra como Browser Source na sua cena atual, cada um num slot fixo. É só posicionar.",
  "platforms.mesa.obs.remove": "Tirar do OBS",
  "platforms.mesa.obs.title": "Levar a Mesa pro OBS",
  "platforms.mesa.obs.waitTitle":
    "Conectando à Mesa… libero assim que conectar",
  "platforms.mesa.openCam": "Ligar minha câmera",
  "platforms.mesa.privacy.camera": "Abrir privacidade (câmera)",
  "platforms.mesa.privacy.mic": "Abrir privacidade (microfone)",
  "platforms.mesa.retry": "Tentar de novo",
  "platforms.mesa.status.connecting": "conectando…",
  "platforms.mesa.status.error": "deu ruim",
  "platforms.mesa.status.idle": "fora",
  "platforms.mesa.status.offline": "reconectando…",
  "platforms.mesa.status.online": "na mesa",
  "platforms.mesa.subtitle":
    "Webcam de cada um direto P2P, em alta — sem call do Discord, sem mosaico borrado. E quem cai vira 'JÁ VOLTO' no lugar, sem quebrar a sua cena.",
  "platforms.mesa.title": "Chama a galera pra Mesa",
  "platforms.mesa.waiting": "Esperando a galera entrar com o convite…",
  "platforms.mesa.you": "Você",
  "platforms.picker.already": "já tem",
  "platforms.picker.alreadyCount": "já tem ×{n}",
  "platforms.picker.title": "Quem entra na corneta?",
  "platforms.profile.active": "Perfil ativo",
  "platforms.profile.count": "{n} plataforma(s)",
  "platforms.profile.delete": "Excluir",
  "platforms.profile.deleteConfirm": "Excluir mesmo?",
  "platforms.profile.deleteTitle": 'Excluir o perfil "{name}"',
  "platforms.profile.defaultNew": "Perfil {n}",
  "platforms.profile.hint":
    "Um perfil é um conjunto salvo de plataformas. Crie um pra cada situação (ex.: 'Solo Twitch+YT', 'Evento com TikTok') e troque num clique.",
  "platforms.profile.label": "Perfil de transmissão",
  "platforms.profile.nameAria": "Nome do perfil",
  "platforms.profile.new": "Novo perfil",
  "platforms.profile.rename": "Renomear",
  "platforms.profile.renameTitle": "Renomear o perfil ativo",
  "platforms.profile.switchTo": 'Trocar pra "{name}"',
  "platforms.profile.untitled": "Sem nome",
  "platforms.subtitle":
    "Escolha as plataformas, cole a chave de cada uma e eu toco seu vídeo do OBS em todas de uma vez.",
  "platforms.target.badge.noName": "Sem nome",
  "platforms.target.badge.noUrl": "Sem URL",
  "platforms.target.badge.pasteKey": "Cole a chave",
  "platforms.target.badge.ready": "Pronto",
  "platforms.target.badge.urlInvalid": "URL inválida",
  "platforms.target.collapseAria": "Recolher plataforma",
  "platforms.target.enableAria": "Ligar {name}",
  "platforms.target.expandAria": "Expandir plataforma",
  "platforms.target.getKey": "Pegar minha chave",
  "platforms.target.nameAria": "Nome da plataforma",
  "platforms.reframe.capture": "Capturar frame do OBS",
  "platforms.reframe.cancel": "Cancelar",
  "platforms.reframe.center": "Centralizar",
  "platforms.reframe.close": "Fechar",
  "platforms.reframe.crop.aria":
    "Recorte vertical — arraste ou use as setas (Shift = 10%)",
  "platforms.reframe.hint.live":
    "Capture um frame do OBS pra enquadrar exatamente.",
  "platforms.reframe.hint.offline":
    "💡 A captura de frame fica disponível com o OBS ao vivo. Sem frame, use a grade pra posicionar.",
  "platforms.reframe.lede":
    "Arraste o quadro pra escolher que parte do seu vídeo vai pro **{size}** (vertical).",
  "platforms.reframe.preview": "prévia",
  "platforms.reframe.result": "Vai sair assim",
  "platforms.reframe.save": "Salvar",
  "platforms.reframe.saved.toast": "Salvei seu enquadramento",
  "platforms.reframe.title": "Enquadrar vertical",
  "platforms.reframe.titleWithTarget": "Enquadrar vertical · {target}",
  "platforms.reframe.zoom": "Zoom",
  "platforms.reframe.camera.aria":
    "Recorte da câmera — arraste ou use as setas (Shift = 10%)",
  "platforms.reframe.layout.aria": "Formato do vertical",
  "platforms.reframe.layout.single": "1 quadro",
  "platforms.reframe.layout.split": "Câmera + jogo",
  "platforms.reframe.lede.split":
    "Arraste a caixa verde até a sua câmera e a amarela até o jogo: no **{size}**, a câmera vai em cima e o jogo embaixo.",
  "platforms.reframe.main.aria":
    "Recorte do jogo — arraste ou use as setas (Shift = 10%)",
  "platforms.reframe.region.camera": "Câmera",
  "platforms.reframe.region.main": "Jogo",
  "platforms.reframe.split.ratio": "Altura da câmera",
  "platforms.reframe.zoomOf": "Zoom · {region}",
  "platforms.target.feed.badge": "Vertical",
  "platforms.target.feed.copyKey": "Copiar chave vertical",
  "platforms.target.feed.copyServer": "Copiar servidor RTMP",
  "platforms.target.feed.key": "Chave vertical",
  "platforms.target.feed.label": "Origem da imagem",
  "platforms.target.feed.primary": "Recortar do OBS principal",
  "platforms.target.feed.server": "Servidor RTMP local",
  "platforms.target.feed.vertical": "Canvas vertical separado",
  "platforms.target.feed.verticalHint":
    "Configure o Aitum Vertical ou segundo canvas do OBS pra enviar nesse servidor e chave. A Corneta copia o vídeo vertical direto (0% GPU).",
  "platforms.target.reframe": "Enquadrar vertical",
  "platforms.target.reframeTitle":
    "Recorta o 9:16 do seu vídeo pra esta saída vertical",
  "platforms.target.remove": "Remover",
  "platforms.target.reorderAria": "Reordenar plataforma (setas ↑/↓)",
  "platforms.target.reorderTitle": "Arraste ou use ↑/↓",
  "platforms.target.test.cta": "Testar o servidor",
  "platforms.target.test.ok": "📡 {msg}",
  "platforms.target.test.running": "Testando…",
  "platforms.target.test.title":
    "Vê se o servidor da plataforma tá respondendo — não confere a chave",
  "platforms.target.url.help":
    "— o endereço pra onde seu vídeo vai; cole a URL que o painel da plataforma te deu",
  "platforms.target.url.helpPrefilled":
    "— o endereço pra onde seu vídeo vai; essa já vem pronta, só troque se o painel da plataforma mostrar outra",
  "platforms.target.url.invalid": "URL inválida — use rtmp:// ou rtmps://",
  "platforms.target.url.label": "URL do servidor",
  "platforms.target.url.placeholder":
    "rtmp://servidor/app  (rtmp:// ou rtmps://)",
  "platforms.target.badge.off": "desligada",
  "platforms.title": "Plataformas",
  "platforms.toast.added": "{platform} entrou na corneta 📣",
  "platforms.toast.removed": "{name} saiu da corneta",
  "platforms.toast.undo": "Desfazer",

  "recorder.toast.diskFull":
    "Sem espaço pra gravar — a live segue normal, só sem gravação.",
  "recorder.toast.noDir":
    "Não achei a pasta de gravação. A live segue normal, só sem gravar.",
  "recorder.toast.resumed":
    "A gravação caiu e voltou — vai faltar um pedacinho.",
  "recorder.toast.gaveUp":
    "Não consegui gravar depois de 5 tentativas — a live segue no ar. Dá pra tentar de novo.",
  "recorder.toast.retry": "Tentar de novo",
  "recorder.toast.retrying": "Bora — tentando gravar de novo.",
  "recorder.toast.waitingSource":
    "Esperando o vídeo chegar pra começar a gravar. Se o OBS ainda não subiu, é isso.",
  "recorder.toast.failed": "Não consegui gravar: {error}",
  "recorder.toast.estimatedAnchor":
    "A sincronia do replay pode estar uns segundos fora — dá pra ajustar no relatório.",

  "replay.back10": "10s pra trás",
  "replay.chat.empty": "Ninguém tinha falado ainda.",
  "replay.chat.gap": "O chat caiu por aqui — pode faltar mensagem.",
  "replay.chat.hideDeleted": "esconder apagadas",
  "replay.chat.showDeleted": "mostrar apagadas",
  "replay.chat.scrollAria": "Mensagens do chat sincronizadas com o replay",
  "replay.chat.title": "Chat",
  "replay.clip.action": "Criar clipe",
  "replay.clip.cancel": "cancelar corte",
  "replay.clip.crossSegment":
    "Esse trecho atravessa duas gravações. Escolha um pedaço dentro da mesma.",
  "replay.clip.cta": "Cortar um trecho (marque o início, depois o fim)",
  "replay.clip.pending": "marque o fim",
  "replay.clip.saved": "Trecho salvo 📣",
  "replay.delete.confirm": "Apagar mesmo?",
  "replay.delete.cta": "Apagar a gravação desta live",
  "replay.delete.done": "Apaguei a gravação — o relatório continua aqui.",
  "replay.folder": "Abrir a pasta da gravação",
  "replay.fwd10": "10s pra frente",
  "replay.fullscreen": "Tela cheia",
  "replay.marker.added": "Momento marcado",
  "replay.marker.action": "Marcar momento",
  "replay.marker.cta": "Marcar este momento",
  "replay.marker.default": "Momento marcado no replay",
  "replay.loading": "Abrindo o vídeo…",
  "replay.slow": "O vídeo está demorando para abrir",
  "replay.slowHint":
    "O relatório continua disponível. Você pode tentar abrir o vídeo novamente ou usar outro player pela pasta da gravação.",
  "replay.mediaError": "Não consegui reproduzir este vídeo aqui.",
  "replay.retry": "Tentar novamente",
  "replay.prepare.action": "Preparar gravação",
  "replay.prepare.suggest": "Esta gravação pode abrir mais rápido",
  "replay.prepare.hint":
    "Prepare o vídeo uma vez para facilitar a reprodução. Isso usa o disco e precisa de espaço temporário; se falhar, o original é mantido.",
  "replay.prepare.running": "Preparando a gravação para reprodução…",
  "replay.prepare.runningHint":
    "Em vídeos grandes, pode levar alguns minutos. Você pode continuar lendo o relatório; o vídeo será reaberto quando terminar.",
  "replay.prepare.failed": "A preparação da gravação não foi concluída",
  "replay.prepare.space":
    "Falta espaço no disco para preparar uma cópia temporária. Libere espaço antes de tentar novamente.",
  "replay.prepare.spaceDetails":
    "Necessário: {required} GiB · Disponível: {available} GiB",
  "replay.prepare.statusUnavailable":
    "Não consegui verificar a preparação do vídeo",
  "replay.prepare.statusHint":
    "A reprodução ainda pode funcionar. Tente novamente para verificar o estado da gravação.",
  "replay.prepare.invalidFile":
    "Não consegui reconhecer a estrutura deste vídeo. Abra a pasta e confira o arquivo em outro player.",
  "replay.prepare.unreadable":
    "Não consegui acessar o vídeo. Confira se o disco está conectado e se o arquivo pode ser aberto.",
  "replay.prepare.spaceUnavailable":
    "Não consegui verificar o espaço livre. Confira se o disco está acessível antes de tentar novamente.",
  "replay.prepare.busy":
    "A gravação ainda está em uso ou outra gravação está sendo preparada. Aguarde e tente novamente.",
  "replay.prepare.sourceChanged":
    "O arquivo mudou durante a preparação. Confira se ele ainda está sendo gravado ou alterado e tente novamente depois.",
  "replay.prepare.interrupted":
    "A preparação foi interrompida. O vídeo original foi mantido; você pode tentar prepará-lo novamente.",
  "replay.diagnostics": "Detalhes do carregamento",
  "replay.diagnostics.metadata": "Metadados: {ms} ms",
  "replay.diagnostics.frame": "Primeira imagem exibida: {ms} ms",
  "replay.diagnostics.noFrame":
    "Ainda sem confirmação da primeira imagem após {ms} ms.",
  "replay.diagnostics.transport":
    "Leitura do arquivo: {read} MiB de {total} GiB · {ranges} de {requests} pedidos por trecho",
  "replay.diagnostics.buffer":
    "Maior buffer por pedido: {size} KiB. Não representa a memória total do player.",
  "replay.diagnostics.local":
    "Dados locais desta abertura, sem envio automático.",
  "replay.diagnostics.processMemory":
    "Memória do processo nativo nesta amostra: {size} MiB. Inclui outras funções da Corneta, não os processos do player.",
  "replay.missing": "O arquivo desta gravação não está mais no disco.",
  "replay.mute": "Silenciar",
  "replay.offset.label": "Ajuste de sincronia",
  "replay.offset.open": "vídeo fora de sincronia?",
  "replay.offset.reset": "zerar",
  "replay.rate.aria": "Velocidade",
  "replay.scrub.aria": "Linha do tempo do replay",
  "replay.pause": "Pausar replay",
  "replay.play": "Reproduzir replay",
  "replay.seek.cta": "Ver este momento no vídeo",
  "replay.seek.notRecorded": "Não gravei esse instante.",
  "replay.shortcuts":
    "Espaço toca/pausa · ← → pulam 10s (com Shift, 1min) · , e . andam quadro a quadro",
  "replay.stage.aria":
    "Player do replay; pressione Espaço para tocar ou pausar",
  "replay.title": "Replay da live",
  "replay.unmute": "Tirar do mudo",
  "replay.volume": "Volume",
  "replay.warn.codec":
    "Essa gravação está num formato que o player não toca. Abra na pasta.",
  "replay.warn.enhancedCodec":
    "Essa gravação está em {codec} (Enhanced RTMP), que o player daqui ainda não toca. O arquivo está intacto — abra na pasta pra ver no VLC ou MPV.",
  "replay.warn.estimated":
    "Estimei a sincronia — se o vídeo estiver fora do gráfico, use o ajuste.",
  "replay.warn.segments":
    "Esta live tem {n} pedaços de gravação (a gravação caiu e voltou).",
  "replay.warn.truncated": "A gravação foi interrompida antes do fim da live.",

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
  "reports.clips.progress.working": "Cortando {done} de {total}: {name}",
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
  "reports.clips.start": "Escolher pasta e exportar",
  "reports.clips.summary.count.one": "1 clipe pronto pra cortar",
  "reports.clips.summary.count.other": "{count} clipes prontos pra cortar",
  "reports.clips.summary.empty": "Marque pelo menos um momento acima.",
  "reports.clips.summary.estimate": "Total {dur} · ~{mb} MB",
  "reports.clips.summary.merged.one": "1 momento próximo unido",
  "reports.clips.summary.merged.other": "{count} momentos próximos unidos",
  "reports.clips.window.label": "Janela em volta do momento",
  "reports.clips.window.option": "{pre}s antes + {post}s depois",
  "reports.copyTime": "Copiar tempo",
  "reports.copyTime.done": "Copiei o tempo.",
  // CSV headers use lowercase ASCII with underscores for stable spreadsheet imports.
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
  // Filename stems exclude accents, spaces and path separators; exporters append an ISO date.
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
    "Os tempos contam do início da live — ache o minuto na gravação (VOD) pra cortar o clipe.",
  "reports.highlights.more.one": "Ver mais 1 momento",
  "reports.highlights.more.other": "Ver mais {count} momentos",
  "reports.highlights.title": "Momentos de destaque (pra clipar)",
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
  "reports.recap.previewAria": "Prévia do recap da live",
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

  "settings.language.title": "Idioma",
  "settings.language.desc":
    "Em automático, a Corneta segue o idioma do sistema. A troca vale na hora, sem reiniciar.",
  "settings.language.auto": "Automático",
  "settings.appearance.lightTheme.title": "Tema claro",
  "settings.appearance.lightTheme.toggle": "Tema claro",
  "settings.appearance.title": "Aparência",
  "settings.brb.slate.custom": "Escolher um arquivo meu",
  "settings.brb.slate.default": "Usar a padrão da Corneta",
  "settings.brb.slate.label": "Tela do “JÁ VOLTO”",
  "settings.brb.slate.note":
    "{current} — entra no ar quando o sinal cai. Vídeo toca em loop e pode ter som.",
  "settings.brb.slate.preview.alt": "Prévia da tela do JÁ VOLTO",
  "settings.brb.slate.toast.default": "Botei de volta a tela padrão da Corneta",
  "settings.brb.slate.toast.defaultError":
    "Não consegui voltar pra tela padrão: {error}",
  "settings.brb.slate.toast.fileError":
    "Não consegui usar esse arquivo: {error}",
  "settings.brb.slate.toast.updated": "Atualizei a tela do JÁ VOLTO",
  "settings.brb.slate.using.default": "Usando: tela padrão da Corneta",
  "settings.brb.slate.using.image": "Usando: {file} (imagem)",
  "settings.brb.slate.using.image.fallback": "imagem enviada",
  "settings.brb.slate.using.video": "Usando: {file} (vídeo, com som)",
  "settings.brb.slate.using.video.fallback": "vídeo enviado",
  "settings.data.backup.desc":
    "Salva seus ajustes num arquivo. As chaves ficam no cofre, não vão junto. Importar substitui a config atual.",
  "settings.data.backup.export": "Exportar",
  "settings.data.backup.import": "Importar",
  "settings.data.backup.import.cancel": "Cancelar",
  "settings.data.backup.import.choose": "Escolher arquivo de backup",
  "settings.data.backup.import.confirm": "Substituir a config atual?",
  "settings.data.backup.title": "Backup da config",
  "settings.data.logs.desc":
    "Exporte um resumo técnico estruturado pro suporte — sem logs, nomes, caminhos ou credenciais — ou abra os logs separadamente aqui no PC.",
  "settings.data.logs.export": "Exportar diagnóstico",
  "settings.data.logs.export.error": "Não consegui exportar o diagnóstico.",
  "settings.data.logs.open": "Abrir logs",
  "settings.data.logs.title": "Logs",
  "settings.data.title": "Dados & diagnóstico",
  "settings.telemetry.buildDisabled":
    "A coleta está desativada neste build; sua escolha fica guardada para uma versão configurada.",
  "settings.telemetry.crashes.desc":
    "Ligado quando não há escolha anterior. Relata falhas com dados seus apagados e sem anexar logs.",
  "settings.telemetry.deletion.cta": "Como pedir exclusão",
  "settings.telemetry.deletion.desc":
    "Com as duas opções desligadas, copie o ID acima e siga o canal indicado na política para excluir o que já foi enviado.",
  "settings.telemetry.explainer":
    "Dados de uso só saem se você ativar. Relatos de falhas vêm ligados quando não há escolha anterior; você pode desligar. Suas escolhas anteriores são mantidas. O PostHog recebe só dados técnicos pseudonimizados do catálogo, com retenção prevista de até 90 dias. Desligar impede novos envios, mas não apaga o que já foi recebido.",
  "settings.telemetry.id": "ID de telemetria",
  "settings.telemetry.id.pending":
    "Nenhum ID de telemetria disponível nesta sessão.",
  "settings.telemetry.loading": "Lendo suas escolhas de telemetria…",
  "settings.telemetry.privacy": "Política de privacidade e dados coletados",
  "settings.telemetry.regenerate.confirm": "Trocar o ID agora?",
  "settings.telemetry.regenerate.cta": "Usar outro ID",
  "settings.telemetry.regenerate.error": "Não consegui trocar o ID.",
  "settings.telemetry.regenerate.ok":
    "ID anterior desvinculado. Um novo será criado se você reativar a telemetria.",
  "settings.telemetry.saveError":
    "Não consegui salvar sua escolha. Confira as opções e tente novamente.",
  "settings.telemetry.saved": "Salvei sua escolha.",
  "settings.telemetry.unavailable":
    "A telemetria não tá funcionando nesta versão da Corneta — não mandei nada.",
  "settings.telemetry.usage.desc":
    "Só com sua ativação: etapas e resultados futuros em categorias, sem texto ou conteúdo da live.",
  // Navigation labels must match screen titles and cross-screen references.
  "sidebar.about": "Sobre",
  "sidebar.live.title": "Ver o painel ao vivo",
  "sidebar.nav.chat.hint": "todo chat num lugar",
  "sidebar.nav.chat.label": "Chat",
  "sidebar.nav.encoding.hint": "qualidade e peso no PC",
  "sidebar.nav.encoding.label": "Qualidade",
  "sidebar.nav.golive.hint": "bota tudo no ar",
  "sidebar.nav.golive.label": "Ao vivo",
  "sidebar.nav.mesa.hint": "co-stream com a galera",
  "sidebar.nav.mesa.label": "Mesa",
  "sidebar.nav.platforms.hint": "onde sua live aparece",
  "sidebar.nav.platforms.label": "Plataformas",
  "sidebar.nav.reports.hint": "como foi a live",
  "sidebar.nav.reports.label": "Relatórios",
  "sidebar.new": "novo",
  "sidebar.settings": "Configurações",
  "sidebar.start.title": "Ir pro Ao vivo e começar",
  "sidebar.state.error": "Erro",
  "sidebar.state.live": "No ar",
  "sidebar.state.connectingTargets": "Conectando às plataformas",
  "sidebar.state.starting": "Aguardando o OBS",
  "sidebar.state.stopped": "Fora do ar",
  "sidebar.viewers": "assistindo",
  "settings.header.subtitle":
    "Como a Corneta conversa com o OBS e se comporta no ar.",
  "settings.header.title": "Configurações",
  "settings.hotkey.capture.idle": "definir atalho",
  "settings.hotkey.capture.unsupported":
    "essa tecla não serve como atalho — tente outra",
  "settings.hotkey.capture.needsModifier":
    "precisa de Ctrl, Alt ou Shift junto",
  "settings.hotkey.capture.prompt":
    "pressione Ctrl, Alt ou Shift + tecla… (Esc cancela)",
  "settings.hotkey.clear": "Limpar",
  "settings.hotkey.brb": "JÁ VOLTO / Voltei",
  "settings.hotkey.desc":
    "Funcionam de qualquer lugar, até com jogo em tela cheia ou a Corneta na bandeja. Marcar momento e JÁ VOLTO só agem com a live no ar.",
  "settings.hotkey.desktop.desc":
    "No Wayland, o ambiente gráfico gerencia os atalhos. Ative para escolher as teclas da Corneta.",
  "settings.hotkey.desktop.enable": "Ativar atalhos do sistema",
  "settings.hotkey.desktop.configure": "Alterar atalhos do sistema",
  "settings.hotkey.desktop.disable": "Desativar atalhos do sistema",
  "settings.hotkey.desktop.systemSettings":
    "Para trocar as teclas, abra as configurações de atalhos do seu ambiente gráfico.",
  "settings.hotkey.desktop.manual": "Configurar atalhos manualmente",
  "settings.hotkey.desktop.manualHelp":
    "Adicione estes comandos aos atalhos de teclado personalizados do seu ambiente gráfico e mantenha a Corneta aberta. Se usar um AppImage, substitua corneta pelo caminho do arquivo.",
  "settings.hotkey.live": "Começar ou parar a live",
  "settings.hotkey.markMoment": "Marcar momento",
  "settings.hotkey.title": "Atalhos globais",
  "settings.hotkey.toast.inUse":
    "Esse atalho já está em uso — escolha outra combinação.",
  "settings.hotkey.toast.invalid":
    "Essa combinação não é válida — escolha outra tecla com Ctrl, Alt ou Shift.",
  "settings.hotkey.toast.registerFailed":
    "Não consegui ativar esse atalho — tente outra combinação.",
  "settings.hotkey.toast.unavailable":
    "Os atalhos globais estão indisponíveis nesta sessão da área de trabalho.",
  "settings.hotkey.toast.unregisterFailed":
    "Não consegui remover o atalho anterior — tente novamente antes de trocar.",
  "settings.hotkey.toast.cleanupFailed":
    "Não consegui concluir a troca com segurança — reinicie a Corneta antes de definir outro atalho.",
  "settings.loading.body": "Já trago seus ajustes.",
  "settings.loading.title": "Carregando…",
  "settings.loudness.target.label": "Alvo de volume",
  "settings.loudness.target.minus14": "-14 · padrão (Twitch/YT)",
  "settings.loudness.target.minus16": "-16 · mais suave",
  "settings.loudness.target.minus18": "-18 · podcast/voz",
  "settings.obs.advanced.desc":
    "Só mexa aqui se a porta padrão (1935) já estiver em uso por outro programa. Mudou aqui, muda no OBS também.",
  "settings.obs.test.saveFailed":
    "Não consegui salvar os ajustes. A conexão não foi verificada com esses valores. Edite o campo e tente novamente.",
  "settings.obs.test.settingsChanged":
    "Os ajustes mudaram durante a configuração do OBS. Confira os campos e tente novamente.",
  "settings.obs.advanced.field.app": "Aplicação (app)",
  "settings.obs.advanced.field.host": "Host",
  "settings.obs.advanced.field.localKey": "Chave local",
  "settings.obs.advanced.field.port": "Porta",
  "settings.obs.advanced.port.invalid": "A porta vai de 1 a 65535.",
  "settings.obs.advanced.trigger": "Avançado — mudar o endereço local",
  "settings.obs.autoconfig.desc":
    "Pro botão {button} (na tela Ao vivo) funcionar, ative no OBS: {path}. Se tiver senha, cole aqui.",
  "settings.obs.autoconfig.desc.button": "“Configura pra mim”",
  "settings.obs.autoconfig.desc.path":
    "Ferramentas → Configurações do servidor WebSocket",
  "settings.obs.autoconfig.title": "OBS — auto-config",
  "settings.obs.autostart.desc":
    "No BORA AO VIVO, a Corneta também manda o OBS começar a transmitir.",
  "settings.obs.autostart.title": "Ligar o OBS junto",
  "settings.obs.autostart.toggle": "Ligar o OBS junto",
  // Distinguish the local OBS-to-Corneta key from the platform stream key.
  "settings.obs.ingest.desc":
    "Endereço local onde o OBS te entrega o vídeo. A {key} abaixo é só entre OBS e Corneta — não é a chave da plataforma, que fica no cofre.",
  "settings.obs.ingest.desc.key": "chave",
  "settings.obs.ingest.liveLock":
    "Você tá no ar — travei esse endereço pra não derrubar o OBS no meio da live.",
  "settings.obs.ingest.title": "Endereço pro OBS",
  "settings.obs.password.desc":
    "A senha aparece nessa mesma janela do OBS, no botão “Mostrar informações da conexão”. Se “Habilitar autenticação” estiver desmarcado lá, deixe vazio.",
  "settings.obs.password.placeholder": "(opcional)",
  "settings.obs.password.title": "Senha do WebSocket",
  "settings.obs.paste.field.key": "Chave",
  "settings.obs.paste.field.server": "Servidor",
  "settings.obs.paste.label": "Cole no OBS",
  "settings.obs.test.authFail":
    "Senha recusada — confira a senha do WebSocket no OBS (botão “Mostrar informações da conexão”).",
  "settings.obs.test.button": "Testar conexão",
  "settings.obs.test.notFound":
    "Não achei o OBS — ele tá aberto? O WebSocket tá ligado em Ferramentas → Configurações do servidor WebSocket?",
  "settings.obs.test.ok": "Conectado",
  "settings.obs.test.okDetail": "Conectado · {width}×{height} · {fps}fps",
  "settings.obs.test.wrongTarget":
    "Conectado, mas o OBS não tá apontando pra Corneta — use “Configura pra mim” na tela Ao vivo.",
  "settings.safety.bitrate.desc":
    "Internet engasgou? A Corneta desce a qualidade do vídeo por um tempo em vez de deixar a live travar ou cair, e sobe de novo quando o upload firma.",
  "settings.safety.bitrate.title":
    "Segurar a live quando a internet aperta (auto-bitrate)",
  "settings.safety.blackScreen.desc":
    "Se a imagem que sai do OBS ficar toda preta por mais de 10 s — uma captura de jogo que apagou, uma cena vazia —, a Corneta te avisa aqui e numa notificação do sistema. Jogo muito escuro pode dar alarme falso, por isso vem desligado.",
  "settings.safety.blackScreen.title": "Alerta de tela preta",
  "settings.safety.brb.desc":
    "Se o OBS cair no meio da live, a tela “JÁ VOLTO” entra no ar sem derrubar as plataformas — pro espectador a live nem pisca, e volta sozinha quando o sinal retorna.",
  "settings.safety.brb.title": "Proteção contra quedas (JÁ VOLTO)",
  "settings.safety.desc":
    "O que segura a sua live quando o OBS cai ou a internet aperta.",
  "settings.safety.frozen.desc":
    "Se a imagem que sai do OBS ficar parada por mais de 20 s — uma captura de jogo que travou no Alt+Tab, uma câmera que congelou —, a Corneta te avisa aqui e numa notificação do sistema. Tela de “começando em breve” também fica parada, por isso vem desligado.",
  "settings.safety.frozen.title": "Alerta de imagem congelada",
  "settings.safety.loudness.desc":
    "A Corneta acerta o volume do seu som antes de enviar — sem “tá baixo” nem estourando na troca de cena. Se você já normaliza no OBS, deixe desligado pra não brigar.",
  "settings.safety.loudness.title": "Normalizador de áudio",
  "settings.safety.silent.desc":
    "Se não sair som nenhum do OBS por mais de 30 s — headset mutado no fio, microfone errado no sistema —, a Corneta te avisa aqui e numa notificação do sistema. Quem fica um tempo calado com filtro de ruído pode ter alarme falso, por isso vem desligado.",
  "settings.safety.silent.title": "Alerta de live sem som",
  "settings.safety.state.armed": "Armado",
  "settings.safety.state.off": "desligado",
  "settings.safety.title": "Segurança ao vivo",
  "settings.system.autostart.desc":
    "Inicia a Corneta automaticamente quando você liga o computador.",
  "settings.system.autostart.title": "Abrir ao iniciar a sessão",
  "settings.system.autostart.toggle": "Abrir ao iniciar a sessão",
  "settings.system.title": "Sistema",
  "settings.system.tray.desc":
    "Fechar a janela esconde a Corneta perto do relógio (a transmissão continua). Pra sair de vez, use o menu da bandeja.",
  "settings.system.tray.title": "Minimizar pra bandeja ao fechar",
  "settings.system.tray.toggle": "Minimizar pra bandeja",
  "settings.record.chat.hint":
    "Guarda quem falou o quê, pra você rever o chat junto com o vídeo. Fica só no seu computador — a Corneta não recebe cópia.",
  "settings.record.chat.label": "Gravar o chat",
  "settings.record.desc":
    "Guarde a live no seu computador e reveja depois com os gráficos correndo junto, no relatório.",
  "settings.record.dir.default": "pasta padrão da Corneta",
  "settings.record.dir.error.kept":
    "{path} não serve — continuo gravando na pasta de antes.",
  "settings.record.dir.error.missing": "Não achei essa pasta — escolha outra.",
  "settings.record.dir.error.notDir":
    "Isso não é uma pasta — aponte pra uma pasta.",
  "settings.record.dir.error.readonly":
    "Não consigo escrever nessa pasta — escolha outra ou libere a permissão nos ajustes do sistema.",
  "settings.record.dir.free":
    "{size} GB livres — dá pra umas {hours} h de live",
  "settings.record.dir.label": "Salvar em",
  "settings.record.dir.open": "Abrir pasta",
  "settings.record.dir.pick": "Escolher pasta",
  "settings.record.dir.reset": "usar a padrão",
  "settings.record.group.space": "Espaço em disco",
  "settings.record.keep.hint":
    "Passou disso, a Corneta apaga as gravações mais antigas. Os relatórios ficam.",
  "settings.record.keep.hours": "≈{hours} h de live",
  "settings.record.keep.label": "Guardar até",
  "settings.record.keep.over":
    "O limite passa do espaço livre — o disco enche antes de a Corneta apagar.",
  "settings.record.privacy":
    "Tudo fica no seu computador: nada de gravação sobe pra lugar nenhum. Se gravar o chat, as mensagens ficam sob a sua responsabilidade.",
  "settings.record.test.busy": "Testando…",
  "settings.record.test.cta": "Testar a gravação",
  "settings.record.test.fail": "Não consegui terminar o teste: {error}",
  "settings.record.test.hint":
    "Grava 5 segundos e toca de volta. Vale fazer antes da primeira live.",
  "settings.record.test.modal": "Teste de gravação",
  "settings.record.test.modal.body":
    "Se você tá vendo e ouvindo isso, a gravação funciona nesta máquina: a pasta aceita escrita e o player toca o arquivo.",
  "settings.record.test.ok": "Gravação funcionando 📣",
  "settings.record.title": "Gravar a live",
  "settings.record.video.hint":
    "Guarda o que foi ao ar, sem pesar (não recodifica). Gasta uns {gb} GB por hora no seu bitrate atual.",
  "settings.record.video.label": "Gravar o vídeo",
  "settings.record.warn.longPath":
    "Esse caminho é bem comprido — tente um nome de pasta mais curto.",
  "settings.record.warn.network":
    "Pasta de rede ou unidade removível: se ela sumir no meio da live, a gravação para (a transmissão não).",
  "settings.tab.general": "Geral",
  "settings.tab.obs": "OBS",
  "settings.tab.safety": "Segurança ao vivo",
  "settings.toast.export.error": "Não consegui exportar a config: {error}",
  "settings.toast.export.ok": "Exportei sua config",
  "settings.toast.import.error": "Não consegui importar esse arquivo: {error}",
  "settings.toast.import.ok":
    "Config importada — guardei a anterior num backup.",

  "chat.markMoment": "Marcar",
  "chat.markMoment.title": "Marcar momento na live",
  "encoding.ruler.badge.cpu": "CPU",
  "encoding.ruler.badge.gpu": "1 sessão GPU",
  "encoding.ruler.badge.zeroGpu": "0% GPU",
  "encoding.ruler.fit.bad": "{used} / {total} Mbps · Acima do upload",
  "encoding.ruler.fit.ok": "{used} / {total} Mbps · Folga segura",
  "encoding.ruler.fit.warn": "{used} / {total} Mbps · Perto do limite",
  "encoding.ruler.measured": "medido: {mbps} Mbps",
  "encoding.ruler.route.copy": "Cópia direta do OBS · {mbps} Mbps",
  "encoding.ruler.route.transcode": "{size} · {mbps} Mbps",
  "encoding.ruler.safeLine": "Margem segura ({mbps} Mbps)",
  "encoding.ruler.title": "Orçamento de upload",
  "encoding.ruler.unmeasuredTotal": "Total estimado: {used} Mbps",
  "golive.destinations.fix": "Resolver",
  "golive.destinations.format.landscape": "16:9",
  "golive.destinations.format.split": "9:16 Split",
  "golive.destinations.format.vertical": "9:16",
  "golive.destinations.profile": "Perfil: {name}",
  "golive.destinations.toggleAria": "Incluir {name} nesta live",
  "golive.readiness.details": "Detalhes",
  "golive.readiness.recOn": "Gravação MP4",
  "golive.route.copy": "Cópia",
  "golive.route.gpu": "GPU",
  "golive.route.vertical": "9:16",
  "golive.stability.aria": "Estabilidade do bitrate",
  "golive.verticalIngest.waiting":
    "Os destinos horizontais seguem no ar, mas o sinal vertical (chave {key}) ainda não chegou do OBS. Inicie a saída vertical lá pra colocar os destinos verticais no ar.",
  "golive.vitals.rec": "REC",
  "golive.vitals.upload": "Upload",
  "platforms.reframe.safeZones.bottom": "Chat e legenda mobile",
  "platforms.reframe.safeZones.hint":
    "Mostra onde ficam os botões e legendas do TikTok, Shorts e Reels",
  "platforms.reframe.safeZones.label": "Zonas seguras",
  "platforms.reframe.safeZones.live": "AO VIVO",
  "platforms.target.frame.landscape": "Saída horizontal 16:9",
  "platforms.target.frame.portrait": "Saída vertical 9:16",
  "platforms.target.frame.split":
    "Recorte vertical 9:16 dividido (câmera + tela)",
  "reports.clips.timeline.label": "Mapa dos cortes na gravação ({dur})",
  "reports.clips.timeline.merged": "Momentos unidos",
  "reports.clips.timeline.single": "Clipe simples",
  "reports.list.deltaHint":
    "Audiência média desta live comparada à média das últimas lives",
  "reports.list.moments.one": "1 momento",
  "reports.list.moments.other": "{count} momentos",
  "settings.record.space.freeLegend": "Livre: {gb} GB",
  "settings.record.space.limit": "Limite: {gb} GB",
  "settings.safety.overview.bitrate": "Auto-bitrate",
  "settings.safety.overview.blackScreen": "Tela preta",
  "settings.safety.overview.brb": "JÁ VOLTO (BRB)",
  "settings.safety.overview.count": "{armed} de {total} armados",
  "settings.safety.overview.frozen": "Img. congelada",
  "settings.safety.overview.loudness": "Normalizador",
  "settings.safety.overview.silent": "Live sem som",
  "settings.safety.overview.title": "Escudo da live",
  "sidebar.pending.count.one": "1 pend.",
  "sidebar.pending.count.other": "{count} pend.",
  "sidebar.quick.back": "Voltar",
  "sidebar.quick.brb": "JÁ VOLTO",
  "sidebar.quick.mark": "Momento",
  "sidebar.quick.rec": "REC",

  "shell.win.closeTray": "Fechar — a Corneta fica perto do relógio",
} as const;

export type Dict = Record<keyof typeof pt, string>;
export type MessageKey = keyof typeof pt;
