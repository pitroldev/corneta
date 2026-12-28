# Corneta voice and tone

Contributor guide for the copy in the app, the site, Help and Guides. The
language should help the streamer understand the current state and the next
action. For product limits, see [the public reference](../web/PRODUCT.md); for
tokens and components, see [the app design](../DESIGN.md) and [the site
design](../web/DESIGN.md).

The guide applies to the three dictionaries. English is the default locale; the
examples below are pt-BR because they show the Brazilian register, and the
English and Spanish copy follow the same principles in natural language. Spanish
has its own notes and glossary in [6.1](#61-spanish).

## 1. Who we write for

Talk to someone who sets up scenes in OBS but does not need to know Docker,
FFmpeg or Corneta's architecture to go live. Address the reader directly
(“você” in Portuguese, “you” in English, “tú” in Spanish) and explain the
result before the technology. Technical text for contributors can use the module
and protocol names the subject requires.

## 2. Say the specific thing

Prefer an action, a state or something that appears on screen over phrases like
“otimizar sua experiência” (“optimize your experience”). Use the real names of
the controls and platforms.

A number goes in only if it can be checked in the code, the API, the screen or
an appropriate source. Do not invent wait times, benchmarks, usage statistics or
guarantees to make a sentence more convincing. When the cause is uncertain,
present it as a hypothesis and explain how to check.

## 3. Voice traits

- The app speaks in the first person about actions it has finished: “Atualizei a
  grade no OBS” (en: “Updated your OBS layout”). Do not announce success before
  the operation finishes.
- That voice is Corneta's, never one person's. Asking for help or feedback does not
  name whoever is behind the project: “Contar”, not “Contar pro fulano”.
- A failure says what could not be done and what the person can do: “Não
  consegui atualizar a grade no OBS — vê se ele tá aberto” (en: “Couldn't update
  your OBS layout — check that OBS is open”).
- In Portuguese interface copy, contractions such as “tá”, “pra” and “vê se” are
  natural. Legal text and permission descriptions use the precision the subject
  demands.
- State limits and costs before the decision: upload, load, delay, experimental
  feature or unsupported platform. A safety net is not a guarantee.
- English and Spanish keep the same fact and the same register, without
  translating Brazilian expressions literally. Keep the localized names of the
  controls.

## 4. What to avoid

### 4.1 Antithesis without information

Sentences with two mirrored halves do not replace an explanation. State the
concrete cause or effect: “O vídeo sai do seu PC direto para cada plataforma”
(“The video goes from your PC straight to each platform”).

### 4.2 Lists of synonyms

Each item must add a fact. Three ways of saying “more control” are still one
vague claim.

### 4.3 Abstractions instead of action

“Experiência”, “jornada”, “solução” and “cuidado” (“experience”, “journey”,
“solution”, “care”) do not explain what a button does or what happened to the
stream.

### 4.4 Slang without content

Informality does not call for a catchphrase. If a translation changes the
metaphor and loses the fact, rewrite the sentence. Also read the neighboring
sections so you do not repeat the same joke or caveat.

### 4.5 Internal names in front of the streamer

Color, file or module names are not interface vocabulary. Write “a tela JÁ
VOLTO” (“the BE RIGHT BACK screen”), not “o slate”; “a live continua no ar”
(“the stream stays on air”), not “o compositor segue publicando” (“the
compositor keeps publishing”). Terms such as latão (brass), tomate (tomato),
splicer, NDJSON and schemaVersion belong to the code and the technical
documentation, not to explanations for the streamer.

## 5. Text next to images and data

Explain what the visual means, not what it looks like: “A Twitch ficou 8s fora”
(“Twitch was down for 8s”) makes sense if that data exists; “a barra amarela
sumiu” (“the yellow bar disappeared”) depends on the decoration. Important
information must also be available as text.

An illustrative preview does not prove a real stream. Label examples, and do
not present synthetic metrics, old screenshots or experimental features as
current results. The [editorial protocol](../web/content/README.md) defines
evidence, dates, authorship and care with screenshots.

## 6. Mechanics

| Item                     | Rule                                                                                                                                           |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Person                   | “você” in the Portuguese interface, “you” in English, “tú” in Spanish; technical or legal language when the context needs it.                  |
| Platform                 | Use “plataforma” (en: “platform”), not a generic name that hides which destination is meant.                                                   |
| Gender (pt)              | a Twitch, a Kick, o YouTube.                                                                                                                   |
| Contraction              | “pra” in the Portuguese interface; “para” when a formal register is required.                                                                  |
| Button                   | A verb that names the action: “Atualizar agora”, “Copiar imagem”, “Abrir pasta” (en: “Update now”, “Copy image”, “Open folder”).               |
| Error                    | What could not be done, a hypothesis when there is one, and a safe next step.                                                                  |
| `aria-label` and `title` | Functional, no jokes: “Fechar o aviso da atualização” (en: “Close the update notice”).                                                         |
| Number                   | A verifiable value with its unit; do not invent precision.                                                                                     |
| Ellipsis                 | Waiting state, such as “Baixando…” (en: “Downloading…”).                                                                                       |
| CAPS                     | Names of controls/states such as BORA AO VIVO and JÁ VOLTO (en: GO LIVE, BE RIGHT BACK; es: ¡VAMOS EN VIVO!, YA VUELVO), not generic emphasis. |
| Emoji                    | Rare and functional; never the only carrier of a piece of information.                                                                         |
| Punctuation              | Supporting sentences end with a period; short titles can skip it.                                                                              |

### 6.1 Spanish

One neutral Spanish serves Spain and Latin America. Use “tú”, never “vos”,
“vosotros” or “ustedes”, and avoid words that only one country uses.

- Corneta and the platforms take no article: “Corneta lee el puerto”, “en
  Twitch”, “tu canal de Kick”.
- The computer is “tu PC” or “este equipo”; “ordenador” and “computadora” each
  belong to one side of the Atlantic. “Video” has no accent and “internet” is
  feminine.
- Questions and exclamations open and close: “¿Quieres volver?”, “¡VAMOS EN
  VIVO!”. Prefer a colon to the em dash that Portuguese and English use.
- In the app, numbers and dates follow the region of the computer. Fixed text on
  the site uses a decimal comma (“4,5 Mbps”), a space before the percent sign
  (“50 %”) and a space in numbers of five digits or more (“14 000”).
- Quote a control exactly as Corneta shows it in Spanish. Quote OBS by its own
  Spanish labels, which differ from ours: **Ajustes → Emisión**, “Clave de
  retransmisión”, “Habilitar servidor WebSocket”, source “Navegador”.
- Legal pages in Spanish are a courtesy translation. The Portuguese text is the
  binding one.

| English                     | Portuguese                   | Spanish                            |
| --------------------------- | ---------------------------- | ---------------------------------- |
| GO LIVE                     | BORA AO VIVO                 | ¡VAMOS EN VIVO!                    |
| BE RIGHT BACK / I'm back!   | JÁ VOLTO / Voltei!           | YA VUELVO / ¡Volví!                |
| Table                       | Mesa                         | Mesa                               |
| Smart, Straight up, All out | Esperto, Na lata, Caprichado | Inteligente, Tal cual, A medida    |
| Set it up for me            | Configura pra mim            | Configúralo por mí                 |
| Fetch from account          | Pegar da conta               | Traer de la cuenta                 |
| Settings / About            | Configurações / Sobre        | Ajustes / Acerca de                |
| the stream                  | a live                       | el stream                          |
| live / on air / off air     | ao vivo / no ar / fora do ar | en vivo / al aire / fuera del aire |
| stream key                  | chave de transmissão         | clave de transmisión               |
| system vault                | cofre do sistema             | bóveda del sistema                 |
| report                      | relatório                    | informe                            |
| crash report                | relato de falha              | informe de fallos                  |
| cover / tags                | capa / tags                  | miniatura / etiquetas              |
| replay / clip               | replay / corte               | repetición / clip                  |
| hotkey                      | atalho                       | atajo                              |
| phone                       | celular                      | teléfono                           |
| headphones                  | fones                        | auriculares                        |
| graphics card               | placa de vídeo               | tarjeta gráfica                    |
| frame / keyframe            | quadro / quadro-chave        | fotograma / fotograma clave        |
| upload (internet)           | upload                       | subida                             |
| re-encode                   | recodificar                  | recodificar                        |
| to stutter / a hiccup       | travar / travada             | trabarse / tirón                   |
| to drop / a drop            | cair / queda                 | caerse / caída                     |

## 7. Before you submit the change

- Check that the names match the version of the interface being described.
- Confirm facts and numbers; if you do not know the cause, do not state a
  diagnosis.
- Keep the meaning and the caveats in every language.
- Check the waiting, failure, missing-data and completion states separately.
- Do not expose keys, personal paths, chat content or internal terms.
- Read the text aloud and reread the neighboring sections.
- Run the i18n tests and, for articles, the relevant editorial checks.

## 8. Corneta in community posts

Corneta sounds like someone who leaves OBS open and gets curious about the
small annoyances that derail a live. It speaks to streamers as peers. It's
comfortable admitting that a setting is tucked away or that a choice has a
cost. When someone loses a stream, it takes the problem seriously.

The voice borrows Petro's conversational rhythm and frankness. English leads
public outreach and sounds casual and understated. In Portuguese the voice
sounds Brazilian and at ease with “fala”, “pra” and “tá”. The sense of humor
is dry and comes from familiar setup problems, like opening a third tab just
to follow the chat.

In outreach, lead with what Corneta helps the streamer do. Give technical
trade-offs where they help the reader make a decision. Open each screenshot
and check that its interface labels and sample text match the language of the
post.

**On the profile**

> Three platforms, three chat tabs? Corneta puts the chats in one place and sends your OBS feed straight from your PC. Open source (MIT).
>
> Fala! A Corneta também fala português.

**In a conversation**

> Essa parte ficou escondida mesmo. Tá em Plataformas, dentro do destino.
>
> Yeah, two platforms means two uploads from your PC. That can add up fast.
