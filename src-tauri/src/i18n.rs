// Localize user-facing messages only; persisted identifiers and IPC values remain stable.
// Keep Msg exhaustive: no wildcard match arms or non_exhaustive attribute.

use std::sync::atomic::{AtomicU32, AtomicU8, Ordering};

#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub enum Locale {
    PtBr,
    En,
}

/// Match the frontend DEFAULT_LOCALE: English unless the system prefers Portuguese.
pub const DEFAULT_LOCALE: Locale = Locale::En;

impl Locale {
    #[cfg(test)]
    pub const ALL: [Locale; 2] = [Locale::PtBr, Locale::En];

    pub fn tag(self) -> &'static str {
        match self {
            Locale::PtBr => "pt-BR",
            Locale::En => "en",
        }
    }

    /// Accept only exact catalog tags, matching the frontend's isLocale contract.
    pub fn from_tag(tag: &str) -> Option<Locale> {
        match tag {
            "pt-BR" => Some(Locale::PtBr),
            "en" => Some(Locale::En),
            _ => None,
        }
    }
}

// A process-wide atomic avoids locking or per-thread initialization in diagnostic hot paths.

struct ActiveLocale {
    value: AtomicU8,
    generation: AtomicU32,
}

impl ActiveLocale {
    const fn new() -> Self {
        Self {
            value: AtomicU8::new(0),
            generation: AtomicU32::new(0),
        }
    }

    fn get(&self) -> Locale {
        if self.value.load(Ordering::Relaxed) == 1 {
            Locale::En
        } else {
            Locale::PtBr
        }
    }

    fn set(&self, locale: Locale) {
        let value = u8::from(locale == Locale::En);
        if self.value.swap(value, Ordering::Relaxed) != value {
            self.generation.fetch_add(1, Ordering::Relaxed);
        }
    }
}

static ACTIVE: ActiveLocale = ActiveLocale::new();

/// Read once per operation to avoid mixed-language messages during a locale change.
pub fn locale() -> Locale {
    ACTIVE.get()
}

pub fn set_locale(l: Locale) {
    ACTIVE.set(l);
}

/// Invalidate native menus and tooltips only when the effective language changes.
pub fn generation() -> u32 {
    ACTIVE.generation.load(Ordering::Relaxed)
}

/// Resolve settings.language using the same fallback policy as the frontend.
pub fn resolve(setting: &str) -> Locale {
    Locale::from_tag(setting).unwrap_or_else(system_locale)
}

pub fn apply_setting(setting: &str) -> Locale {
    let l = resolve(setting);
    set_locale(l);
    l
}

/// Match OS language preferences by base language, like the frontend's matchLocale.
#[cfg(any(windows, target_os = "linux", test))]
fn match_tag(tag: &str) -> Option<Locale> {
    let base = tag
        .split(['-', '_'])
        .next()
        .unwrap_or("")
        .to_ascii_lowercase();
    match base.as_str() {
        "pt" => Some(Locale::PtBr),
        "en" => Some(Locale::En),
        _ => None,
    }
}

/// Use display-language preferences, not regional formatting, to agree with WebView2.
#[cfg(windows)]
pub fn system_locale() -> Locale {
    use windows::core::PWSTR;
    use windows::Win32::Globalization::{GetUserPreferredUILanguages, MUI_LANGUAGE_NAME};

    // Query the size first; Windows returns a double-NUL-terminated list of UTF-16 tags.
    unsafe {
        let mut count: u32 = 0;
        let mut len: u32 = 0;
        if GetUserPreferredUILanguages(MUI_LANGUAGE_NAME, &mut count, Some(PWSTR::null()), &mut len)
            .is_err()
            || len == 0
        {
            return DEFAULT_LOCALE;
        }
        let mut buf = vec![0u16; len as usize];
        if GetUserPreferredUILanguages(
            MUI_LANGUAGE_NAME,
            &mut count,
            Some(PWSTR(buf.as_mut_ptr())),
            &mut len,
        )
        .is_err()
        {
            return DEFAULT_LOCALE;
        }
        for tag in buf.split(|&c| c == 0) {
            if tag.is_empty() {
                continue;
            }
            if let Some(hit) = match_tag(&String::from_utf16_lossy(tag)) {
                return hit;
            }
        }
    }
    DEFAULT_LOCALE
}

#[cfg(target_os = "macos")]
pub fn system_locale() -> Locale {
    unsafe extern "C" {
        fn corneta_preferred_language() -> std::ffi::c_int;
    }
    // SAFETY: the bridge reads system preferences and returns a scalar.
    if unsafe { corneta_preferred_language() } == 1 {
        Locale::PtBr
    } else {
        DEFAULT_LOCALE
    }
}

/// WebKitGTK takes the page language from this same process locale, which GTK reads from the environment.
#[cfg(target_os = "linux")]
pub fn system_locale() -> Locale {
    // SAFETY: a null locale only asks for the current name, a C string copied before it can change.
    let name = unsafe {
        let name = libc::setlocale(libc::LC_CTYPE, std::ptr::null());
        if name.is_null() {
            return DEFAULT_LOCALE;
        }
        std::ffi::CStr::from_ptr(name)
            .to_string_lossy()
            .into_owned()
    };
    match_tag(&name).unwrap_or(DEFAULT_LOCALE)
}

#[cfg(not(any(windows, target_os = "macos", target_os = "linux")))]
pub fn system_locale() -> Locale {
    DEFAULT_LOCALE
}

/// Exhaustive variants and format arguments validate both locales at compile time.
macro_rules! messages {
    ($(
        $(#[cfg($platform:meta)])?
        $variant:ident $({ $($field:ident : $ty:ty),* $(,)? })? = $key:literal =>
            pt: $pt:literal,
            en: $en:literal;
    )*) => {
        #[derive(Clone, Copy, PartialEq, Eq, Debug)]
        pub enum Msg<'a> {
            $( $(#[cfg($platform)])? $variant $({ $($field: $ty),* })? ),*
        }

        #[deny(clippy::wildcard_enum_match_arm)]
        impl Msg<'_> {
            pub fn text(&self, l: Locale) -> String {
                match self {
                    $(
                        $(#[cfg($platform)])?
                        Msg::$variant $({ $($field),* })? => match l {
                            Locale::PtBr => format!($pt $($(, $field = $field)*)?),
                            Locale::En => format!($en $($(, $field = $field)*)?),
                        }
                    ),*
                }
            }

            /// Pure policies must call text with an explicit Locale instead of reading global state.
            pub fn now(&self) -> String {
                self.text(locale())
            }

            #[cfg(test)]
            pub fn key(&self) -> &'static str {
                match self {
                    $( $(#[cfg($platform)])? Msg::$variant { .. } => $key ),*
                }
            }
        }

        #[cfg(test)]
        fn all_samples() -> Vec<Msg<'static>> {
            vec![
                $( $(#[cfg($platform)])? Msg::$variant $({ $($field: Sample::sample()),* })? ),*
            ]
        }
    };
}

messages! {
    ConfigSaveStaleRevision = "rust.config.save.staleRevision" =>
        pt: "configuração mudou em outra janela; tente novamente",
        en: "your settings changed in another window — try again";
    ConfigFilePickerFilter = "rust.config.filePicker.filter" =>
        pt: "Config da Corneta",
        en: "Corneta settings";
    ConfigImportTooBig = "rust.config.import.tooBig" =>
        pt: "config excede o limite de 2 MiB",
        en: "that settings file is over the 2 MiB limit";
    ConfigImportInvalidJson { e: &'a str } = "rust.config.import.invalidJson" =>
        pt: "config inválida: {e}",
        en: "Couldn't read that settings file: {e}";
    ConfigImportBackupFailed = "rust.config.import.backupFailed" =>
        pt: "Não foi possível salvar uma cópia dos ajustes atuais. Verifique o espaço livre e as permissões da pasta de configuração.",
        en: "Couldn't back up your current settings. Check the available disk space and permissions for the settings folder.";
    ConfigLimitExceeded { label: &'a str, max: usize } = "rust.config.limitExceeded" =>
        pt: "{label} excede o limite de {max} bytes",
        en: "{label} is over the {max}-byte limit";
    ConfigInvalidValue { label: &'a str } = "rust.config.invalidValue" =>
        pt: "não consegui usar {label} — vale de 1 a 80 caracteres, só letra, número, traço (-) e sublinhado (_)",
        en: "Couldn't use {label} — 1 to 80 characters, letters, numbers, hyphen (-) and underscore (_) only";
    ConfigLabelIngestApp = "rust.config.label.ingestApp" =>
        pt: "app do ingest",
        en: "the ingest app";
    ConfigLabelIngestKey = "rust.config.label.ingestKey" =>
        pt: "chave do ingest",
        en: "the ingest key";
    ConfigLabelTargetName = "rust.config.label.targetName" =>
        pt: "nome do destino",
        en: "the destination name";
    ConfigLabelProfileName = "rust.config.label.profileName" =>
        pt: "nome do perfil",
        en: "the profile name";
    ConfigInvalidSecretNamespace = "rust.config.invalidSecretNamespace" =>
        pt: "esse lugar do cofre não é válido",
        en: "that secret slot isn't valid";
    ConfigSchemaTooNew { n: u32 } = "rust.config.schemaTooNew" =>
        pt: "config criada por uma versão mais nova (schema {n})",
        en: "these settings came from a newer version of Corneta (schema {n})";
    ConfigTooManyTargetsOrProfiles = "rust.config.tooManyTargetsOrProfiles" =>
        pt: "config excede o limite de destinos ou perfis",
        en: "too many destinations or profiles in this file";
    ConfigIngestMustBeRtmp = "rust.config.ingestMustBeRtmp" =>
        pt: "o ingest local deve usar RTMP",
        en: "the local ingest has to be RTMP";
    ConfigIngestMustBeLoopback = "rust.config.ingestMustBeLoopback" =>
        pt: "o ingest deve escutar somente em 127.0.0.1",
        en: "the local ingest can only listen on 127.0.0.1";
    ConfigInvalidIngestPort = "rust.config.invalidIngestPort" =>
        pt: "porta de ingest inválida",
        en: "that ingest port isn't valid";
    ConfigInvalidEncodingMode = "rust.config.invalidEncodingMode" =>
        pt: "modo de encoding inválido",
        en: "that encoding mode isn't valid";
    ConfigInvalidTarget = "rust.config.invalidTarget" =>
        pt: "destino possui id ou plataforma inválida",
        en: "a destination has an invalid id or platform";
    ConfigUnsupportedProtocol = "rust.config.unsupportedProtocol" =>
        pt: "protocolo de saída não suportado; use RTMP ou RTMPS",
        en: "that output protocol isn't supported — use RTMP or RTMPS";
    ConfigInvalidIngestUrl { name: &'a str } = "rust.config.invalidIngestUrl" =>
        pt: "URL de ingest inválida em {name}",
        en: "the ingest URL in {name} isn't valid";
    ConfigInvalidEncodingIn { name: &'a str } = "rust.config.invalidEncodingIn" =>
        pt: "encoding inválido em {name}",
        en: "the encoding in {name} isn't valid";
    ConfigPresetOutOfRange { name: &'a str } = "rust.config.presetOutOfRange" =>
        pt: "preset fora dos limites em {name}",
        en: "the preset in {name} is out of range";
    ConfigInvalidProfile = "rust.config.invalidProfile" =>
        pt: "perfil possui id inválido ou destinos demais",
        en: "a profile has an invalid id or too many destinations";
    ConfigInvalidProfileMode = "rust.config.invalidProfileMode" =>
        pt: "perfil possui modo inválido",
        en: "a profile has an invalid mode";
    ConfigInvalidActiveProfile = "rust.config.invalidActiveProfile" =>
        pt: "perfil ativo inválido",
        en: "the active profile isn't valid";
    ConfigInvalidOverlayPort = "rust.config.invalidOverlayPort" =>
        pt: "porta do overlay inválida",
        en: "that overlay port isn't valid";

    VaultNamespaceNotInConfig = "rust.vault.namespaceNotInConfig" =>
        pt: "esse lugar do cofre não está na sua configuração atual",
        en: "that secret slot isn't in your current setup";
    VaultSecretTooBig = "rust.vault.secretTooBig" =>
        pt: "segredo excede o limite de 8 KiB",
        en: "that secret is over the 8 KiB limit";
    VaultUnavailable = "rust.vault.unavailable" =>
        pt: "este computador não tem um cofre de senhas ativo, e é nele que a Corneta guarda as suas chaves. Instale e ative o GNOME Keyring ou o KWallet e tente de novo.",
        en: "this computer has no password vault running, and that's where Corneta keeps your keys. Install and turn on GNOME Keyring or KWallet, then try again.";
    VaultSaveFailed = "rust.vault.saveFailed" =>
        pt: "não consegui gravar no cofre do sistema; desbloqueie-o e tente novamente",
        en: "I couldn't write to the system vault; unlock it and try again";
    VaultDeleteAccessDenied = "rust.vault.deleteAccessDenied" =>
        pt: "o sistema não permitiu apagar a credencial; desbloqueie o cofre e tente novamente",
        en: "The system did not allow deleting the credential; unlock the vault and try again";
    VaultDeleteFailed = "rust.vault.deleteFailed" =>
        pt: "não consegui confirmar a exclusão da credencial; tente novamente",
        en: "I couldn't confirm that the credential was deleted; try again";
    VaultReadFailed = "rust.vault.readFailed" =>
        pt: "não consegui consultar o cofre; desbloqueie-o e tente novamente",
        en: "I couldn't read the vault; unlock it and try again";
    VaultDeleteIncomplete { failed: usize, total: usize } = "rust.vault.deleteIncomplete" =>
        pt: "não consegui apagar {failed} de {total} credenciais. A exclusão pode estar incompleta; tente desconectar novamente.",
        en: "I couldn't delete {failed} of {total} credentials. Deletion may be incomplete; try disconnecting again.";

    UploadMeasureFailed = "rust.upload.measureFailed" =>
        pt: "Não consegui medir o upload — sem internet?",
        en: "Couldn't measure your upload — no internet?";

    WindowTitleLive = "rust.window.title.live" =>
        pt: "Corneta — NO AR",
        en: "Corneta — LIVE";
    WindowTitleStarting = "rust.window.title.starting" =>
        pt: "Corneta — aguardando o OBS",
        en: "Corneta — waiting on OBS";
    WindowTitleError = "rust.window.title.error" =>
        pt: "Corneta — erro na transmissão",
        en: "Corneta — stream error";
    WindowTitleIdle = "rust.window.title.idle" =>
        pt: "Corneta",
        en: "Corneta";
    WindowChatPopoutTitle = "rust.window.chatPopout.title" =>
        pt: "Corneta — Chat",
        en: "Corneta — Chat";

    BrbFilePickerFilter = "rust.brb.filePicker.filter" =>
        pt: "Imagem ou vídeo",
        en: "Image or video";
    BrbFileNoExtension = "rust.brb.fileNoExtension" =>
        pt: "arquivo sem extensão — escolha uma imagem ou vídeo",
        en: "that file has no extension — pick an image or a video";
    BrbCopyFailed { e: &'a str } = "rust.brb.copyFailed" =>
        pt: "não consegui copiar o arquivo: {e}",
        en: "Couldn't copy the file: {e}";
    BrbStreamNotLive = "rust.brb.streamNotLive" =>
        pt: "a transmissão não está no ar.",
        en: "you're not live.";
    BrbNotArmed = "rust.brb.notArmed" =>
        pt: "o JÁ VOLTO não está armado nesta live — arme nas Configurações e recomece.",
        en: "BE RIGHT BACK isn't armed on this stream — turn it on in Settings and start over.";

    FrameNoSignal = "rust.frame.noSignal" =>
        pt: "sem sinal — entre ao vivo no OBS pra capturar o frame",
        en: "no signal — go live in OBS so I can grab the frame";
    FrameGrabFailed = "rust.frame.grabFailed" =>
        pt: "não consegui capturar o frame (sinal instável?)",
        en: "Couldn't grab the frame — signal acting up?";

    NotifyIngestRestartedTitle = "rust.notify.ingestRestarted.title" =>
        pt: "O servidor de ingestão voltou",
        en: "The ingest server is back";
    NotifyIngestRestartedBody = "rust.notify.ingestRestarted.body" =>
        pt: "Ele caiu no meio da live e a Corneta subiu de novo sozinha. O OBS e as plataformas reconectam em alguns segundos.",
        en: "It went down mid-stream and Corneta brought it back on its own. OBS and the platforms reconnect in a few seconds.";
    NotifyTargetDownTitle = "rust.notify.targetDown.title" =>
        pt: "Plataforma caiu",
        en: "A platform went down";
    NotifyTargetDownBody { name: &'a str } = "rust.notify.targetDown.body" =>
        pt: "{name} — reconectando…",
        en: "{name} — reconnecting…";
    NotifyBroadcastEndedTitle { name: &'a str } = "rust.notify.broadcastEnded.title" =>
        pt: "{name} saiu do ar",
        en: "{name} is off the air";
    NotifySignalLostTitle = "rust.notify.signalLost.title" =>
        pt: "O sinal do OBS caiu",
        en: "OBS dropped the signal";
    NotifySignalLostBody = "rust.notify.signalLost.body" =>
        pt: "Sua live está sem imagem — confira o OBS.",
        en: "Your stream has no picture — check OBS.";
    NotifyDeckPairTitle = "rust.notify.deckPair.title" =>
        pt: "Um celular quer controlar a live",
        en: "A phone wants to control your stream";
    NotifyDeckPairBody { name: &'a str } = "rust.notify.deckPair.body" =>
        pt: "“{name}” pediu pra parear. Abra a Corneta pra permitir ou recusar.",
        en: "“{name}” asked to pair. Open Corneta to allow or decline.";
    DeckServerOpenFailed { port: u16, e: &'a str } = "rust.deck.serverOpenFailed" =>
        pt: "não consegui abrir o modo deck na porta {port}: {e}",
        en: "couldn't open the deck on port {port}: {e}";
    DeckOff = "rust.deck.off" =>
        pt: "O modo deck tá desligado. Ligue em Configurações → Geral.",
        en: "The deck is off. Turn it on in Settings → General.";
    DeckNoNetwork = "rust.deck.noNetwork" =>
        pt: "Não achei uma rede local neste PC. Conecte o PC ao Wi-Fi ou ao cabo de rede.",
        en: "I couldn't find a local network on this PC. Connect it to Wi-Fi or a network cable.";
    DeckPairGone = "rust.deck.pairGone" =>
        pt: "Esse pedido de pareamento não vale mais.",
        en: "That pairing request is no longer valid.";
    DeckDeviceUnknown = "rust.deck.deviceUnknown" =>
        pt: "Esse celular não tá pareado.",
        en: "That phone isn't paired.";
    DeckDefaultDeviceName = "rust.deck.defaultDeviceName" =>
        pt: "Celular",
        en: "Phone";
    DeckObsUnavailable = "rust.deck.obsUnavailable" =>
        pt: "Não consegui falar com o OBS — vê se ele tá aberto.",
        en: "I couldn't reach OBS — check that it's open.";
    DeckObsNoMic = "rust.deck.obsNoMic" =>
        pt: "Não achei um microfone configurado no áudio do OBS.",
        en: "I couldn't find a microphone in OBS's audio settings.";
    DeckObsRefused { e: &'a str } = "rust.deck.obsRefused" =>
        pt: "O OBS recusou: {e}",
        en: "OBS refused: {e}";
    DeckRequestTimeout = "rust.deck.requestTimeout" =>
        pt: "A Corneta do PC não respondeu a tempo. Confere a tela do PC.",
        en: "Corneta on the PC didn't answer in time. Check the PC screen.";
    DeckUnknownAction = "rust.deck.unknownAction" =>
        pt: "Esse botão não existe nesta versão da Corneta.",
        en: "That button doesn't exist in this version of Corneta.";
    DeckNoPlatformTarget = "rust.deck.noPlatformTarget" =>
        pt: "Essa plataforma não tá na live.",
        en: "That platform isn't part of the stream.";
    DeckTooManyDevices { max: u16 } = "rust.deck.tooManyDevices" =>
        pt: "Já tem {max} celulares pareados. Remova um em Configurações → Geral → Modo deck.",
        en: "{max} phones are already paired. Remove one in Settings → General → Phone deck.";
    DeckTooFast = "rust.deck.tooFast" =>
        pt: "Calma, muitos toques seguidos. Tenta de novo em um instante.",
        en: "Too many taps in a row. Try again in a moment.";
    NotifyUpdateTitle { version: &'a str } = "rust.notify.update.title" =>
        pt: "Saiu a Corneta {version}",
        en: "Corneta {version} is out";
    NotifyUpdateBody = "rust.notify.update.body" =>
        pt: "Abra a Corneta e clique em “Atualizar agora”.",
        en: "Open Corneta and click “Update now”.";
    NotifyBlackScreenTitle = "rust.notify.blackScreen.title" =>
        pt: "Sua live tá com a tela preta",
        en: "Your stream is showing a black screen";
    NotifyBlackScreenBody = "rust.notify.blackScreen.body" =>
        pt: "A imagem do OBS tá toda preta há mais de 10 s — confira a cena e a captura.",
        en: "The OBS picture has been fully black for over 10 s — check your scene and capture.";
    NotifyFrozenScreenTitle = "rust.notify.frozenScreen.title" =>
        pt: "A imagem da sua live congelou",
        en: "Your stream picture is frozen";
    NotifyFrozenScreenBody = "rust.notify.frozenScreen.body" =>
        pt: "A imagem do OBS não mexe há mais de 20 s — confira a captura do jogo ou da câmera.",
        en: "The OBS picture hasn't moved for over 20 s — check your game or camera capture.";
    NotifySilentAudioTitle = "rust.notify.silentAudio.title" =>
        pt: "Sua live tá sem som",
        en: "Your stream has no sound";
    NotifySilentAudioBody = "rust.notify.silentAudio.body" =>
        pt: "Não sai som nenhum do OBS há mais de 30 s — confira o microfone e o áudio do jogo.",
        en: "No sound has come out of OBS for over 30 s — check your mic and game audio.";
    NotifyYoutubeAutoFailedTitle = "rust.notify.youtubeAutoFailed.title" =>
        pt: "YouTube automático falhou",
        en: "YouTube autopilot failed";
    NotifyYoutubeAutoFailedBody = "rust.notify.youtubeAutoFailed.body" =>
        pt: "Vou usar sua configuração manual — confira se a live apareceu no seu canal.",
        en: "I'll use your manual setup — check that the stream showed up on your channel.";
    NotifyYoutubeCleanupFailedTitle = "rust.notify.youtubeCleanupFailed.title" =>
        pt: "Confira sua live no YouTube",
        en: "Check your YouTube stream";
    NotifyYoutubeCleanupFailedBody = "rust.notify.youtubeCleanupFailed.body" =>
        pt: "Não consegui confirmar o encerramento. Confira o YouTube Studio; mantive a pendência para tentar novamente.",
        en: "I couldn't confirm that it ended. Check YouTube Studio; the pending broadcast was kept for another attempt.";
    NotifyBitrateDownTitle = "rust.notify.bitrateDown.title" =>
        pt: "Internet apertou",
        en: "Your internet choked";
    NotifyBitrateDownBody { target_name: &'a str } = "rust.notify.bitrateDown.body" =>
        pt: "{target_name}: baixei a qualidade por um tempo pra live não travar.",
        en: "{target_name}: I dropped the quality for a bit so the stream wouldn't stutter.";
    NotifyBitrateUpTitle = "rust.notify.bitrateUp.title" =>
        pt: "Internet estabilizou",
        en: "Your internet settled down";
    NotifyBitrateUpBody { target_name: &'a str } = "rust.notify.bitrateUp.body" =>
        pt: "{target_name}: qualidade de volta ao normal.",
        en: "{target_name}: quality's back to normal.";
    NotifyEncoderFallbackTitle = "rust.notify.encoderFallback.title" =>
        pt: "O encoder da placa de vídeo falhou",
        en: "The GPU encoder failed";
    NotifyEncoderFallbackBody { target_name: &'a str } = "rust.notify.encoderFallback.body" =>
        pt: "{target_name}: passei a codificar no processador (x264) até o fim da live.",
        en: "{target_name}: I switched to encoding on the processor (x264) until the stream ends.";
    NotifyLiveTitle = "rust.notify.live.title" =>
        pt: "Corneta no ar 📣",
        en: "Corneta's on air 📣";
    NotifyLiveBody = "rust.notify.live.body" =>
        pt: "Sua transmissão começou.",
        en: "Your stream started.";
    NotifyTargetErrorTitle = "rust.notify.targetError.title" =>
        pt: "Destino com erro",
        en: "Destination error";
    NotifyTargetErrorBody { name: &'a str, msg: &'a str } = "rust.notify.targetError.body" =>
        pt: "{name}: {msg}",
        en: "{name}: {msg}";

    TargetErrorKeyRejected = "rust.target.error.keyRejected" =>
        pt: "Chave recusada — cole a chave nova em Plataformas e clique em Tentar de novo.",
        en: "The platform turned down your stream key — paste the new one in Platforms and hit Try again.";
    TargetSignalLostMessage = "rust.target.signalLost.message" =>
        pt: "sua live está sem imagem — confira o OBS",
        en: "your stream has no picture — check OBS";
    TargetYoutubeAutoFallback = "rust.target.youtubeAutoFallback" =>
        pt: "YouTube automático falhou — usando sua config manual.",
        en: "YouTube autopilot failed — using your manual setup.";
    TargetNotLive = "rust.target.notLive" =>
        pt: "destino não está ao vivo",
        en: "that destination isn't live";
    TargetNotInThisStream = "rust.target.notInThisStream" =>
        pt: "essa plataforma não está nesta transmissão.",
        en: "that platform isn't in this stream.";
    TargetJoinTooEarly = "rust.target.joinTooEarly" =>
        pt: "A live ainda está começando. Espere uns segundos e tente de novo.",
        en: "Your live is still starting. Wait a few seconds and try again.";
    TargetNotFound = "rust.target.notFound" =>
        pt: "destino não encontrado",
        en: "destination not found";
    TargetErrorNoConnection = "rust.target.error.noConnection" =>
        pt: "Sem conexão com a plataforma — tentando de novo.",
        en: "No connection to the platform — trying again.";
    TargetErrorDestinationRefused = "rust.target.error.destinationRefused" =>
        pt: "Endereço ou chave recusados — confira o destino em Plataformas e clique em Tentar de novo.",
        en: "Address or key rejected — check the destination in Platforms and click Try again.";
    TargetErrorConnectionDropped = "rust.target.error.connectionDropped" =>
        pt: "A conexão caiu — reconectando.",
        en: "The connection dropped — reconnecting.";
    TargetErrorShaky = "rust.target.error.shaky" =>
        pt: "Instabilidade no envio — reconectando.",
        en: "Something's shaky on the way out — reconnecting.";

    EngineAlreadyLive = "rust.engine.alreadyLive" =>
        pt: "já está no ar.",
        en: "you're already live.";
    EngineRehearsing = "rust.engine.rehearsing" =>
        pt: "tem um ensaio rodando. Espere ele acabar ou cancele.",
        en: "a rehearsal is running. Wait for it to finish or cancel it.";
    UpdateInProgress = "rust.update.inProgress" =>
        pt: "A Corneta está atualizando. Espere ela reabrir antes de começar a live.",
        en: "Corneta is updating. Wait for it to reopen before starting your stream.";
    UpdateRequiresStopped = "rust.update.requiresStopped" =>
        pt: "Encerre a live e espere a gravação terminar antes de atualizar.",
        en: "End your stream and wait for the recording to finish before updating.";
    UpdateUnavailable = "rust.update.unavailable" =>
        pt: "A atualização não está disponível nesta janela ou versão da Corneta.",
        en: "Updates are not available in this Corneta window or build.";
    UpdateCheckAgain = "rust.update.checkAgain" =>
        pt: "Procure atualizações novamente na tela Sobre e tente de novo.",
        en: "Check for updates again on the About screen, then retry.";
    UpdateFailed = "rust.update.failed" =>
        pt: "Não consegui concluir a atualização. Confira sua conexão e tente de novo.",
        en: "Couldn't complete the update. Check your connection and try again.";
    #[cfg(any(target_os = "macos", test))]
    NotInstalled = "rust.app.notInstalled" =>
        pt: "A Corneta está aberta direto do arquivo que você baixou. Arraste ela pra pasta Aplicativos, abra por lá e tente de novo.",
        en: "Corneta is open straight from the file you downloaded. Drag it to the Applications folder, open it from there and try again.";
    #[cfg(any(windows, test))]
    StoreUpdateFailed = "rust.update.storeFailed" =>
        pt: "Não consegui consultar ou atualizar pela Microsoft Store. Confira sua conexão e sua conta na Store e tente novamente.",
        en: "Couldn't check or update through Microsoft Store. Check your connection and Store account, then retry.";
    #[cfg(any(windows, test))]
    StoreUpdateBattery = "rust.update.storeBattery" =>
        pt: "Conecte o computador à energia e tente atualizar novamente.",
        en: "Connect your computer to power, then try updating again.";
    #[cfg(any(windows, test))]
    StoreUpdateNetwork = "rust.update.storeNetwork" =>
        pt: "A Microsoft Store precisa de uma conexão Wi-Fi adequada para baixar a atualização. Confira a rede e tente novamente.",
        en: "Microsoft Store needs a suitable Wi-Fi connection to download the update. Check your network and retry.";
    EngineNoPlatformEnabled = "rust.engine.noPlatformEnabled" =>
        pt: "Nenhuma plataforma ativa.",
        en: "No platforms are turned on.";
    EngineMissingSidecar = "rust.engine.missingSidecar" =>
        pt: "Faltam arquivos internos da Corneta — reinstale o app.",
        en: "Corneta's own files are missing — reinstall the app.";
    EngineMediamtxNoStart = "rust.engine.mediamtxNoStart" =>
        pt: "Não consegui subir o servidor de ingestão — reinicie a Corneta e tente de novo.",
        en: "Couldn't start the ingest server — restart Corneta and try again.";
    EngineIngestPortInUse { port: u16 } = "rust.engine.ingestPortInUse" =>
        pt: "O servidor de ingestão caiu: a porta {port} está ocupada por outro programa ou reservada pelo sistema. Feche o que estiver usando essa porta e tenta de novo.",
        en: "The ingest server crashed: port {port} is taken by another program or reserved by the system. Close whatever's using it and try again.";
    EngineNoFreePort = "rust.engine.noFreePort" =>
        pt: "Não achei uma porta livre neste PC. Feche o programa que está usando a porta e tenta de novo.",
        en: "I couldn't find a free port on this PC. Close the program that's using the port and try again.";
    EngineInvalidIngestUrl = "rust.engine.invalidIngestUrl" =>
        pt: "URL de ingestão inválida",
        en: "Invalid ingest URL";
    EngineMediamtxDied = "rust.engine.mediamtxDied" =>
        pt: "O servidor de ingestão caiu — tenta de novo.",
        en: "The ingest server crashed — try again.";

    YoutubeDefaultBroadcastTitle = "rust.youtube.defaultBroadcastTitle" =>
        pt: "Ao vivo",
        en: "Live";
    YoutubeRehearsalBroadcastTitle = "rust.youtube.rehearsalBroadcastTitle" =>
        pt: "Ensaio da Corneta (privado)",
        en: "Corneta rehearsal (private)";

    SessionNotFound = "rust.session.notFound" =>
        pt: "não achei o relatório dessa live",
        en: "couldn't find that stream's report";
    SessionDirUnavailable = "rust.session.dirUnavailable" =>
        pt: "não consegui chegar na pasta dos relatórios",
        en: "couldn't reach the reports folder";
    RecordingFolderUnavailable = "rust.record.folderUnavailable" =>
        pt: "Não consegui abrir a pasta de gravações. Confira se ela está disponível.",
        en: "Couldn't open the recording folder. Check that it's available.";
    SessionDefaultMarkerLabel = "rust.session.defaultMarkerLabel" =>
        pt: "Momento",
        en: "Moment";
    SessionNotRecording = "rust.session.notRecording" =>
        pt: "não estou gravando nenhuma live agora",
        en: "I'm not recording a stream right now";
    SessionInvalidId = "rust.session.invalidId" =>
        pt: "essa live não tem um id válido",
        en: "that stream id isn't valid";
    SessionDeleteFailed { e: &'a str } = "rust.session.deleteFailed" =>
        pt: "não consegui apagar o arquivo: {e}",
        en: "Couldn't delete the file: {e}";
    SessionPinFailed { e: &'a str } = "rust.session.pinFailed" =>
        pt: "não consegui mudar se essa live fica guardada: {e}",
        en: "couldn't change whether that stream is kept: {e}";
    RecordingPreparationBusy = "rust.record.preparationBusy" =>
        pt: "a gravação ainda está sendo preparada — espere terminar antes de apagar",
        en: "the recording is still being prepared — wait until it finishes before deleting";
    RecordDirUnusable = "rust.record.dirUnusable" =>
        pt: "não consigo gravar nessa pasta — confira se ela existe e se dá pra escrever nela",
        en: "I can't record to that folder — check that it exists and is writable";
    RecordRetryNotLive = "rust.record.retryNotLive" =>
        pt: "só dá pra retomar a gravação com a live no ar",
        en: "I can only restart recording while you're live";
    RecordRetryAlreadyRunning = "rust.record.retryAlreadyRunning" =>
        pt: "já estou gravando — não precisa retomar",
        en: "I'm already recording — no need to restart";
    RecordRetryUnavailable = "rust.record.retryUnavailable" =>
        pt: "essa live começou sem gravação, então não tenho o que retomar",
        en: "this stream started without recording, so there's nothing to restart";
    ClipsLiveBusy = "rust.clips.liveBusy" =>
        pt: "espere a live ou o ensaio terminar para exportar clipes 9:16 — durante a transmissão só o corte rápido 16:9 está liberado",
        en: "wait until the stream or rehearsal ends before exporting 9:16 clips — only fast 16:9 copy cuts can run while live";
    ClipsAlreadyRunning = "rust.clips.alreadyRunning" =>
        pt: "já existe uma exportação de clipes em andamento",
        en: "a clip export is already running";
    ClipsDiskLow = "rust.clips.diskLow" =>
        pt: "espaço insuficiente no disco escolhido para salvar esses clipes",
        en: "not enough free disk space in that folder to save these clips";
    ClipsInvalidDir = "rust.clips.invalidDir" =>
        pt: "não consigo salvar clipes nessa pasta — confira se ela existe e aceita gravação",
        en: "I can't save clips to that folder — check that it exists and is writable";
    ClipsNoFolder = "rust.clips.noFolder" =>
        pt: "ainda não há nenhuma pasta de clipes exportada nesta sessão",
        en: "no clips folder has been exported in this session yet";
    ClipsReserveFailed = "rust.clips.reserveFailed" =>
        pt: "Não foi possível criar o arquivo de saída. Verifique a pasta e o espaço livre.",
        en: "Could not create the output file. Check the folder and free space.";
    ClipsExportFailed = "rust.clips.exportFailed" =>
        pt: "A conversão falhou. Verifique a gravação e tente de novo.",
        en: "Conversion failed. Check the recording and retry.";
    ClipsCleanupFailed = "rust.clips.cleanupFailed" =>
        pt: "Um arquivo parcial não pôde ser removido. Confira a pasta de saída.",
        en: "A partial file could not be removed. Check the output folder.";
    ClipsEmpty = "rust.clips.empty" =>
        pt: "nenhum clipe válido foi enviado para exportação",
        en: "no valid clips were queued for export";

    OpenExternalRefused = "rust.open.externalRefused" =>
        pt: "Não vou abrir esse link — só abro endereço que começa com https://",
        en: "I won't open that link — it has to be a plain https:// address";
    OpenExternalFailed { e: &'a str } = "rust.open.externalFailed" =>
        pt: "não consegui abrir o link — abre no navegador na mão: {e}",
        en: "Couldn't open the link — open it in your browser by hand: {e}";

    TestHostUnresolved { host: &'a str } = "rust.test.hostUnresolved" =>
        pt: "não achei {host} — confira o endereço",
        en: "Couldn't find {host} — check the address";
    TestAddressUnresolved { host: &'a str } = "rust.test.addressUnresolved" =>
        pt: "não consegui achar o endereço de {host} — confira a URL",
        en: "Couldn't find an address for {host} — check the URL";
    TestHostAnswered { host: &'a str } = "rust.test.hostAnswered" =>
        pt: "{host} respondeu",
        en: "{host} answered";
    TestNoAnswer { host: &'a str, port: u16 } = "rust.test.noAnswer" =>
        pt: "sem resposta de {host}:{port} — confira a URL/rede",
        en: "No answer from {host}:{port} — check the URL and your connection";

    AlertSourceNotFound = "rust.alertSource.notFound" =>
        pt: "fonte não encontrada",
        en: "source not found";
    AlertSourcePasteTokenFirst = "rust.alertSource.pasteTokenFirst" =>
        pt: "cole o token primeiro",
        en: "paste the token first";
    AlertSourceTokenOk = "rust.alertSource.tokenOk" =>
        pt: "token válido",
        en: "token works";

    DiagReportHeader { version: &'a str, os: &'a str, arch: &'a str, config: &'a str } = "rust.diag.reportHeader" =>
        pt: "Corneta {version}\nSO: {os} {arch}\n\nRESUMO DA CONFIGURAÇÃO (somente campos técnicos permitidos)\n{config}\n",
        en: "Corneta {version}\nOS: {os} {arch}\n\nCONFIGURATION SUMMARY (allowlisted technical fields only)\n{config}\n";
    DiagFilePickerFilter = "rust.diag.filePicker.filter" =>
        pt: "Diagnóstico da Corneta",
        en: "Corneta diagnostics";

    BrbFileNameFallback = "rust.brb.fileNameFallback" =>
        pt: "arquivo",
        en: "file";
    MesaServerOpenFailed { e: &'a str } = "rust.mesa.serverOpenFailed" =>
        pt: "falha ao abrir o servidor da Mesa: {e}",
        en: "couldn't start the Mesa server: {e}";
    OverlayPortOpenFailed { port: u16, e: &'a str } = "rust.overlay.portOpenFailed" =>
        pt: "não consegui abrir o overlay na porta {port} — parece ocupada por outro programa ({e}). Feche o que estiver usando essa porta e ligue o overlay de novo.",
        en: "couldn't open the overlay on port {port} — another program may be using it ({e}). Close whatever is using that port and start the overlay again.";
    OverlayDemoAlertMessage = "rust.overlay.demo.alertMessage" =>
        pt: "bora cornetar! 📣",
        en: "let's gooo!! 📣";
    OverlayDemoChatText = "rust.overlay.demo.chatText" =>
        pt: "salve, bora cornetar! Kappa",
        en: "yo yo, let's gooo! Kappa";
    OverlayDemoChatTextFragment = "rust.overlay.demo.chatTextFragment" =>
        pt: "salve, bora cornetar! ",
        en: "yo yo, let's gooo! ";
    OverlayDemoSource = "rust.overlay.demo.source" =>
        pt: "teste",
        en: "test";

    CounterDefaultName = "rust.counter.defaultName" =>
        pt: "Contador",
        en: "Counter";
    CounterNotFound = "rust.counter.notFound" =>
        pt: "Esse contador não existe mais.",
        en: "That counter is gone.";

    PrivacySettingsUnknown = "rust.privacySettings.unknown" =>
        pt: "configuração desconhecida",
        en: "I don't know that setting";

    #[cfg(any(target_os = "macos", test))]
    MenuAbout { name: &'a str } = "rust.menu.about" =>
        pt: "Sobre a {name}",
        en: "About {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuServices = "rust.menu.services" =>
        pt: "Serviços",
        en: "Services";
    #[cfg(any(target_os = "macos", test))]
    MenuHide { name: &'a str } = "rust.menu.hide" =>
        pt: "Ocultar {name}",
        en: "Hide {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuHideOthers = "rust.menu.hideOthers" =>
        pt: "Ocultar Outros",
        en: "Hide Others";
    #[cfg(any(target_os = "macos", test))]
    MenuShowAll = "rust.menu.showAll" =>
        pt: "Mostrar Tudo",
        en: "Show All";
    #[cfg(any(target_os = "macos", test))]
    MenuQuit { name: &'a str } = "rust.menu.quit" =>
        pt: "Encerrar {name}",
        en: "Quit {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuFile = "rust.menu.file" =>
        pt: "Arquivo",
        en: "File";
    #[cfg(any(target_os = "macos", test))]
    MenuClose = "rust.menu.close" =>
        pt: "Fechar Janela",
        en: "Close Window";
    #[cfg(any(target_os = "macos", test))]
    MenuEdit = "rust.menu.edit" =>
        pt: "Editar",
        en: "Edit";
    #[cfg(any(target_os = "macos", test))]
    MenuUndo = "rust.menu.undo" =>
        pt: "Desfazer",
        en: "Undo";
    #[cfg(any(target_os = "macos", test))]
    MenuRedo = "rust.menu.redo" =>
        pt: "Refazer",
        en: "Redo";
    #[cfg(any(target_os = "macos", test))]
    MenuCut = "rust.menu.cut" =>
        pt: "Cortar",
        en: "Cut";
    #[cfg(any(target_os = "macos", test))]
    MenuCopy = "rust.menu.copy" =>
        pt: "Copiar",
        en: "Copy";
    #[cfg(any(target_os = "macos", test))]
    MenuPaste = "rust.menu.paste" =>
        pt: "Colar",
        en: "Paste";
    #[cfg(any(target_os = "macos", test))]
    MenuSelectAll = "rust.menu.selectAll" =>
        pt: "Selecionar Tudo",
        en: "Select All";
    #[cfg(any(target_os = "macos", test))]
    MenuWindow = "rust.menu.window" =>
        pt: "Janela",
        en: "Window";
    #[cfg(any(target_os = "macos", test))]
    MenuMinimize = "rust.menu.minimize" =>
        pt: "Minimizar",
        en: "Minimize";
    #[cfg(any(target_os = "macos", test))]
    MenuZoom = "rust.menu.zoom" =>
        pt: "Zoom",
        en: "Zoom";
    #[cfg(any(target_os = "macos", test))]
    MenuHelp = "rust.menu.help" =>
        pt: "Ajuda",
        en: "Help";

    TrayOpen = "rust.tray.open" =>
        pt: "Abrir Corneta",
        en: "Open Corneta";
    TrayQuit = "rust.tray.quit" =>
        pt: "Sair",
        en: "Quit";
    ExitTitle = "rust.exit.title" =>
        pt: "Sair da Corneta?",
        en: "Quit Corneta?";
    ExitConfirm = "rust.exit.confirm" =>
        pt: "Encerrar e sair",
        en: "End stream and quit";
    ExitCancel = "rust.exit.cancel" =>
        pt: "Cancelar",
        en: "Cancel";
    ExitLiveWarning = "rust.exit.liveWarning" =>
        pt: "Você está AO VIVO. Sair encerra a transmissão.",
        en: "You are LIVE. Quitting ends the stream.";
    TrayLiveHintTitle = "rust.tray.liveHintTitle" =>
        pt: "Sua live continua no ar",
        en: "Your stream is still live";
    TrayLiveHintBody = "rust.tray.liveHintBody" =>
        pt: "A Corneta ficou perto do relógio. Pra sair de vez, use o menu do ícone.",
        en: "Corneta is near the clock. To quit, use the menu of its icon.";
    TrayIdleHintTitle = "rust.tray.idleHintTitle" =>
        pt: "A Corneta continua aqui",
        en: "Corneta is still running";
    TrayIdleHintBody = "rust.tray.idleHintBody" =>
        pt: "Ela ficou perto do relógio — não fechou. Pra sair de vez, use o menu do ícone.",
        en: "It's near the clock — it hasn't closed. To quit, use the menu of its icon.";
    TrayTooltipIdle = "rust.tray.tooltip.idle" =>
        pt: "Corneta",
        en: "Corneta";
    TrayTooltipStarting = "rust.tray.tooltip.starting" =>
        pt: "Corneta · aguardando OBS",
        en: "Corneta · waiting on OBS";
    TrayTooltipError = "rust.tray.tooltip.error" =>
        pt: "Corneta · erro",
        en: "Corneta · error";
    TrayTooltipLive { n: usize } = "rust.tray.tooltip.live" =>
        pt: "Corneta · no ar ({n})",
        en: "Corneta · live ({n})";
    TrayTargetReconnecting = "rust.tray.target.reconnecting" =>
        pt: "reconectando",
        en: "reconnecting";
    TrayTargetError = "rust.tray.target.error" =>
        pt: "erro",
        en: "error";
    TrayTargetSignalLost = "rust.tray.target.signalLost" =>
        pt: "sem sinal do OBS",
        en: "no signal from OBS";
    TrayTargetPaused = "rust.tray.target.paused" =>
        pt: "pausado",
        en: "paused";
    TrayTargetWaiting = "rust.tray.target.waiting" =>
        pt: "aguardando sinal",
        en: "waiting for signal";
    TrayTargetBrb = "rust.tray.target.brb" =>
        pt: "JÁ VOLTO no ar",
        en: "BE RIGHT BACK on air";
    TrayTargetConnecting = "rust.tray.target.connecting" =>
        pt: "conectando",
        en: "connecting";

    ObsConnectionClosed = "rust.obs.connectionClosed" =>
        pt: "o OBS fechou a conexão",
        en: "OBS closed the connection";
    ObsConnectFailed { url: &'a str, e: &'a str } = "rust.obs.connectFailed" =>
        pt: "não consegui conectar no obs-websocket ({url}): {e}. No OBS, ative em Ferramentas → Configurações do servidor WebSocket.",
        en: "Couldn't connect to obs-websocket ({url}): {e}. In OBS, turn it on under Tools → WebSocket Server Settings.";
    ObsPasswordRequired = "rust.obs.passwordRequired" =>
        pt: "O obs-websocket tá com senha — cola ela em Configurações → OBS.",
        en: "obs-websocket has a password — put it in Settings → OBS.";
    ObsPasswordRejected = "rust.obs.passwordRejected" =>
        pt: "O OBS recusou a senha do obs-websocket — confere ela em Configurações → OBS.",
        en: "OBS rejected the obs-websocket password — check it in Settings → OBS.";
    ObsIdentifyFailed { identified: &'a str } = "rust.obs.identifyFailed" =>
        pt: "não consegui entrar no OBS (senha errada?): {identified}",
        en: "Couldn't sign in to OBS (wrong password?): {identified}";
    ObsRefusedConfig { response: &'a str } = "rust.obs.refusedConfig" =>
        pt: "o OBS recusou a configuração: {response}",
        en: "OBS turned down the setup: {response}";
    ObsVideoOutputActive = "rust.obs.video.outputActive" =>
        pt: "o OBS só deixa mudar o vídeo com a transmissão e a gravação paradas",
        en: "OBS only lets the video change while streaming and recording are stopped";
    ObsVideoUnreadable = "rust.obs.video.unreadable" =>
        pt: "não consegui ler as configurações de vídeo do OBS",
        en: "I couldn't read OBS's video settings";
    ObsVideoBackupFailed = "rust.obs.video.backupFailed" =>
        pt: "não consegui guardar uma cópia das configurações do OBS, então não mudei nada",
        en: "I couldn't save a copy of OBS's settings, so I didn't change anything";
    ObsVideoNoBackup = "rust.obs.video.noBackup" =>
        pt: "não tem ajuste da Corneta pra desfazer no OBS",
        en: "there's no Corneta adjustment to undo in OBS";
    ObsRefusedRequest { req_type: &'a str, response: &'a str } = "rust.obs.refusedRequest" =>
        pt: "o OBS recusou {req_type}: {response}",
        en: "OBS turned down {req_type}: {response}";
    ObsWithoutBrowserSource = "rust.obs.withoutBrowserSource" =>
        pt: "esse OBS veio sem a fonte Navegador (Browser Source), que a Corneta usa pra pôr isso na cena. No Linux, instale o OBS pelo Flathub ou, no Ubuntu, pelo PPA oficial do OBS.",
        en: "This OBS came without the Browser source, which Corneta uses to put this in your scene. On Linux, install OBS from Flathub or, on Ubuntu, from the official OBS PPA.";
    ObsSourceNameTaken { input_name: &'a str, kind: &'a str } = "rust.obs.sourceNameTaken" =>
        pt: "já existe uma fonte \"{input_name}\" no OBS (do tipo {kind}). Renomeie ou apague pra a Mesa usar esse nome.",
        en: "There's already a source called \"{input_name}\" in OBS (a {kind}). Rename or delete it so the Table can use that name.";
    ObsCurrentSceneUnknown = "rust.obs.currentSceneUnknown" =>
        pt: "não consegui descobrir a cena atual do OBS",
        en: "Couldn't tell which OBS scene is on";
    ObsRefusedSceneItem { added: &'a str } = "rust.obs.refusedSceneItem" =>
        pt: "o OBS recusou pôr a Mesa na cena atual: {added}",
        en: "OBS wouldn't put the Table into the current scene: {added}";
    ObsRefusedSource { resp: &'a str } = "rust.obs.refusedSource" =>
        pt: "o OBS recusou a fonte da Mesa: {resp}",
        en: "OBS turned down the Table source: {resp}";
    ObsRefusedRemoveSource { resp: &'a str } = "rust.obs.refusedRemoveSource" =>
        pt: "o OBS recusou remover a fonte da Mesa: {resp}",
        en: "OBS wouldn't remove the Table source: {resp}";

    ChatBadgeMonths { badge: &'a str, months: &'a str } = "rust.chat.badgeMonths" =>
        pt: "{badge} · {months} meses",
        en: "{badge} · {months} months";
    ChatCelebrationMonths { months: &'a str } = "rust.chat.celebrationMonths" =>
        pt: "{months} meses de inscrição",
        en: "{months} months subscribed";
    ChatHypeTrainStarted { level: &'a str } = "rust.chat.hypeTrainStarted" =>
        pt: "🚂 Hype Train começou! Nível {level}",
        en: "🚂 Hype Train started! Level {level}";
    ChatHypeTrainEnded { level: &'a str } = "rust.chat.hypeTrainEnded" =>
        pt: "🚂 Hype Train terminou no nível {level}",
        en: "🚂 Hype Train ended at level {level}";
    ChatSharedChatStarted { channels: &'a str } = "rust.chat.sharedChatStarted" =>
        pt: "Chat compartilhado começou: {channels}",
        en: "Shared chat started: {channels}";
    ChatSharedChatEnded = "rust.chat.sharedChatEnded" =>
        pt: "O chat compartilhado terminou",
        en: "Shared chat ended";
    ChatGiftReceived { user: &'a str } = "rust.chat.giftReceived" =>
        pt: "{user} recebeu uma assinatura de presente",
        en: "{user} received a gift membership";
    ChatGiftRecipient { recipient: &'a str } = "rust.chat.giftRecipient" =>
        pt: "🎁 para {recipient}",
        en: "🎁 for {recipient}";
    ChatUnknownUser = "rust.chat.unknownUser" =>
        pt: "alguém",
        en: "someone";
    ChatEmptyMessage = "rust.chat.emptyMessage" =>
        pt: "mensagem vazia",
        en: "nothing to send";
    // A poisoned mutex cannot recover by retrying; the message asks for a process restart.
    ChatStateLocked = "rust.chat.stateLocked" =>
        pt: "Não consegui enviar a mensagem — feche e abra a Corneta.",
        en: "Couldn't send your message — close and reopen Corneta.";
    ChatSelfAuthor = "rust.chat.selfAuthor" =>
        pt: "você",
        en: "you";
    ChatNoChannelSignedIn = "rust.chat.noChannelSignedIn" =>
        pt: "nenhum canal logado pra enviar",
        en: "you're not signed in to any channel — sign in first";
    ChatBadgeMember = "rust.chat.badge.member" =>
        pt: "MEMBRO",
        en: "MEMBER";
    ChatYoutubeNotSignedIn = "rust.chat.youtube.notSignedIn" =>
        pt: "entre no YouTube pra mandar mensagem",
        en: "sign in to YouTube to send messages";
    ChatYoutubeNoActiveLive = "rust.chat.youtube.noActiveLive" =>
        pt: "Nenhuma live ativa no YouTube agora",
        en: "No live stream running on YouTube right now";
    ChatYoutubeApiError { c: u16, reason: &'a str } = "rust.chat.youtube.apiError" =>
        pt: "O YouTube recusou a solicitação (HTTP {c}; código {reason}). Confira sua conta e tente novamente.",
        en: "YouTube rejected the request (HTTP {c}; code {reason}). Check your account and try again.";
    TwitchStreamKeyWrongTarget = "rust.twitch.streamKey.wrongTarget" =>
        pt: "Esse destino não é da Twitch.",
        en: "That destination isn't a Twitch one.";
    TwitchStreamKeyNeedsLogin = "rust.twitch.streamKey.needsLogin" =>
        pt: "Entre com a Twitch na Corneta para pegar a chave pela conta.",
        en: "Sign in with Twitch in Corneta to fetch the key from your account.";
    TwitchStreamKeyReconnect = "rust.twitch.streamKey.reconnect" =>
        pt: "Reconecte a Twitch para a Corneta poder ler sua chave de transmissão.",
        en: "Reconnect Twitch so Corneta can read your stream key.";
    TwitchStreamKeyRefused { reason: &'a str } = "rust.twitch.streamKey.refused" =>
        pt: "A Twitch não liberou a chave: {reason}",
        en: "Twitch didn't release the key: {reason}";
    KickStreamKeyWrongTarget = "rust.kick.streamKey.wrongTarget" =>
        pt: "Esse destino não é da Kick.",
        en: "That destination isn't a Kick one.";
    KickStreamKeyNeedsLogin = "rust.kick.streamKey.needsLogin" =>
        pt: "Entre com a Kick na Corneta para pegar a chave pela conta.",
        en: "Sign in with Kick in Corneta to fetch the key from your account.";
    KickStreamKeyReconnect = "rust.kick.streamKey.reconnect" =>
        pt: "Reconecte a Kick para a Corneta poder ler sua chave de transmissão.",
        en: "Reconnect Kick so Corneta can read your stream key.";
    KickStreamKeyFailed = "rust.kick.streamKey.failed" =>
        pt: "Não consegui pegar a chave na Kick. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from Kick. Try again or paste it by hand.";
    StreamKeyFailed = "rust.streamKey.failed" =>
        pt: "Não consegui pegar a chave pela conta. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from your account. Try again or paste it by hand.";
    TwitchStreamKeyFailed = "rust.twitch.streamKey.failed" =>
        pt: "Não consegui pegar a chave na Twitch. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from Twitch. Try again or paste it by hand.";
    ChatYoutubeTransportError = "rust.chat.youtube.transportError" =>
        pt: "Não consegui conectar ao YouTube. Confira sua conexão e tente novamente.",
        en: "I couldn't connect to YouTube. Check your connection and try again.";
    ChatYoutubeApiTemporary { c: u16, reason: &'a str } = "rust.chat.youtube.apiTemporary" =>
        pt: "O YouTube está indisponível ou limitou os pedidos (HTTP {c}; código {reason}). Aguarde e tente novamente.",
        en: "YouTube is unavailable or limiting requests (HTTP {c}; code {reason}). Wait and try again.";
    YoutubeDailyQuota { at: &'a str } = "rust.youtube.dailyQuota" =>
        pt: "A cota diária da API do YouTube acabou. Ela volta às {at} (meia-noite no horário do Pacífico); até lá, a live automática, o título e o chat pelo app no YouTube ficam parados.",
        en: "The daily YouTube API quota is used up. It resets at {at} (midnight Pacific time); until then, automatic lives, title changes and app chat on YouTube are on hold.";

    AlertsTokenInvalidOrExpired = "rust.alerts.tokenInvalidOrExpired" =>
        pt: "token inválido ou expirado",
        en: "that token is invalid or expired";
    AlertsNoConnection { kind: &'a str } = "rust.alerts.noConnection" =>
        pt: "sem conexão ({kind})",
        en: "no connection ({kind})";
    AlertsConnectFailed = "rust.alerts.connectFailed" =>
        pt: "não consegui conectar",
        en: "Couldn't connect";
    AlertsUnknownSourceKind = "rust.alerts.unknownSourceKind" =>
        pt: "fonte de alerta desconhecida",
        en: "I don't know that alert source";
    AlertsStreamElementsTimeout = "rust.alerts.streamElementsTimeout" =>
        pt: "o StreamElements não confirmou a tempo — tente de novo",
        en: "StreamElements didn't confirm in time — try again";
    AlertsProbeTimeout = "rust.alerts.probeTimeout" =>
        pt: "sem resposta a tempo — tente de novo",
        en: "No answer in time — try again";

    YoutubeKeyPasteFirst = "rust.youtubeKey.pasteFirst" =>
        pt: "cole a API key primeiro",
        en: "paste the API key first";
    YoutubeKeyValid = "rust.youtubeKey.valid" =>
        pt: "chave válida",
        en: "key works";
    YoutubeKeyInvalid = "rust.youtubeKey.invalid" =>
        pt: "chave inválida — confira se copiou certo",
        en: "that key's wrong — check you copied all of it";
    YoutubeKeyApiNotEnabled = "rust.youtubeKey.apiNotEnabled" =>
        pt: "ative a YouTube Data API v3 no projeto dessa chave",
        en: "turn on YouTube Data API v3 in that key's project";
    YoutubeKeyRestricted = "rust.youtubeKey.restricted" =>
        pt: "essa chave tem restrição de app/IP — libere pra uso geral",
        en: "that key is locked to an app or IP — open it up for general use";
    YoutubeKeyValidQuotaMaxed = "rust.youtubeKey.validQuotaMaxed" =>
        pt: "chave válida (mas a cota do dia está no limite)",
        en: "key works (but today's quota is maxed out)";
    YoutubeKeyApiError { code: u16, msg: &'a str } = "rust.youtubeKey.apiError" =>
        pt: "YouTube {code}: {msg}",
        en: "YouTube {code}: {msg}";
    YoutubeKeyApiStatus { code: u16 } = "rust.youtubeKey.apiStatus" =>
        pt: "YouTube respondeu {code}",
        en: "YouTube answered {code}";
    YoutubeKeyNoConnection = "rust.youtubeKey.noConnection" =>
        pt: "sem conexão com o YouTube (rede/proxy?)",
        en: "No connection to YouTube — network or proxy?";

    AuthBrokerDown = "rust.auth.brokerDown" =>
        pt: "Não consegui falar com o serviço de login — sem internet?",
        en: "Couldn't reach the login service — no internet?";
    AuthBrokerNotConfigured = "rust.auth.brokerNotConfigured" =>
        pt: "O serviço de login ainda não está configurado no servidor",
        en: "The login service isn't set up on the server yet";
    AuthBrokerSessionExpired = "rust.auth.brokerSessionExpired" =>
        pt: "A sessão expirou — entre de novo",
        en: "Your session expired — sign in again";
    AuthBrokerRateLimited = "rust.auth.brokerRateLimited" =>
        pt: "Muitas tentativas seguidas — espere um pouco e tente de novo",
        en: "Too many attempts in a row — wait a bit and try again";
    AuthBrokerUnavailable = "rust.auth.brokerUnavailable" =>
        pt: "O login está fora do ar agora — tente de novo daqui a pouco",
        en: "Sign-in is down right now — try again in a bit";
    AuthSetupApiMissing = "rust.auth.setupApiMissing" =>
        pt: "serviço de login não configurado (VITE_SETUP_API_URL vazio)",
        en: "login service isn't set up (VITE_SETUP_API_URL is empty)";
    AuthSetupApiNotHttps { base: &'a str } = "rust.auth.setupApiNotHttps" =>
        pt: "o serviço de login precisa ser HTTPS ({base})",
        en: "the login service has to be HTTPS ({base})";
    AuthSetupApiUnreachable { base: &'a str } = "rust.auth.setupApiUnreachable" =>
        pt: "não consegui falar com o serviço de login em {base}",
        en: "Couldn't reach the login service at {base}";
    AuthSetupApiStatus { base: &'a str, code: u16 } = "rust.auth.setupApiStatus" =>
        pt: "o serviço de login em {base} respondeu {code}",
        en: "the login service at {base} answered {code}";
    AuthSetupApiWrongService { base: &'a str } = "rust.auth.setupApiWrongService" =>
        pt: "{base} respondeu, mas não é a setup API da Corneta",
        en: "{base} answered, but that's not Corneta's setup API";
    AuthGoogleWrongClientType = "rust.auth.google.wrongClientType" =>
        pt: "credenciais recusadas — o cliente OAuth precisa ser do tipo \"TVs e dispositivos de entrada limitada\" e no mesmo projeto do Client Secret",
        en: "Google turned down those credentials — the OAuth client has to be the \"TVs and Limited Input devices\" type, in the same project as the Client Secret";
    AuthGoogleNoConnection = "rust.auth.google.noConnection" =>
        pt: "sem conexão com o Google (rede/proxy?)",
        en: "No connection to Google — network or proxy?";
    AuthGoogleStatus { code: u16 } = "rust.auth.google.status" =>
        pt: "Google respondeu {code}",
        en: "Google answered {code}";
    AuthByokFillClientIdAndSecret = "rust.auth.byok.fillClientIdAndSecret" =>
        pt: "preencha o Client ID e o Client Secret",
        en: "fill in the Client ID and the Client Secret";
    AuthYoutubeOfficialUnavailableReason { reason: &'a str } = "rust.auth.youtube.officialUnavailableReason" =>
        pt: "Login oficial do YouTube indisponível: {reason}. Suas credenciais continuam salvas",
        en: "The official YouTube login isn't available: {reason}. Your credentials are still saved";
    AuthYoutubeOfficialNotEnabled = "rust.auth.youtube.officialNotEnabled" =>
        pt: "O login oficial do YouTube ainda não está habilitado no servidor. Suas credenciais continuam salvas",
        en: "The server hasn't switched on the official YouTube login yet. Your credentials are still saved";
    AuthByokNoSavedCreds = "rust.auth.byok.noSavedCreds" =>
        pt: "não achei credenciais próprias salvas — cole o Client ID e o Secret",
        en: "Couldn't find any saved credentials of your own — paste the Client ID and the Secret";
    AuthKickFillValidCreds = "rust.auth.kick.fillValidCreds" =>
        pt: "preencha credenciais válidas da Kick",
        en: "fill in valid Kick credentials";
    AuthKickOfficialUnavailableReason { reason: &'a str } = "rust.auth.kick.officialUnavailableReason" =>
        pt: "Login oficial da Kick indisponível: {reason}. Suas credenciais continuam salvas",
        en: "The official Kick login isn't available: {reason}. Your credentials are still saved";
    AuthKickOfficialNotEnabled = "rust.auth.kick.officialNotEnabled" =>
        pt: "O login oficial da Kick ainda não está habilitado no servidor. Suas credenciais continuam salvas",
        en: "The server hasn't switched on the official Kick login yet. Your credentials are still saved";
    AuthTwitchMissingClientId = "rust.auth.twitch.missingClientId" =>
        pt: "Falta VITE_TWITCH_CLIENT_ID no .env",
        en: "VITE_TWITCH_CLIENT_ID is missing from .env";
    AuthStartFailed = "rust.auth.startFailed" =>
        pt: "Não consegui iniciar o login",
        en: "Couldn't start the login";
    AuthTwitchBadResponse = "rust.auth.twitch.badResponse" =>
        pt: "Resposta inválida da Twitch",
        en: "Twitch sent back something I couldn't read";
    AuthCodeExpired = "rust.auth.codeExpired" =>
        pt: "Código expirou — tente de novo",
        en: "That code expired — try again";
    AuthYoutubeServerNotEnabled = "rust.auth.youtube.serverNotEnabled" =>
        pt: "o servidor ainda não habilitou o YouTube oficial",
        en: "the server hasn't switched on the official YouTube login yet";
    AuthOfficialUnavailable { reason: &'a str } = "rust.auth.officialUnavailable" =>
        pt: "Login oficial indisponível ({reason}). Use credenciais próprias nas opções avançadas",
        en: "Official login isn't available ({reason}). Use your own credentials under advanced options";
    AuthGoogleBadResponse = "rust.auth.google.badResponse" =>
        pt: "Resposta inválida do Google",
        en: "Google sent back something I couldn't read";
    AuthYoutubeOfficialNotConfigured = "rust.auth.youtube.officialNotConfigured" =>
        pt: "Login oficial do YouTube não configurado",
        en: "The official YouTube login isn't set up";
    AuthYoutubeCallbackOpenFailed = "rust.auth.youtube.callbackOpenFailed" =>
        pt: "Não consegui abrir a porta local pro login do YouTube",
        en: "Couldn't open the local port for the YouTube login";
    AuthYoutubeCallbackPrepFailed = "rust.auth.youtube.callbackPrepFailed" =>
        pt: "Não consegui preparar a porta local pro login do YouTube",
        en: "Couldn't set up the local port for the YouTube login";
    AuthGoogleWrongDesktopClient = "rust.auth.google.wrongDesktopClient" =>
        pt: "O Client ID do Google precisa ser do tipo Aplicativo para computador",
        en: "That Google Client ID has to be the Desktop app type";
    AuthGoogleNoRefreshableSession = "rust.auth.google.noRefreshableSession" =>
        pt: "O Google não retornou uma sessão renovável",
        en: "Google didn't send back a session I can renew";
    AuthTwitchTokenInvalid = "rust.auth.twitch.tokenInvalid" =>
        pt: "token da Twitch inválido",
        en: "that Twitch token isn't valid";
    AuthTwitchApiError { c: u16, body: &'a str } = "rust.auth.twitch.apiError" =>
        pt: "Twitch {c}: {body}",
        en: "Twitch {c}: {body}";
    AuthTwitchTransportError { e: &'a str } = "rust.auth.twitch.transportError" =>
        pt: "Twitch: {e}",
        en: "Twitch: {e}";
    AuthKickServerNotEnabled = "rust.auth.kick.serverNotEnabled" =>
        pt: "o servidor ainda não habilitou a Kick oficial",
        en: "the server hasn't switched on the official Kick login yet";
    AuthPortBusy { port: u16 } = "rust.auth.portBusy" =>
        pt: "Porta {port} ocupada",
        en: "Port {port} is taken";
    AuthCallbackPageOk = "rust.auth.callbackPage.ok" =>
        pt: "Pronto! Pode fechar esta aba e voltar pra Corneta.",
        en: "Done! You can close this tab and head back to Corneta.";
    AuthCallbackPageError = "rust.auth.callbackPage.error" =>
        pt: "Não consegui concluir o login. Volte pra Corneta e tente de novo.",
        en: "Couldn't finish the login. Head back to Corneta and try again.";
    AuthCallbackPageWaiting = "rust.auth.callbackPage.waiting" =>
        pt: "Corneta — aguardando a conclusão do login…",
        en: "Corneta — waiting for the login to finish…";
    AuthLoginExpired { provider: &'a str } = "rust.auth.loginExpired" =>
        pt: "Login do {provider} expirou (5 min)",
        en: "The {provider} login expired (5 min)";
    AuthAuthorizationDenied { provider: &'a str, err: &'a str } = "rust.auth.authorizationDenied" =>
        pt: "{provider} não me deixou entrar ({err}) — tente de novo",
        en: "{provider} didn't let me in ({err}) — try again";
    AuthKickBrokerNotConfigured = "rust.auth.kick.brokerNotConfigured" =>
        pt: "Serviço de login da Kick não configurado",
        en: "Kick's login service isn't set up";
    AuthKickLoginFailed = "rust.auth.kick.loginFailed" =>
        pt: "Não consegui concluir o login da Kick",
        en: "Couldn't finish the Kick login";
    AuthKickLoginRefused { status: u16 } = "rust.auth.kick.loginRefused" =>
        pt: "Kick recusou o login ({status})",
        en: "Kick turned down the login ({status})";
    AuthKickEmptyToken = "rust.auth.kick.emptyToken" =>
        pt: "Kick: token vazio",
        en: "Kick: empty token";
    AuthKickNoRefreshableSession = "rust.auth.kick.noRefreshableSession" =>
        pt: "Kick não retornou uma sessão renovável",
        en: "Kick didn't send back a session I can renew";
    AuthKickSignInFirst = "rust.auth.kick.signInFirst" =>
        pt: "entre na Kick primeiro",
        en: "sign in to Kick first";
    AuthKickSessionExpired = "rust.auth.kick.sessionExpired" =>
        pt: "Kick: sessão expirou, entre de novo",
        en: "Kick: your session expired — sign in again";
    AuthKickApiError { c: u16, body: &'a str } = "rust.auth.kick.apiError" =>
        pt: "Kick {c}: {body}",
        en: "Kick {c}: {body}";
    AuthKickTransportError { e: &'a str } = "rust.auth.kick.transportError" =>
        pt: "Kick: {e}",
        en: "Kick: {e}";
    AuthKickStillFailingAfterRefresh = "rust.auth.kick.stillFailingAfterRefresh" =>
        pt: "Kick: falha após renovar a sessão",
        en: "Kick: still failing after renewing the session";
    AuthKickChannelHasNoName = "rust.auth.kick.channelHasNoName" =>
        pt: "Kick: canal sem nome",
        en: "Kick: the channel has no name";
    AuthKickBadResponse = "rust.auth.kick.badResponse" =>
        pt: "Kick: resposta inválida",
        en: "Kick: I couldn't read that answer";
    AuthKickChannelNotFound = "rust.auth.kick.channelNotFound" =>
        pt: "Kick: canal não encontrado",
        en: "Kick: channel not found";
    AuthYoutubeBadResponse = "rust.auth.youtube.badResponse" =>
        pt: "YouTube: resposta inválida",
        en: "YouTube: I couldn't read that answer";
    YoutubeRecoveryVaultFailed = "rust.youtubeRecovery.vaultFailed" =>
        pt: "Não consegui salvar ou consultar a recuperação da live no cofre. O YouTube automático não vai continuar; confira o YouTube Studio e tente novamente.",
        en: "I couldn't save or read stream recovery in the vault. YouTube autopilot will not continue; check YouTube Studio and try again.";
    YoutubeRecoveryPending = "rust.youtubeRecovery.pending" =>
        pt: "Ainda há uma transmissão do YouTube pendente. Se ela não começou, cancele o agendamento no YouTube Studio; depois use Recuperar YouTube em Chat > Contas.",
        en: "A YouTube broadcast is still pending. If it hasn't started, cancel it in YouTube Studio, then use Recover YouTube in Chat > Accounts.";
    YoutubeCreationUnknown = "rust.youtubeRecovery.creationUnknown" =>
        pt: "O YouTube não confirmou se criou a transmissão. Confira e encerre qualquer live pendente no YouTube Studio; depois use Recuperar YouTube em Chat > Contas.",
        en: "YouTube didn't confirm whether it created the broadcast. Check and end any pending stream in YouTube Studio, then use Recover YouTube in Chat > Accounts.";
    YoutubeCreationCancelled = "rust.youtubeRecovery.cancelled" =>
        pt: "A criação automática no YouTube foi cancelada.",
        en: "Automatic YouTube broadcast creation was cancelled.";

    InstagramLoginUnavailable = "rust.instagram.loginUnavailable" =>
        pt: "O login do Instagram ainda não está disponível. Por enquanto, use a chave.",
        en: "Instagram login isn't available yet. Use the stream key for now.";
    InstagramLoginFailed = "rust.instagram.loginFailed" =>
        pt: "Não consegui concluir o login do Instagram. Tente de novo.",
        en: "Couldn't finish the Instagram login. Try again.";
    InstagramNoAccount = "rust.instagram.noAccount" =>
        pt: "Não achei uma conta profissional do Instagram ligada a uma Página do Facebook. Ligue as duas e entre de novo.",
        en: "Couldn't find a professional Instagram account linked to a Facebook Page. Link them and sign in again.";
    InstagramManyAccounts { count: usize } = "rust.instagram.manyAccounts" =>
        pt: "Você marcou {count} contas. Entre de novo e marque só a da live.",
        en: "You picked {count} accounts. Sign in again and pick only the one that goes live.";
    InstagramUnreachable = "rust.instagram.unreachable" =>
        pt: "Não consegui falar com o Instagram. Confira a internet e tente de novo.",
        en: "Couldn't reach Instagram. Check your connection and try again.";
    InstagramSignInAgain = "rust.instagram.signInAgain" =>
        pt: "Entre no Instagram de novo.",
        en: "Sign in to Instagram again.";
    InstagramPermissionMissing = "rust.instagram.permissionMissing" =>
        pt: "Faltou permissão no Instagram. Desconecte a conta e conecte de novo.",
        en: "Instagram is missing a permission. Disconnect the account and connect it again.";
    InstagramNotEligible = "rust.instagram.notEligible" =>
        pt: "O Instagram não deixa essa conta abrir live. Confira em Status da conta, no app.",
        en: "Instagram won't let this account go live. Check Account Status in the app.";
    InstagramRateLimited = "rust.instagram.rateLimited" =>
        pt: "O Instagram pediu pra esperar. Tente de novo daqui a pouco.",
        en: "Instagram asked for a break. Try again in a moment.";
    InstagramRefused { status: u16 } = "rust.instagram.refused" =>
        pt: "O Instagram recusou a live ({status}).",
        en: "Instagram turned down the live ({status}).";
    InstagramEnded = "rust.instagram.ended" =>
        pt: "O Instagram encerrou a live. Lá, cada uma costuma durar até 1 hora.",
        en: "Instagram ended the live. Each one there usually lasts up to 1 hour.";
    NotifyInstagramOpenFailedTitle = "rust.notify.instagramOpenFailed.title" =>
        pt: "O Instagram ficou de fora",
        en: "Instagram was left out";
    NotifyInstagramCleanupFailedTitle = "rust.notify.instagramCleanupFailed.title" =>
        pt: "Confira sua live no Instagram",
        en: "Check your Instagram live";
    NotifyInstagramCleanupFailedBody = "rust.notify.instagramCleanupFailed.body" =>
        pt: "Não consegui encerrar a live. Encerre pelo app do Instagram.",
        en: "Couldn't end the live. End it in the Instagram app.";

    ModeratePlatformUnsupported = "rust.moderate.platformUnsupported" =>
        pt: "ainda não sei moderar nessa plataforma",
        en: "I can't moderate on that platform yet";
    ModerateTwitchSignInFirst = "rust.moderate.twitch.signInFirst" =>
        pt: "entre na Twitch pra moderar",
        en: "sign in to Twitch to moderate";
    ModerateTwitchChannelNotFound = "rust.moderate.twitch.channelNotFound" =>
        pt: "canal não encontrado",
        en: "channel not found";
    ModerateNoMessageId = "rust.moderate.noMessageId" =>
        pt: "sem id da mensagem",
        en: "no message id";
    ModerateNoUser = "rust.moderate.noUser" =>
        pt: "sem o nome de quem mandou",
        en: "no username";
    ModerateUserNotFound = "rust.moderate.userNotFound" =>
        pt: "não achei essa pessoa na Twitch",
        en: "couldn't find that person on Twitch";
    ModerateInvalidAction = "rust.moderate.invalidAction" =>
        pt: "ação inválida",
        en: "I don't know that action";
    ModerateYoutubeSignInFirst = "rust.moderate.youtube.signInFirst" =>
        pt: "entre no YouTube pra moderar",
        en: "sign in to YouTube to moderate";
    ModerateNoAuthorId = "rust.moderate.noAuthorId" =>
        pt: "essa mensagem chegou sem o ID de quem mandou; dá pra apagar, mas timeout e ban só pelo site",
        en: "this message arrived without the sender's ID; you can delete it, but timeouts and bans need the website";
    ModerateKickReconnect = "rust.moderate.kick.reconnect" =>
        pt: "reconecte a Kick pra liberar timeout e ban",
        en: "reconnect Kick to allow timeouts and bans";

    StreamInfoEmptyTitle = "rust.streamInfo.emptyTitle" =>
        pt: "digite um título",
        en: "type a title";
    StreamInfoNoPlatformSignedIn = "rust.streamInfo.noPlatformSignedIn" =>
        pt: "entre em alguma plataforma primeiro (aba Conta)",
        en: "sign in to a platform first (Account tab)";
    StreamInfoTwitchSignIn = "rust.streamInfo.twitch.signIn" =>
        pt: "entre na Twitch",
        en: "sign in to Twitch";
    StreamInfoCategoryNotFound { category: &'a str } = "rust.streamInfo.categoryNotFound" =>
        pt: "categoria \"{category}\" não encontrada",
        en: "couldn't find the category \"{category}\"";
    StreamInfoTwitchMissingScope = "rust.streamInfo.twitch.missingScope" =>
        pt: "entre de novo na Twitch (faltou a permissão de editar a live)",
        en: "sign in to Twitch again (the permission to edit the stream is missing)";
    StreamInfoYoutubeSignIn = "rust.streamInfo.youtube.signIn" =>
        pt: "entre no YouTube",
        en: "sign in to YouTube";
    StreamInfoYoutubeNoActiveBroadcast = "rust.streamInfo.youtube.noActiveBroadcast" =>
        pt: "nenhuma transmissão ativa no YouTube agora",
        en: "no stream running on YouTube right now";
    StreamInfoYoutubeVideoNotFound = "rust.streamInfo.youtube.videoNotFound" =>
        pt: "YouTube: vídeo da live não encontrado",
        en: "YouTube: couldn't find the stream's video";
    StreamInfoYoutubeTitleTruncated = "rust.streamInfo.youtube.titleTruncated" =>
        pt: "título cortado em 100 (limite do YouTube)",
        en: "title cut at 100 characters (YouTube's limit)";
    StreamInfoKickMissingScope = "rust.streamInfo.kick.missingScope" =>
        pt: "entre de novo na Kick (faltou a permissão channel:write)",
        en: "sign in to Kick again (the channel:write permission is missing)";
    StreamInfoInstagramMidLive = "rust.streamInfo.instagram.midLive" =>
        pt: "o Instagram não troca o título no meio da live",
        en: "Instagram doesn't change the title mid-stream";
    StreamInfoTagsRefused = "rust.streamInfo.tagsRefused" =>
        pt: "uma das tags não foi aceita",
        en: "one of the tags was refused";
    StreamInfoCoverFailed { reason: &'a str } = "rust.streamInfo.coverFailed" =>
        pt: "a capa não foi ({reason})",
        en: "the cover didn't go through ({reason})";
    StreamInfoYoutubeCoverRefused = "rust.streamInfo.youtube.coverRefused" =>
        pt: "o YouTube só aceita capa de canal com telefone verificado",
        en: "YouTube only takes covers from channels with a verified phone number";
    StreamCoverFilter = "rust.streamCover.filter" =>
        pt: "Imagem",
        en: "Image";
    StreamCoverUnreadable = "rust.streamCover.unreadable" =>
        pt: "Não consegui abrir essa imagem. Tente um JPG ou PNG.",
        en: "I couldn't open that picture. Try a JPG or PNG.";
    NotifyYoutubeCoverFailedTitle = "rust.notify.youtubeCoverFailed.title" =>
        pt: "A capa não foi pro YouTube",
        en: "The cover didn't reach YouTube";
}

#[cfg(test)]
trait Sample {
    fn sample() -> Self;
}

#[cfg(test)]
impl Sample for &'static str {
    fn sample() -> Self {
        "x"
    }
}

#[cfg(test)]
impl Sample for u16 {
    fn sample() -> Self {
        7
    }
}

#[cfg(test)]
impl Sample for u32 {
    fn sample() -> Self {
        7
    }
}

#[cfg(test)]
impl Sample for usize {
    fn sample() -> Self {
        7
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn english_messages_do_not_contain_portuguese_diacritics() {
        const DIACRITICS: &str = "áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ";
        for m in all_samples() {
            let pt = m.text(Locale::PtBr);
            let en = m.text(Locale::En);
            assert!(!pt.trim().is_empty(), "{} has no Portuguese text", m.key());
            assert!(!en.trim().is_empty(), "{} has no English text", m.key());
            if pt == en {
                continue;
            }
            assert!(
                !en.chars().any(|c| DIACRITICS.contains(c)),
                "{}: English text contains Portuguese diacritics: {en}",
                m.key()
            );
        }
    }

    #[test]
    fn dictionary_keys_are_unique() {
        let mut keys: Vec<&str> = all_samples().iter().map(|m| m.key()).collect();
        keys.sort_unstable();
        let total = keys.len();
        keys.dedup();
        assert_eq!(total, keys.len(), "duplicate catalog key");
        assert!(
            all_samples().iter().all(|m| m.key().starts_with("rust.")),
            "catalog key outside the rust.* namespace"
        );
    }

    #[test]
    fn interpolation_preserves_values_in_both_locales() {
        let m = Msg::NotifyTargetErrorBody {
            name: "Twitch",
            msg: "sem conexão",
        };
        assert_eq!(m.text(Locale::PtBr), "Twitch: sem conexão");
        assert_eq!(m.text(Locale::En), "Twitch: sem conexão");

        let m = Msg::TrayTooltipLive { n: 3 };
        assert_eq!(m.text(Locale::PtBr), "Corneta · no ar (3)");
        assert_eq!(m.text(Locale::En), "Corneta · live (3)");
    }

    #[test]
    fn locale_resolution_matches_the_frontend() {
        assert_eq!(resolve("en"), Locale::En);
        assert_eq!(resolve("pt-BR"), Locale::PtBr);
        assert_eq!(resolve("auto"), system_locale());
        assert_eq!(resolve(""), system_locale());
        assert_eq!(resolve("klingon"), system_locale());
        assert_eq!(resolve("pt-PT"), system_locale());
    }

    #[test]
    fn system_tags_match_by_base_language() {
        assert_eq!(match_tag("pt-BR"), Some(Locale::PtBr));
        assert_eq!(match_tag("pt-PT"), Some(Locale::PtBr));
        assert_eq!(match_tag("en-GB"), Some(Locale::En));
        assert_eq!(match_tag("EN"), Some(Locale::En));
        assert_eq!(match_tag("es-ES"), None);
        assert_eq!(match_tag("pt_BR.UTF-8"), Some(Locale::PtBr));
        assert_eq!(match_tag("C.UTF-8"), None);
        assert_eq!(match_tag(""), None);
        assert_eq!(system_locale(), match_tag(system_locale().tag()).unwrap());
    }

    #[test]
    fn locale_tags_round_trip() {
        for l in Locale::ALL {
            assert_eq!(Locale::from_tag(l.tag()), Some(l));
        }
        assert_eq!(Locale::from_tag("auto"), None);
    }

    #[test]
    fn active_locale_changes_increment_the_generation() {
        // Use an isolated locale so parallel tests cannot observe a global language change.
        let active = ActiveLocale::new();
        active.set(Locale::En);
        assert_eq!(active.get(), Locale::En);
        assert_eq!(active.generation.load(Ordering::Relaxed), 1);
        active.set(Locale::En);
        assert_eq!(active.generation.load(Ordering::Relaxed), 1);
        active.set(Locale::PtBr);
        assert_eq!(active.get(), Locale::PtBr);
        assert_eq!(active.generation.load(Ordering::Relaxed), 2);
    }
}
