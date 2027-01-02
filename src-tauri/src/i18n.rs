// Localize user-facing messages only; persisted identifiers and IPC values remain stable.
// Keep Msg exhaustive: no wildcard match arms or non_exhaustive attribute.

use std::sync::atomic::{AtomicU32, AtomicU8, Ordering};

#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub enum Locale {
    PtBr,
    En,
    Es,
}

/// Match the frontend DEFAULT_LOCALE: English unless the system prefers Portuguese or Spanish.
pub const DEFAULT_LOCALE: Locale = Locale::En;

impl Locale {
    #[cfg(test)]
    pub const ALL: [Locale; 3] = [Locale::PtBr, Locale::En, Locale::Es];

    pub fn tag(self) -> &'static str {
        match self {
            Locale::PtBr => "pt-BR",
            Locale::En => "en",
            Locale::Es => "es",
        }
    }

    /// Accept only exact catalog tags, matching the frontend's isLocale contract.
    pub fn from_tag(tag: &str) -> Option<Locale> {
        match tag {
            "pt-BR" => Some(Locale::PtBr),
            "en" => Some(Locale::En),
            "es" => Some(Locale::Es),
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
        match self.value.load(Ordering::Relaxed) {
            1 => Locale::En,
            2 => Locale::Es,
            _ => Locale::PtBr,
        }
    }

    fn set(&self, locale: Locale) {
        let value = locale as u8;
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
        "es" => Some(Locale::Es),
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
    match unsafe { corneta_preferred_language() } {
        1 => Locale::PtBr,
        2 => Locale::Es,
        _ => DEFAULT_LOCALE,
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

/// Exhaustive variants and format arguments validate every locale at compile time.
macro_rules! messages {
    ($(
        $(#[cfg($platform:meta)])?
        $variant:ident $({ $($field:ident : $ty:ty),* $(,)? })? = $key:literal =>
            pt: $pt:literal,
            en: $en:literal,
            es: $es:literal;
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
                            Locale::Es => format!($es $($(, $field = $field)*)?),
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
        en: "your settings changed in another window — try again",
        es: "tus ajustes cambiaron en otra ventana; inténtalo de nuevo";
    ConfigFilePickerFilter = "rust.config.filePicker.filter" =>
        pt: "Config da Corneta",
        en: "Corneta settings",
        es: "Ajustes de Corneta";
    ConfigImportTooBig = "rust.config.import.tooBig" =>
        pt: "config excede o limite de 2 MiB",
        en: "that settings file is over the 2 MiB limit",
        es: "ese archivo de ajustes supera el límite de 2 MiB";
    ConfigImportInvalidJson { e: &'a str } = "rust.config.import.invalidJson" =>
        pt: "config inválida: {e}",
        en: "Couldn't read that settings file: {e}",
        es: "No pude leer ese archivo de ajustes: {e}";
    ConfigImportBackupFailed = "rust.config.import.backupFailed" =>
        pt: "Não foi possível salvar uma cópia dos ajustes atuais. Verifique o espaço livre e as permissões da pasta de configuração.",
        en: "Couldn't back up your current settings. Check the available disk space and permissions for the settings folder.",
        es: "No pude guardar una copia de los ajustes actuales. Revisa el espacio libre y los permisos de la carpeta de configuración.";
    ConfigLimitExceeded { label: &'a str, max: usize } = "rust.config.limitExceeded" =>
        pt: "{label} excede o limite de {max} bytes",
        en: "{label} is over the {max}-byte limit",
        es: "{label} supera el límite de {max} bytes";
    ConfigInvalidValue { label: &'a str } = "rust.config.invalidValue" =>
        pt: "não consegui usar {label} — vale de 1 a 80 caracteres, só letra, número, traço (-) e sublinhado (_)",
        en: "Couldn't use {label} — 1 to 80 characters, letters, numbers, hyphen (-) and underscore (_) only",
        es: "no pude usar {label}: de 1 a 80 caracteres, solo letras, números, guion (-) y guion bajo (_)";
    ConfigLabelIngestApp = "rust.config.label.ingestApp" =>
        pt: "a aplicação (app)",
        en: "the application (app)",
        es: "la aplicación (app)";
    ConfigLabelIngestKey = "rust.config.label.ingestKey" =>
        pt: "a chave local",
        en: "the local key",
        es: "la clave local";
    ConfigLabelTargetName = "rust.config.label.targetName" =>
        pt: "o nome da plataforma",
        en: "the platform name",
        es: "el nombre de la plataforma";
    ConfigLabelProfileName = "rust.config.label.profileName" =>
        pt: "o nome do perfil",
        en: "the profile name",
        es: "el nombre del perfil";
    ConfigInvalidSecretNamespace = "rust.config.invalidSecretNamespace" =>
        pt: "esse lugar do cofre não é válido",
        en: "that secret slot isn't valid",
        es: "ese lugar de la bóveda no es válido";
    ConfigSchemaTooNew { n: u32 } = "rust.config.schemaTooNew" =>
        pt: "config criada por uma versão mais nova (schema {n})",
        en: "these settings came from a newer version of Corneta (schema {n})",
        es: "estos ajustes vienen de una versión más nueva de Corneta (schema {n})";
    ConfigTooManyTargetsOrProfiles = "rust.config.tooManyTargetsOrProfiles" =>
        pt: "são plataformas ou perfis demais",
        en: "that's too many platforms or profiles",
        es: "son demasiadas plataformas o perfiles";
    ConfigIngestMustBeRtmp = "rust.config.ingestMustBeRtmp" =>
        pt: "o endereço local tem que usar RTMP",
        en: "the local address has to use RTMP",
        es: "la dirección local tiene que usar RTMP";
    ConfigIngestMustBeLoopback = "rust.config.ingestMustBeLoopback" =>
        pt: "o endereço local só pode ser 127.0.0.1",
        en: "the local address can only be 127.0.0.1",
        es: "la dirección local solo puede ser 127.0.0.1";
    ConfigInvalidIngestPort = "rust.config.invalidIngestPort" =>
        pt: "a porta vai de 1 a 65535",
        en: "the port goes from 1 to 65535",
        es: "el puerto va de 1 a 65535";
    ConfigInvalidEncodingMode = "rust.config.invalidEncodingMode" =>
        pt: "modo de encoding inválido",
        en: "that encoding mode isn't valid",
        es: "ese modo de codificación no es válido";
    ConfigInvalidTarget = "rust.config.invalidTarget" =>
        pt: "uma das plataformas não é válida",
        en: "one of the platforms isn't valid",
        es: "una de las plataformas no es válida";
    ConfigUnsupportedProtocol = "rust.config.unsupportedProtocol" =>
        pt: "protocolo de saída não suportado; use RTMP ou RTMPS",
        en: "that output protocol isn't supported — use RTMP or RTMPS",
        es: "ese protocolo de salida no es compatible; usa RTMP o RTMPS";
    ConfigInvalidIngestUrl { name: &'a str } = "rust.config.invalidIngestUrl" =>
        pt: "o endereço do servidor de {name} não vale",
        en: "the server address of {name} won't work",
        es: "la dirección del servidor de {name} no sirve";
    ConfigInvalidEncodingIn { name: &'a str } = "rust.config.invalidEncodingIn" =>
        pt: "encoding inválido em {name}",
        en: "the encoding in {name} isn't valid",
        es: "la codificación de {name} no es válida";
    ConfigPresetOutOfRange { name: &'a str } = "rust.config.presetOutOfRange" =>
        pt: "preset fora dos limites em {name}",
        en: "the preset in {name} is out of range",
        es: "el preset de {name} está fuera de los límites";
    ConfigInvalidProfile = "rust.config.invalidProfile" =>
        pt: "um dos perfis não é válido ou tem plataformas demais",
        en: "one of the profiles isn't valid or has too many platforms",
        es: "uno de los perfiles no es válido o tiene demasiadas plataformas";
    ConfigInvalidProfileMode = "rust.config.invalidProfileMode" =>
        pt: "perfil possui modo inválido",
        en: "a profile has an invalid mode",
        es: "un perfil tiene un modo no válido";
    ConfigInvalidActiveProfile = "rust.config.invalidActiveProfile" =>
        pt: "perfil ativo inválido",
        en: "the active profile isn't valid",
        es: "el perfil activo no es válido";
    ConfigInvalidOverlayPort = "rust.config.invalidOverlayPort" =>
        pt: "porta do overlay inválida",
        en: "that overlay port isn't valid",
        es: "ese puerto del overlay no es válido";

    VaultNamespaceNotInConfig = "rust.vault.namespaceNotInConfig" =>
        pt: "esse lugar do cofre não está na sua configuração atual",
        en: "that secret slot isn't in your current setup",
        es: "ese lugar de la bóveda no está en tu configuración actual";
    VaultSecretTooBig = "rust.vault.secretTooBig" =>
        pt: "segredo excede o limite de 8 KiB",
        en: "that secret is over the 8 KiB limit",
        es: "ese secreto supera el límite de 8 KiB";
    VaultUnavailable = "rust.vault.unavailable" =>
        pt: "este computador não tem um cofre de senhas ativo, e é nele que a Corneta guarda as suas chaves. Instale e ative o GNOME Keyring ou o KWallet e tente de novo.",
        en: "this computer has no password vault running, and that's where Corneta keeps your keys. Install and turn on GNOME Keyring or KWallet, then try again.",
        es: "este equipo no tiene una bóveda de contraseñas activa, y ahí es donde Corneta guarda tus claves. Instala y activa GNOME Keyring o KWallet e inténtalo de nuevo.";
    VaultSaveFailed = "rust.vault.saveFailed" =>
        pt: "não consegui gravar no cofre do sistema; desbloqueie-o e tente novamente",
        en: "I couldn't write to the system vault; unlock it and try again",
        es: "no pude guardar en la bóveda del sistema; desbloquéala e inténtalo de nuevo";
    VaultDeleteAccessDenied = "rust.vault.deleteAccessDenied" =>
        pt: "o sistema não permitiu apagar a credencial; desbloqueie o cofre e tente novamente",
        en: "The system did not allow deleting the credential; unlock the vault and try again",
        es: "el sistema no permitió borrar la credencial; desbloquea la bóveda e inténtalo de nuevo";
    VaultDeleteFailed = "rust.vault.deleteFailed" =>
        pt: "não consegui confirmar a exclusão da credencial; tente novamente",
        en: "I couldn't confirm that the credential was deleted; try again",
        es: "no pude confirmar que la credencial se borró; inténtalo de nuevo";
    VaultReadFailed = "rust.vault.readFailed" =>
        pt: "não consegui consultar o cofre; desbloqueie-o e tente novamente",
        en: "I couldn't read the vault; unlock it and try again",
        es: "no pude consultar la bóveda; desbloquéala e inténtalo de nuevo";
    VaultDeleteIncomplete { failed: usize, total: usize } = "rust.vault.deleteIncomplete" =>
        pt: "não consegui apagar {failed} de {total} credenciais. A exclusão pode estar incompleta; tente desconectar novamente.",
        en: "I couldn't delete {failed} of {total} credentials. Deletion may be incomplete; try disconnecting again.",
        es: "no pude borrar {failed} de {total} credenciales. Puede que el borrado esté incompleto; intenta desconectar de nuevo.";

    UploadMeasureFailed = "rust.upload.measureFailed" =>
        pt: "Não consegui medir o upload — sem internet?",
        en: "Couldn't measure your upload — no internet?",
        es: "No pude medir la subida. ¿Sin internet?";

    WindowTitleLive = "rust.window.title.live" =>
        pt: "Corneta — NO AR",
        en: "Corneta — LIVE",
        es: "Corneta — AL AIRE";
    WindowTitleStarting = "rust.window.title.starting" =>
        pt: "Corneta — aguardando o OBS",
        en: "Corneta — waiting on OBS",
        es: "Corneta — esperando a OBS";
    WindowTitleError = "rust.window.title.error" =>
        pt: "Corneta — erro na transmissão",
        en: "Corneta — stream error",
        es: "Corneta — error en la transmisión";
    WindowTitleIdle = "rust.window.title.idle" =>
        pt: "Corneta",
        en: "Corneta",
        es: "Corneta";
    WindowChatPopoutTitle = "rust.window.chatPopout.title" =>
        pt: "Corneta — Chat",
        en: "Corneta — Chat",
        es: "Corneta — Chat";

    BrbFilePickerFilter = "rust.brb.filePicker.filter" =>
        pt: "Imagem ou vídeo",
        en: "Image or video",
        es: "Imagen o video";
    BrbFileNoExtension = "rust.brb.fileNoExtension" =>
        pt: "arquivo sem extensão — escolha uma imagem ou vídeo",
        en: "that file has no extension — pick an image or a video",
        es: "ese archivo no tiene extensión; elige una imagen o un video";
    BrbPictureUnreadable = "rust.brb.pictureUnreadable" =>
        pt: "essa imagem não abre — tenta um PNG ou um JPG",
        en: "that picture won't open — try a PNG or a JPG",
        es: "esa imagen no abre; prueba con un PNG o un JPG";
    BrbCopyFailed { e: &'a str } = "rust.brb.copyFailed" =>
        pt: "não consegui copiar o arquivo: {e}",
        en: "Couldn't copy the file: {e}",
        es: "no pude copiar el archivo: {e}";
    BrbStreamNotLive = "rust.brb.streamNotLive" =>
        pt: "a transmissão não está no ar.",
        en: "you're not live.",
        es: "la transmisión no está al aire.";
    BrbNotArmed = "rust.brb.notArmed" =>
        pt: "o JÁ VOLTO não está armado nesta live — arme nas Configurações e recomece.",
        en: "BE RIGHT BACK isn't armed on this stream — turn it on in Settings and start over.",
        es: "YA VUELVO no está activado en este stream; actívalo en Ajustes y empieza de nuevo.";

    FrameNoSignal = "rust.frame.noSignal" =>
        pt: "Sem imagem do OBS. Comece a transmitir nele e tente de novo.",
        en: "No picture from OBS. Start streaming there and try again.",
        es: "Sin imagen de OBS. Empieza a transmitir allí e inténtalo de nuevo.";
    FrameGrabFailed = "rust.frame.grabFailed" =>
        pt: "Não consegui pegar a imagem do OBS. Tente de novo.",
        en: "Couldn't get the picture from OBS. Try again.",
        es: "No pude obtener la imagen de OBS. Inténtalo de nuevo.";

    NotifyIngestRestartedTitle = "rust.notify.ingestRestarted.title" =>
        pt: "O OBS já pode voltar",
        en: "OBS can connect again",
        es: "OBS ya puede volver";
    NotifyIngestRestartedBody = "rust.notify.ingestRestarted.body" =>
        pt: "A conexão dele com a Corneta caiu no meio da live, e ela abriu de novo sozinha. O OBS e as plataformas voltam em alguns segundos.",
        en: "Its connection to Corneta went down mid-stream, and Corneta opened it again on its own. OBS and the platforms are back in a few seconds.",
        es: "Su conexión con Corneta se cayó en pleno stream, y Corneta la abrió de nuevo sola. OBS y las plataformas vuelven en unos segundos.";
    NotifyTargetDownTitle = "rust.notify.targetDown.title" =>
        pt: "Plataforma caiu",
        en: "A platform went down",
        es: "Se cayó una plataforma";
    NotifyTargetDownBody { name: &'a str } = "rust.notify.targetDown.body" =>
        pt: "{name} — reconectando…",
        en: "{name} — reconnecting…",
        es: "{name}: reconectando…";
    NotifyBroadcastEndedTitle { name: &'a str } = "rust.notify.broadcastEnded.title" =>
        pt: "{name} saiu do ar",
        en: "{name} is off the air",
        es: "{name} salió del aire";
    NotifySignalLostTitle = "rust.notify.signalLost.title" =>
        pt: "O sinal do OBS caiu",
        en: "OBS dropped the signal",
        es: "La señal de OBS se cayó";
    NotifySignalLostBody = "rust.notify.signalLost.body" =>
        pt: "Sua live está sem imagem — confira o OBS.",
        en: "Your stream has no picture — check OBS.",
        es: "Tu stream está sin imagen: revisa OBS.";
    NotifyDeckPairTitle = "rust.notify.deckPair.title" =>
        pt: "Um celular quer controlar a live",
        en: "A phone wants to control your stream",
        es: "Un teléfono quiere controlar el stream";
    NotifyDeckPairBody { name: &'a str } = "rust.notify.deckPair.body" =>
        pt: "“{name}” pediu pra parear. Abra a Corneta pra permitir ou recusar.",
        en: "“{name}” asked to pair. Open Corneta to allow or decline.",
        es: "“{name}” pidió emparejarse. Abre Corneta para permitirlo o rechazarlo.";
    DeckServerOpenFailed { port: u16, e: &'a str } = "rust.deck.serverOpenFailed" =>
        pt: "não consegui abrir o modo deck na porta {port}: {e}",
        en: "couldn't open the deck on port {port}: {e}",
        es: "no pude abrir el modo deck en el puerto {port}: {e}";
    DeckOff = "rust.deck.off" =>
        pt: "O modo deck tá desligado. Ligue em Configurações → Celular.",
        en: "The deck is off. Turn it on in Settings → Phone.",
        es: "El modo deck está desactivado. Actívalo en Ajustes → Teléfono.";
    DeckNoNetwork = "rust.deck.noNetwork" =>
        pt: "Não achei uma rede local neste PC. Conecte o PC ao Wi-Fi ou ao cabo de rede.",
        en: "I couldn't find a local network on this PC. Connect it to Wi-Fi or a network cable.",
        es: "No encontré una red local en este equipo. Conéctalo al Wi-Fi o al cable de red.";
    DeckPairGone = "rust.deck.pairGone" =>
        pt: "Esse pedido de pareamento não vale mais.",
        en: "That pairing request is no longer valid.",
        es: "Esa solicitud de emparejamiento ya no vale.";
    DeckDeviceUnknown = "rust.deck.deviceUnknown" =>
        pt: "Esse celular não tá pareado.",
        en: "That phone isn't paired.",
        es: "Ese teléfono no está emparejado.";
    DeckDefaultDeviceName = "rust.deck.defaultDeviceName" =>
        pt: "Celular",
        en: "Phone",
        es: "Teléfono";
    DeckObsUnavailable = "rust.deck.obsUnavailable" =>
        pt: "Não consegui falar com o OBS — vê se ele tá aberto.",
        en: "I couldn't reach OBS — check that it's open.",
        es: "No pude hablar con OBS: revisa que esté abierto.";
    DeckObsNoMic = "rust.deck.obsNoMic" =>
        pt: "Não achei um microfone configurado no áudio do OBS.",
        en: "I couldn't find a microphone in OBS's audio settings.",
        es: "No encontré un micrófono configurado en el audio de OBS.";
    DeckObsRefused { e: &'a str } = "rust.deck.obsRefused" =>
        pt: "O OBS recusou: {e}",
        en: "OBS refused: {e}",
        es: "OBS lo rechazó: {e}";
    DeckRequestTimeout = "rust.deck.requestTimeout" =>
        pt: "A Corneta do PC não respondeu a tempo. Confere a tela do PC.",
        en: "Corneta on the PC didn't answer in time. Check the PC screen.",
        es: "La Corneta de tu PC no respondió a tiempo. Revisa la pantalla de tu PC.";
    DeckUnknownAction = "rust.deck.unknownAction" =>
        pt: "Esse botão não existe nesta versão da Corneta.",
        en: "That button doesn't exist in this version of Corneta.",
        es: "Ese botón no existe en esta versión de Corneta.";
    DeckNoPlatformTarget = "rust.deck.noPlatformTarget" =>
        pt: "Essa plataforma não tá na live.",
        en: "That platform isn't part of the stream.",
        es: "Esa plataforma no está en el stream.";
    DeckTooManyDevices { max: u16 } = "rust.deck.tooManyDevices" =>
        pt: "Já tem {max} celulares pareados. Remova um em Configurações → Celular.",
        en: "{max} phones are already paired. Remove one in Settings → Phone.",
        es: "Ya hay {max} teléfonos emparejados. Quita uno en Ajustes → Teléfono.";
    DeckTooFast = "rust.deck.tooFast" =>
        pt: "Calma, muitos toques seguidos. Tenta de novo em um instante.",
        en: "Too many taps in a row. Try again in a moment.",
        es: "Calma, muchos toques seguidos. Inténtalo de nuevo en un instante.";
    PhoneCameraOff = "rust.phoneCamera.off" =>
        pt: "A câmera do celular tá desligada. Ligue em Configurações → Celular.",
        en: "The phone camera is off. Turn it on in Settings → Phone.",
        es: "La cámara del teléfono está desactivada. Actívala en Ajustes → Teléfono.";
    PhoneCameraPortBusy { port: u16, e: &'a str } = "rust.phoneCamera.portBusy" =>
        pt: "não consegui ligar a câmera do celular: a porta {port} deste PC está ocupada por outro programa ({e})",
        en: "couldn't turn on the phone camera: another program is using port {port} on this PC ({e})",
        es: "no pude activar la cámara del teléfono: otro programa usa el puerto {port} de este equipo ({e})";
    PhoneCameraSourceName = "rust.phoneCamera.sourceName" =>
        pt: "Corneta · Câmera do celular",
        en: "Corneta · Phone camera",
        es: "Corneta · Cámara del teléfono";
    NotifyUpdateTitle { version: &'a str } = "rust.notify.update.title" =>
        pt: "Saiu a Corneta {version}",
        en: "Corneta {version} is out",
        es: "Salió Corneta {version}";
    NotifyUpdateBody = "rust.notify.update.body" =>
        pt: "Abra a Corneta e clique em “Atualizar agora”.",
        en: "Open Corneta and click “Update now”.",
        es: "Abre Corneta y haz clic en “Actualizar ahora”.";
    NotifyBlackScreenTitle = "rust.notify.blackScreen.title" =>
        pt: "Sua live tá com a tela preta",
        en: "Your stream is showing a black screen",
        es: "Tu stream está con la pantalla negra";
    NotifyBlackScreenBody = "rust.notify.blackScreen.body" =>
        pt: "A imagem do OBS tá toda preta há mais de 10 s — confira a cena e a captura.",
        en: "The OBS picture has been fully black for over 10 s — check your scene and capture.",
        es: "Hace más de 10 s que la imagen de OBS está toda negra: revisa la escena y la captura.";
    NotifyFrozenScreenTitle = "rust.notify.frozenScreen.title" =>
        pt: "A imagem da sua live congelou",
        en: "Your stream picture is frozen",
        es: "La imagen de tu stream se congeló";
    NotifyFrozenScreenBody = "rust.notify.frozenScreen.body" =>
        pt: "A imagem do OBS não mexe há mais de 20 s — confira a captura do jogo ou da câmera.",
        en: "The OBS picture hasn't moved for over 20 s — check your game or camera capture.",
        es: "Hace más de 20 s que la imagen de OBS no se mueve: revisa la captura del juego o de la cámara.";
    NotifySilentAudioTitle = "rust.notify.silentAudio.title" =>
        pt: "Sua live tá sem som",
        en: "Your stream has no sound",
        es: "Tu stream está sin sonido";
    NotifySilentAudioBody = "rust.notify.silentAudio.body" =>
        pt: "Não sai som nenhum do OBS há mais de 30 s — confira o microfone e o áudio do jogo.",
        en: "No sound has come out of OBS for over 30 s — check your mic and game audio.",
        es: "Hace más de 30 s que no sale ningún sonido de OBS: revisa el micrófono y el audio del juego.";
    NotifyYoutubeAutoFailedTitle = "rust.notify.youtubeAutoFailed.title" =>
        pt: "YouTube automático falhou",
        en: "YouTube autopilot failed",
        es: "YouTube automático falló";
    NotifyYoutubeAutoFailedBody = "rust.notify.youtubeAutoFailed.body" =>
        pt: "Vou usar sua configuração manual — confira se a live apareceu no seu canal.",
        en: "I'll use your manual setup — check that the stream showed up on your channel.",
        es: "Voy a usar tu configuración manual: revisa que el stream haya aparecido en tu canal.";
    NotifyYoutubeCleanupFailedTitle = "rust.notify.youtubeCleanupFailed.title" =>
        pt: "Confira sua live no YouTube",
        en: "Check your YouTube stream",
        es: "Revisa tu stream en YouTube";
    NotifyYoutubeCleanupFailedBody = "rust.notify.youtubeCleanupFailed.body" =>
        pt: "Não consegui confirmar o encerramento. Confira o YouTube Studio; mantive a pendência para tentar novamente.",
        en: "I couldn't confirm that it ended. Check YouTube Studio; the pending broadcast was kept for another attempt.",
        es: "No pude confirmar que terminó. Revisa YouTube Studio; lo dejé pendiente para intentarlo de nuevo.";
    NotifyBitrateDownTitle = "rust.notify.bitrateDown.title" =>
        pt: "Internet apertou",
        en: "Your internet choked",
        es: "Tu internet se puso lenta";
    NotifyBitrateDownBody { target_name: &'a str } = "rust.notify.bitrateDown.body" =>
        pt: "{target_name}: baixei a qualidade por um tempo pra live não travar.",
        en: "{target_name}: I dropped the quality for a bit so the stream wouldn't stutter.",
        es: "{target_name}: bajé la calidad por un rato para que el stream no se trabe.";
    NotifyBitrateUpTitle = "rust.notify.bitrateUp.title" =>
        pt: "Internet estabilizou",
        en: "Your internet settled down",
        es: "Tu internet se estabilizó";
    NotifyBitrateUpBody { target_name: &'a str } = "rust.notify.bitrateUp.body" =>
        pt: "{target_name}: qualidade de volta ao normal.",
        en: "{target_name}: quality's back to normal.",
        es: "{target_name}: la calidad volvió a la normalidad.";
    NotifyEncoderFallbackTitle = "rust.notify.encoderFallback.title" =>
        pt: "A placa de vídeo não deu conta",
        en: "Your graphics card couldn't handle it",
        es: "La tarjeta gráfica no dio abasto";
    NotifyEncoderFallbackBody { target_name: &'a str } = "rust.notify.encoderFallback.body" =>
        pt: "{target_name}: passei a imagem pro processador até o fim da live.",
        en: "{target_name}: I moved the picture to the processor until the stream ends.",
        es: "{target_name}: pasé la imagen al procesador hasta el final del stream.";
    NotifyLiveTitle = "rust.notify.live.title" =>
        pt: "Corneta no ar 📣",
        en: "Corneta's on air 📣",
        es: "Corneta al aire 📣";
    NotifyLiveBody = "rust.notify.live.body" =>
        pt: "Sua transmissão começou.",
        en: "Your stream started.",
        es: "Tu transmisión empezó.";
    NotifyTargetErrorTitle = "rust.notify.targetError.title" =>
        pt: "Plataforma com erro",
        en: "Platform error",
        es: "Plataforma con error";
    NotifyTargetErrorBody { name: &'a str, msg: &'a str } = "rust.notify.targetError.body" =>
        pt: "{name}: {msg}",
        en: "{name}: {msg}",
        es: "{name}: {msg}";

    TargetErrorKeyRejected = "rust.target.error.keyRejected" =>
        pt: "Chave recusada — cole a chave nova em Plataformas e clique em Tentar de novo.",
        en: "The platform turned down your stream key — paste the new one in Platforms and hit Try again.",
        es: "Clave rechazada: pega la clave nueva en Plataformas y haz clic en Intentar de nuevo.";
    TargetSignalLostMessage = "rust.target.signalLost.message" =>
        pt: "sua live está sem imagem — confira o OBS",
        en: "your stream has no picture — check OBS",
        es: "tu stream está sin imagen: revisa OBS";
    TargetYoutubeAutoFallback = "rust.target.youtubeAutoFallback" =>
        pt: "YouTube automático falhou — usando sua config manual.",
        en: "YouTube autopilot failed — using your manual setup.",
        es: "YouTube automático falló: uso tu configuración manual.";
    TargetNotLive = "rust.target.notLive" =>
        pt: "essa plataforma não está ao vivo",
        en: "that platform isn't live",
        es: "esa plataforma no está en vivo";
    TargetNotInThisStream = "rust.target.notInThisStream" =>
        pt: "essa plataforma não está nesta transmissão.",
        en: "that platform isn't in this stream.",
        es: "esa plataforma no está en esta transmisión.";
    TargetJoinTooEarly = "rust.target.joinTooEarly" =>
        pt: "A live ainda está começando. Espere uns segundos e tente de novo.",
        en: "Your live is still starting. Wait a few seconds and try again.",
        es: "El stream todavía está empezando. Espera unos segundos e inténtalo de nuevo.";
    TargetNeedsKey = "rust.target.needsKey" =>
        pt: "falta o endereço ou a chave dessa plataforma.",
        en: "that platform is missing its address or key.",
        es: "a esa plataforma le falta la dirección o la clave.";
    TargetNotFound = "rust.target.notFound" =>
        pt: "plataforma não encontrada",
        en: "platform not found",
        es: "plataforma no encontrada";
    TargetErrorNoConnection = "rust.target.error.noConnection" =>
        pt: "Sem conexão com a plataforma — tentando de novo.",
        en: "No connection to the platform — trying again.",
        es: "Sin conexión con la plataforma: lo intento de nuevo.";
    TargetErrorDestinationRefused = "rust.target.error.destinationRefused" =>
        pt: "Endereço ou chave recusados — confira os dois em Plataformas e clique em Tentar de novo.",
        en: "Address or key rejected — check both in Platforms and click Try again.",
        es: "Dirección o clave rechazadas: revisa las dos en Plataformas y haz clic en Intentar de nuevo.";
    TargetErrorConnectionDropped = "rust.target.error.connectionDropped" =>
        pt: "A conexão caiu — reconectando.",
        en: "The connection dropped — reconnecting.",
        es: "La conexión se cayó: reconectando.";
    TargetErrorShaky = "rust.target.error.shaky" =>
        pt: "Instabilidade no envio — reconectando.",
        en: "Something's shaky on the way out — reconnecting.",
        es: "Envío inestable: reconectando.";

    EngineAlreadyLive = "rust.engine.alreadyLive" =>
        pt: "já está no ar.",
        en: "you're already live.",
        es: "ya estás al aire.";
    EngineRehearsing = "rust.engine.rehearsing" =>
        pt: "tem um ensaio rodando. Espere ele acabar ou cancele.",
        en: "a rehearsal is running. Wait for it to finish or cancel it.",
        es: "hay un ensayo en curso. Espera a que termine o cancélalo.";
    UpdateInProgress = "rust.update.inProgress" =>
        pt: "A Corneta está atualizando. Espere ela reabrir antes de começar a live.",
        en: "Corneta is updating. Wait for it to reopen before starting your stream.",
        es: "Corneta se está actualizando. Espera a que se abra de nuevo antes de empezar el stream.";
    UpdateRequiresStopped = "rust.update.requiresStopped" =>
        pt: "Encerre a live e espere a gravação terminar antes de atualizar.",
        en: "End your stream and wait for the recording to finish before updating.",
        es: "Termina el stream y espera a que acabe la grabación antes de actualizar.";
    #[cfg(any(target_os = "linux", test))]
    ReopenAfterLive = "rust.reopen.afterLive" =>
        pt: "Encerre a live e espere a gravação terminar antes de reabrir a Corneta.",
        en: "End your stream and wait for the recording to finish before reopening Corneta.",
        es: "Termina el stream y espera a que acabe la grabación antes de abrir Corneta de nuevo.";
    UpdateUnavailable = "rust.update.unavailable" =>
        pt: "A atualização não está disponível nesta janela ou versão da Corneta.",
        en: "Updates are not available in this Corneta window or build.",
        es: "La actualización no está disponible en esta ventana o versión de Corneta.";
    UpdateCheckAgain = "rust.update.checkAgain" =>
        pt: "Procure atualizações novamente na tela Sobre e tente de novo.",
        en: "Check for updates again on the About screen, then retry.",
        es: "Busca actualizaciones otra vez en la pantalla Acerca de e inténtalo de nuevo.";
    UpdateFailed = "rust.update.failed" =>
        pt: "Não consegui concluir a atualização. Confira sua conexão e tente de novo.",
        en: "Couldn't complete the update. Check your connection and try again.",
        es: "No pude completar la actualización. Revisa tu conexión e inténtalo de nuevo.";
    #[cfg(any(target_os = "macos", test))]
    NotInstalled = "rust.app.notInstalled" =>
        pt: "A Corneta está aberta direto do arquivo que você baixou. Arraste ela pra pasta Aplicativos, abra por lá e tente de novo.",
        en: "Corneta is open straight from the file you downloaded. Drag it to the Applications folder, open it from there and try again.",
        es: "Corneta está abierta directo desde el archivo que descargaste. Arrástrala a la carpeta Aplicaciones, ábrela desde ahí e inténtalo de nuevo.";
    #[cfg(any(windows, test))]
    StoreUpdateFailed = "rust.update.storeFailed" =>
        pt: "Não consegui consultar ou atualizar pela Microsoft Store. Confira sua conexão e sua conta na Store e tente novamente.",
        en: "Couldn't check or update through Microsoft Store. Check your connection and Store account, then retry.",
        es: "No pude consultar ni actualizar desde Microsoft Store. Revisa tu conexión y tu cuenta de la Store e inténtalo de nuevo.";
    #[cfg(any(windows, test))]
    StoreUpdateBattery = "rust.update.storeBattery" =>
        pt: "Conecte o computador à energia e tente atualizar novamente.",
        en: "Connect your computer to power, then try updating again.",
        es: "Conecta el equipo a la corriente e intenta actualizar de nuevo.";
    #[cfg(any(windows, test))]
    StoreUpdateNetwork = "rust.update.storeNetwork" =>
        pt: "A Microsoft Store precisa de uma conexão Wi-Fi adequada para baixar a atualização. Confira a rede e tente novamente.",
        en: "Microsoft Store needs a suitable Wi-Fi connection to download the update. Check your network and retry.",
        es: "Microsoft Store necesita una conexión Wi-Fi adecuada para descargar la actualización. Revisa la red e inténtalo de nuevo.";
    EngineNoPlatformEnabled = "rust.engine.noPlatformEnabled" =>
        pt: "Nenhuma plataforma ativa.",
        en: "No platforms are turned on.",
        es: "Ninguna plataforma activa.";
    EngineMissingSidecar = "rust.engine.missingSidecar" =>
        pt: "Faltam arquivos internos da Corneta — reinstale o app.",
        en: "Corneta's own files are missing — reinstall the app.",
        es: "Faltan archivos internos de Corneta: reinstala la app.";
    EngineMediamtxNoStart = "rust.engine.mediamtxNoStart" =>
        pt: "Não consegui abrir a entrada do OBS — reinicie a Corneta e tente de novo.",
        en: "Couldn't open the connection for OBS — restart Corneta and try again.",
        es: "No pude abrir la entrada de OBS: reinicia Corneta e inténtalo de nuevo.";
    EngineIngestPortInUse { port: u16 } = "rust.engine.ingestPortInUse" =>
        pt: "A porta {port}, por onde o OBS entra, tá ocupada. Em geral é outro programa de live aberto junto: feche ele e tenta de novo.",
        en: "Port {port}, where OBS comes in, is taken. It's usually another streaming program: close it and try again.",
        es: "El puerto {port}, por donde entra OBS, está ocupado. Suele ser otro programa de streaming: ciérralo e inténtalo de nuevo.";
    EngineNoFreePort = "rust.engine.noFreePort" =>
        pt: "Não achei uma porta livre neste PC. Feche o programa que está usando a porta e tenta de novo.",
        en: "I couldn't find a free port on this PC. Close the program that's using the port and try again.",
        es: "No encontré un puerto libre en este equipo. Cierra el programa que está usando el puerto e inténtalo de nuevo.";
    EngineInvalidIngestUrl = "rust.engine.invalidIngestUrl" =>
        pt: "Endereço inválido — ele começa com rtmp:// ou rtmps://",
        en: "Invalid address — it starts with rtmp:// or rtmps://",
        es: "Dirección no válida: empieza con rtmp:// o rtmps://";
    EngineMediamtxDied = "rust.engine.mediamtxDied" =>
        pt: "A entrada do OBS caiu — tenta de novo.",
        en: "The connection for OBS went down — try again.",
        es: "La entrada de OBS se cayó: inténtalo de nuevo.";

    YoutubeDefaultBroadcastTitle = "rust.youtube.defaultBroadcastTitle" =>
        pt: "Ao vivo",
        en: "Live",
        es: "En vivo";
    YoutubeRehearsalBroadcastTitle = "rust.youtube.rehearsalBroadcastTitle" =>
        pt: "Ensaio da Corneta (privado)",
        en: "Corneta rehearsal (private)",
        es: "Ensayo de Corneta (privado)";

    SessionNotFound = "rust.session.notFound" =>
        pt: "não achei o relatório dessa live",
        en: "couldn't find that stream's report",
        es: "no encontré el informe de ese stream";
    SessionDirUnavailable = "rust.session.dirUnavailable" =>
        pt: "não consegui chegar na pasta dos relatórios",
        en: "couldn't reach the reports folder",
        es: "no pude llegar a la carpeta de los informes";
    RecordingFolderUnavailable = "rust.record.folderUnavailable" =>
        pt: "Não consegui abrir a pasta de gravações. Confira se ela está disponível.",
        en: "Couldn't open the recording folder. Check that it's available.",
        es: "No pude abrir la carpeta de grabaciones. Revisa que esté disponible.";
    SessionDefaultMarkerLabel = "rust.session.defaultMarkerLabel" =>
        pt: "Momento",
        en: "Moment",
        es: "Momento";
    SessionNotRecording = "rust.session.notRecording" =>
        pt: "não estou gravando nenhuma live agora",
        en: "I'm not recording a stream right now",
        es: "no estoy grabando ningún stream ahora";
    SessionInvalidId = "rust.session.invalidId" =>
        pt: "essa live não tem um id válido",
        en: "that stream id isn't valid",
        es: "ese stream no tiene un id válido";
    SessionOnAir = "rust.session.onAir" =>
        pt: "Essa live ainda tá no ar — corta antes de apagar",
        en: "That stream is still live — end it before deleting",
        es: "Ese stream sigue en vivo; córtalo antes de borrarlo";
    SessionAlreadyDeleted = "rust.session.alreadyDeleted" =>
        pt: "Isso já foi apagado",
        en: "That was already deleted",
        es: "Eso ya se borró";
    SessionDeleteFailed { e: &'a str } = "rust.session.deleteFailed" =>
        pt: "Não consegui apagar o arquivo: {e}",
        en: "Couldn't delete the file: {e}",
        es: "No pude borrar el archivo: {e}";
    SessionUndoFailed { e: &'a str } = "rust.session.undoFailed" =>
        pt: "Não consegui desfazer: {e}",
        en: "Couldn't undo it: {e}",
        es: "No pude deshacerlo: {e}";
    SessionPinFailed { e: &'a str } = "rust.session.pinFailed" =>
        pt: "Não consegui mudar se essa live fica guardada: {e}",
        en: "Couldn't change whether that stream is kept: {e}",
        es: "No pude cambiar si ese stream queda guardado: {e}";
    RecordingPreparationBusy = "rust.record.preparationBusy" =>
        pt: "A gravação ainda está sendo preparada — espere terminar antes de apagar",
        en: "The recording is still being prepared — wait until it finishes before deleting",
        es: "La grabación todavía se está preparando; espera a que termine antes de borrarla";
    RecordDirUnusable = "rust.record.dirUnusable" =>
        pt: "não consigo gravar nessa pasta — confira se ela existe e se dá pra escrever nela",
        en: "I can't record to that folder — check that it exists and is writable",
        es: "no puedo grabar en esa carpeta; revisa que exista y que se pueda escribir en ella";
    RecordRetryNotLive = "rust.record.retryNotLive" =>
        pt: "só dá pra retomar a gravação com a live no ar",
        en: "I can only restart recording while you're live",
        es: "solo puedo retomar la grabación con el stream al aire";
    RecordRetryAlreadyRunning = "rust.record.retryAlreadyRunning" =>
        pt: "já estou gravando — não precisa retomar",
        en: "I'm already recording — no need to restart",
        es: "ya estoy grabando; no hace falta retomarla";
    RecordRetryUnavailable = "rust.record.retryUnavailable" =>
        pt: "essa live começou sem gravação, então não tenho o que retomar",
        en: "this stream started without recording, so there's nothing to restart",
        es: "este stream empezó sin grabación, así que no hay nada que retomar";
    ClipsLiveBusy = "rust.clips.liveBusy" =>
        pt: "O corte em pé espera a live ou o ensaio acabar. Enquanto isso, dá pra salvar deitado.",
        en: "Vertical clips wait until the stream or the rehearsal ends. Until then, you can save wide ones.",
        es: "El clip vertical espera a que termine el stream o el ensayo. Mientras tanto, puedes guardarlo en horizontal.";
    ClipsAlreadyRunning = "rust.clips.alreadyRunning" =>
        pt: "Já tem corte sendo salvo. Espera terminar.",
        en: "Clips are already being saved. Wait for them to finish.",
        es: "Ya se están guardando clips. Espera a que terminen.";
    ClipsDiskLow = "rust.clips.diskLow" =>
        pt: "Falta espaço no disco pra salvar esses cortes.",
        en: "There isn't enough free space on that disk to save these clips.",
        es: "Falta espacio en el disco para guardar estos clips.";
    ClipsInvalidDir = "rust.clips.invalidDir" =>
        pt: "Não consigo salvar nessa pasta. Confere se ela existe e se dá pra gravar nela.",
        en: "I can't save to that folder. Check that it exists and that files can be written there.",
        es: "No puedo guardar en esa carpeta. Revisa que exista y que se pueda escribir en ella.";
    ClipsNoFolder = "rust.clips.noFolder" =>
        pt: "Nenhum corte foi salvo desde que a Corneta abriu.",
        en: "No clips were saved since Corneta opened.",
        es: "No se guardó ningún clip desde que se abrió Corneta.";
    ClipsReserveFailed = "rust.clips.reserveFailed" =>
        pt: "Não consegui criar o arquivo do corte. Confere a pasta e o espaço livre.",
        en: "Couldn't create the file of the clip. Check the folder and the free space.",
        es: "No pude crear el archivo del clip. Revisa la carpeta y el espacio libre.";
    ClipsExportFailed = "rust.clips.exportFailed" =>
        pt: "Não consegui fazer esse corte. Confere a gravação e tenta de novo.",
        en: "Couldn't make this clip. Check the recording and try again.",
        es: "No pude hacer este clip. Revisa la grabación e inténtalo de nuevo.";
    ClipsRecordingGone = "rust.clips.recordingGone" =>
        pt: "A gravação desse trecho não está mais na pasta.",
        en: "The recording of this stretch is no longer in its folder.",
        es: "La grabación de este tramo ya no está en su carpeta.";
    ClipsOverRecording = "rust.clips.overRecording" =>
        pt: "Esse arquivo é a gravação da live. Salva com outro nome.",
        en: "That file is the recording of the stream. Save the clip under another name.",
        es: "Ese archivo es la grabación del stream. Guarda el clip con otro nombre.";
    ClipsCleanupFailed = "rust.clips.cleanupFailed" =>
        pt: "Sobrou um arquivo pela metade na pasta. Pode apagar.",
        en: "A half-finished file was left in the folder. You can delete it.",
        es: "Quedó un archivo a medias en la carpeta. Puedes borrarlo.";
    ClipsEmpty = "rust.clips.empty" =>
        pt: "Nenhum corte pra salvar.",
        en: "No clips to save.",
        es: "Ningún clip para guardar.";

    OpenExternalRefused = "rust.open.externalRefused" =>
        pt: "Não vou abrir esse link — só abro endereço que começa com https://",
        en: "I won't open that link — it has to be a plain https:// address",
        es: "No voy a abrir ese enlace: solo abro direcciones que empiezan con https://";
    OpenExternalFailed { e: &'a str } = "rust.open.externalFailed" =>
        pt: "não consegui abrir o link — abre no navegador na mão: {e}",
        en: "Couldn't open the link — open it in your browser by hand: {e}",
        es: "no pude abrir el enlace; ábrelo a mano en el navegador: {e}";

    TestHostUnresolved { host: &'a str } = "rust.test.hostUnresolved" =>
        pt: "não achei {host} — confira o endereço",
        en: "Couldn't find {host} — check the address",
        es: "no encontré {host}; revisa la dirección";
    TestAddressUnresolved { host: &'a str } = "rust.test.addressUnresolved" =>
        pt: "não consegui achar o endereço de {host} — confira a URL",
        en: "Couldn't find an address for {host} — check the URL",
        es: "no pude encontrar la dirección de {host}; revisa la URL";
    TestHostAnswered { host: &'a str } = "rust.test.hostAnswered" =>
        pt: "{host} respondeu",
        en: "{host} answered",
        es: "{host} respondió";
    TestNoAnswer { host: &'a str, port: u16 } = "rust.test.noAnswer" =>
        pt: "sem resposta de {host}:{port} — confira a URL/rede",
        en: "No answer from {host}:{port} — check the URL and your connection",
        es: "sin respuesta de {host}:{port}; revisa la URL y la red";

    AlertSourceNotFound = "rust.alertSource.notFound" =>
        pt: "fonte não encontrada",
        en: "source not found",
        es: "fuente no encontrada";
    AlertSourcePasteTokenFirst = "rust.alertSource.pasteTokenFirst" =>
        pt: "cole o token primeiro",
        en: "paste the token first",
        es: "pega el token primero";
    AlertSourceTokenOk = "rust.alertSource.tokenOk" =>
        pt: "token válido",
        en: "token works",
        es: "token válido";

    DiagReportHeader { version: &'a str, os: &'a str, arch: &'a str, config: &'a str } = "rust.diag.reportHeader" =>
        pt: "Corneta {version}\nSO: {os} {arch}\n\nRESUMO DA CONFIGURAÇÃO (somente campos técnicos permitidos)\n{config}\n",
        en: "Corneta {version}\nOS: {os} {arch}\n\nCONFIGURATION SUMMARY (allowlisted technical fields only)\n{config}\n",
        es: "Corneta {version}\nSO: {os} {arch}\n\nRESUMEN DE LA CONFIGURACIÓN (solo campos técnicos permitidos)\n{config}\n";
    DiagFilePickerFilter = "rust.diag.filePicker.filter" =>
        pt: "Diagnóstico da Corneta",
        en: "Corneta diagnostics",
        es: "Diagnóstico de Corneta";

    BrbFileNameFallback = "rust.brb.fileNameFallback" =>
        pt: "arquivo",
        en: "file",
        es: "archivo";
    MesaServerOpenFailed { e: &'a str } = "rust.mesa.serverOpenFailed" =>
        pt: "falha ao abrir o servidor da Mesa: {e}",
        en: "couldn't start the Mesa server: {e}",
        es: "no pude abrir el servidor de la Mesa: {e}";
    OverlayPortOpenFailed { port: u16, e: &'a str } = "rust.overlay.portOpenFailed" =>
        pt: "não consegui abrir o overlay na porta {port} — parece ocupada por outro programa ({e}). Feche o que estiver usando essa porta e ligue o overlay de novo.",
        en: "couldn't open the overlay on port {port} — another program may be using it ({e}). Close whatever is using that port and start the overlay again.",
        es: "no pude abrir el overlay en el puerto {port}; parece que otro programa lo está usando ({e}). Cierra lo que use ese puerto y activa el overlay de nuevo.";
    OverlayDemoAlertMessage = "rust.overlay.demo.alertMessage" =>
        pt: "bora cornetar! 📣",
        en: "let's gooo!! 📣",
        es: "¡que suene esa corneta! 📣";
    OverlayDemoChatText = "rust.overlay.demo.chatText" =>
        pt: "salve, bora cornetar! Kappa",
        en: "yo yo, let's gooo! Kappa",
        es: "¡buenas! que suene esa corneta Kappa";
    OverlayDemoChatTextFragment = "rust.overlay.demo.chatTextFragment" =>
        pt: "salve, bora cornetar! ",
        en: "yo yo, let's gooo! ",
        es: "¡buenas! que suene esa corneta ";
    OverlayDemoSource = "rust.overlay.demo.source" =>
        pt: "teste",
        en: "test",
        es: "prueba";

    OverlayPictureFilter = "rust.overlay.picture.filter" =>
        pt: "Imagem, GIF ou vídeo",
        en: "Image, GIF or video",
        es: "Imagen, GIF o video";
    OverlayPictureUnreadable = "rust.overlay.picture.unreadable" =>
        pt: "O OBS não abre esse arquivo. Tente um PNG, JPG, GIF, WebP, WebM ou MP4.",
        en: "OBS can't open that file. Try a PNG, JPG, GIF, WebP, WebM or MP4.",
        es: "OBS no abre ese archivo. Prueba con un PNG, JPG, GIF, WebP, WebM o MP4.";
    OverlaySoundFilter = "rust.overlay.sound.filter" =>
        pt: "Som",
        en: "Sound",
        es: "Sonido";
    OverlaySoundUnreadable = "rust.overlay.sound.unreadable" =>
        pt: "O OBS não toca esse arquivo. Tente um MP3, OGG ou WAV.",
        en: "OBS can't play that file. Try an MP3, OGG or WAV.",
        es: "OBS no reproduce ese archivo. Prueba con un MP3, OGG o WAV.";
    OverlayMediaTooBig { max: u32 } = "rust.overlay.media.tooBig" =>
        pt: "Esse arquivo é grande demais. Escolha um de até {max} MB.",
        en: "That file is too big. Pick one up to {max} MB.",
        es: "Ese archivo es demasiado grande. Elige uno de hasta {max} MB.";

    CounterDefaultName = "rust.counter.defaultName" =>
        pt: "Contador",
        en: "Counter",
        es: "Contador";
    CounterNotFound = "rust.counter.notFound" =>
        pt: "Esse contador não existe mais.",
        en: "That counter is gone.",
        es: "Ese contador ya no existe.";

    PrivacySettingsUnknown = "rust.privacySettings.unknown" =>
        pt: "configuração desconhecida",
        en: "I don't know that setting",
        es: "ajuste desconocido";

    #[cfg(any(target_os = "macos", test))]
    MenuAbout { name: &'a str } = "rust.menu.about" =>
        pt: "Sobre a {name}",
        en: "About {name}",
        es: "Acerca de {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuServices = "rust.menu.services" =>
        pt: "Serviços",
        en: "Services",
        es: "Servicios";
    #[cfg(any(target_os = "macos", test))]
    MenuHide { name: &'a str } = "rust.menu.hide" =>
        pt: "Ocultar {name}",
        en: "Hide {name}",
        es: "Ocultar {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuHideOthers = "rust.menu.hideOthers" =>
        pt: "Ocultar Outros",
        en: "Hide Others",
        es: "Ocultar otros";
    #[cfg(any(target_os = "macos", test))]
    MenuShowAll = "rust.menu.showAll" =>
        pt: "Mostrar Tudo",
        en: "Show All",
        es: "Mostrar todo";
    #[cfg(any(target_os = "macos", test))]
    MenuQuit { name: &'a str } = "rust.menu.quit" =>
        pt: "Encerrar {name}",
        en: "Quit {name}",
        es: "Salir de {name}";
    #[cfg(any(target_os = "macos", test))]
    MenuFile = "rust.menu.file" =>
        pt: "Arquivo",
        en: "File",
        es: "Archivo";
    #[cfg(any(target_os = "macos", test))]
    MenuClose = "rust.menu.close" =>
        pt: "Fechar Janela",
        en: "Close Window",
        es: "Cerrar ventana";
    #[cfg(any(target_os = "macos", test))]
    MenuEdit = "rust.menu.edit" =>
        pt: "Editar",
        en: "Edit",
        es: "Edición";
    #[cfg(any(target_os = "macos", test))]
    MenuUndo = "rust.menu.undo" =>
        pt: "Desfazer",
        en: "Undo",
        es: "Deshacer";
    #[cfg(any(target_os = "macos", test))]
    MenuRedo = "rust.menu.redo" =>
        pt: "Refazer",
        en: "Redo",
        es: "Rehacer";
    #[cfg(any(target_os = "macos", test))]
    MenuCut = "rust.menu.cut" =>
        pt: "Cortar",
        en: "Cut",
        es: "Cortar";
    #[cfg(any(target_os = "macos", test))]
    MenuCopy = "rust.menu.copy" =>
        pt: "Copiar",
        en: "Copy",
        es: "Copiar";
    #[cfg(any(target_os = "macos", test))]
    MenuPaste = "rust.menu.paste" =>
        pt: "Colar",
        en: "Paste",
        es: "Pegar";
    #[cfg(any(target_os = "macos", test))]
    MenuSelectAll = "rust.menu.selectAll" =>
        pt: "Selecionar Tudo",
        en: "Select All",
        es: "Seleccionar todo";
    #[cfg(any(target_os = "macos", test))]
    MenuWindow = "rust.menu.window" =>
        pt: "Janela",
        en: "Window",
        es: "Ventana";
    #[cfg(any(target_os = "macos", test))]
    MenuMinimize = "rust.menu.minimize" =>
        pt: "Minimizar",
        en: "Minimize",
        es: "Minimizar";
    #[cfg(any(target_os = "macos", test))]
    MenuZoom = "rust.menu.zoom" =>
        pt: "Zoom",
        en: "Zoom",
        es: "Zoom";
    #[cfg(any(target_os = "macos", test))]
    MenuHelp = "rust.menu.help" =>
        pt: "Ajuda",
        en: "Help",
        es: "Ayuda";

    TrayOpen = "rust.tray.open" =>
        pt: "Abrir Corneta",
        en: "Open Corneta",
        es: "Abrir Corneta";
    TrayQuit = "rust.tray.quit" =>
        pt: "Sair",
        en: "Quit",
        es: "Salir";
    ExitTitle = "rust.exit.title" =>
        pt: "Sair da Corneta?",
        en: "Quit Corneta?",
        es: "¿Salir de Corneta?";
    ExitConfirm = "rust.exit.confirm" =>
        pt: "Encerrar e sair",
        en: "End stream and quit",
        es: "Terminar y salir";
    ExitCancel = "rust.exit.cancel" =>
        pt: "Cancelar",
        en: "Cancel",
        es: "Cancelar";
    ExitLiveWarning = "rust.exit.liveWarning" =>
        pt: "Você está AO VIVO. Sair encerra a transmissão.",
        en: "You are LIVE. Quitting ends the stream.",
        es: "Estás EN VIVO. Salir termina la transmisión.";
    TrayLiveHintTitle = "rust.tray.liveHintTitle" =>
        pt: "Sua live continua no ar",
        en: "Your stream is still live",
        es: "Tu stream sigue al aire";
    TrayLiveHintBody = "rust.tray.liveHintBody" =>
        pt: "A Corneta ficou perto do relógio. Pra sair de vez, use o menu do ícone.",
        en: "Corneta is near the clock. To quit, use the menu of its icon.",
        es: "Corneta quedó junto al reloj. Para salir del todo, usa el menú del icono.";
    TrayIdleHintTitle = "rust.tray.idleHintTitle" =>
        pt: "A Corneta continua aqui",
        en: "Corneta is still running",
        es: "Corneta sigue aquí";
    TrayIdleHintBody = "rust.tray.idleHintBody" =>
        pt: "Ela ficou perto do relógio — não fechou. Pra sair de vez, use o menu do ícone.",
        en: "It's near the clock — it hasn't closed. To quit, use the menu of its icon.",
        es: "Quedó junto al reloj: no se cerró. Para salir del todo, usa el menú del icono.";
    TrayTooltipIdle = "rust.tray.tooltip.idle" =>
        pt: "Corneta",
        en: "Corneta",
        es: "Corneta";
    TrayTooltipStarting = "rust.tray.tooltip.starting" =>
        pt: "Corneta · aguardando OBS",
        en: "Corneta · waiting on OBS",
        es: "Corneta · esperando a OBS";
    TrayTooltipError = "rust.tray.tooltip.error" =>
        pt: "Corneta · erro",
        en: "Corneta · error",
        es: "Corneta · error";
    TrayTooltipLive { n: usize } = "rust.tray.tooltip.live" =>
        pt: "Corneta · no ar ({n})",
        en: "Corneta · live ({n})",
        es: "Corneta · al aire ({n})";
    TrayTargetReconnecting = "rust.tray.target.reconnecting" =>
        pt: "reconectando",
        en: "reconnecting",
        es: "reconectando";
    TrayTargetError = "rust.tray.target.error" =>
        pt: "erro",
        en: "error",
        es: "error";
    TrayTargetSignalLost = "rust.tray.target.signalLost" =>
        pt: "sem sinal do OBS",
        en: "no signal from OBS",
        es: "sin señal de OBS";
    TrayTargetPaused = "rust.tray.target.paused" =>
        pt: "pausado",
        en: "paused",
        es: "en pausa";
    TrayTargetWaiting = "rust.tray.target.waiting" =>
        pt: "aguardando sinal",
        en: "waiting for signal",
        es: "esperando señal";
    TrayTargetBrb = "rust.tray.target.brb" =>
        pt: "JÁ VOLTO no ar",
        en: "BE RIGHT BACK on air",
        es: "YA VUELVO al aire";
    TrayTargetConnecting = "rust.tray.target.connecting" =>
        pt: "conectando",
        en: "connecting",
        es: "conectando";

    ObsConnectionClosed = "rust.obs.connectionClosed" =>
        pt: "o OBS fechou a conexão",
        en: "OBS closed the connection",
        es: "OBS cerró la conexión";
    ObsConnectFailed { url: &'a str, e: &'a str } = "rust.obs.connectFailed" =>
        pt: "não consegui conectar no obs-websocket ({url}): {e}. No OBS, ative em Ferramentas → Configurações do servidor WebSocket.",
        en: "Couldn't connect to obs-websocket ({url}): {e}. In OBS, turn it on under Tools → WebSocket Server Settings.",
        es: "no pude conectar con obs-websocket ({url}): {e}. En OBS, actívalo en Herramientas → Ajustes del servidor WebSocket.";
    ObsPasswordRequired = "rust.obs.passwordRequired" =>
        pt: "O obs-websocket tá com senha — cola ela em Configurações → OBS.",
        en: "obs-websocket has a password — put it in Settings → OBS.",
        es: "obs-websocket tiene contraseña: pégala en Ajustes → OBS.";
    ObsPasswordRejected = "rust.obs.passwordRejected" =>
        pt: "O OBS recusou a senha do obs-websocket — confere ela em Configurações → OBS.",
        en: "OBS rejected the obs-websocket password — check it in Settings → OBS.",
        es: "OBS rechazó la contraseña de obs-websocket: revísala en Ajustes → OBS.";
    ObsIdentifyFailed { identified: &'a str } = "rust.obs.identifyFailed" =>
        pt: "não consegui entrar no OBS (senha errada?): {identified}",
        en: "Couldn't sign in to OBS (wrong password?): {identified}",
        es: "no pude entrar en OBS (¿contraseña incorrecta?): {identified}";
    ObsRefusedConfig { response: &'a str } = "rust.obs.refusedConfig" =>
        pt: "o OBS recusou a configuração: {response}",
        en: "OBS turned down the setup: {response}",
        es: "OBS rechazó la configuración: {response}";
    ObsVideoOutputActive = "rust.obs.video.outputActive" =>
        pt: "o OBS só deixa mudar o vídeo com a transmissão e a gravação paradas",
        en: "OBS only lets the video change while streaming and recording are stopped",
        es: "OBS solo deja cambiar el video con la transmisión y la grabación detenidas";
    ObsVideoUnreadable = "rust.obs.video.unreadable" =>
        pt: "não consegui ler as configurações de vídeo do OBS",
        en: "I couldn't read OBS's video settings",
        es: "no pude leer los ajustes de video de OBS";
    ObsVideoBackupFailed = "rust.obs.video.backupFailed" =>
        pt: "não consegui guardar uma cópia das configurações do OBS, então não mudei nada",
        en: "I couldn't save a copy of OBS's settings, so I didn't change anything",
        es: "no pude guardar una copia de los ajustes de OBS, así que no cambié nada";
    ObsVideoNoBackup = "rust.obs.video.noBackup" =>
        pt: "não tem ajuste da Corneta pra desfazer no OBS",
        en: "there's no Corneta adjustment to undo in OBS",
        es: "no hay ningún ajuste de Corneta que deshacer en OBS";
    ObsRefusedRequest { req_type: &'a str, response: &'a str } = "rust.obs.refusedRequest" =>
        pt: "o OBS recusou {req_type}: {response}",
        en: "OBS turned down {req_type}: {response}",
        es: "OBS rechazó {req_type}: {response}";
    ObsWithoutBrowserSource = "rust.obs.withoutBrowserSource" =>
        pt: "esse OBS veio sem a fonte Navegador (Browser Source), que a Corneta usa pra pôr isso na cena. No Linux, instale o OBS pelo Flathub ou, no Ubuntu, pelo PPA oficial do OBS.",
        en: "This OBS came without the Browser source, which Corneta uses to put this in your scene. On Linux, install OBS from Flathub or, on Ubuntu, from the official OBS PPA.",
        es: "este OBS vino sin la fuente Navegador, que Corneta usa para poner esto en tu escena. En Linux, instala OBS desde Flathub o, en Ubuntu, desde el PPA oficial de OBS.";
    ObsSourceNameTaken { input_name: &'a str, kind: &'a str } = "rust.obs.sourceNameTaken" =>
        pt: "já existe uma fonte \"{input_name}\" no OBS (do tipo {kind}). Renomeie ou apague pra a Mesa usar esse nome.",
        en: "There's already a source called \"{input_name}\" in OBS (a {kind}). Rename or delete it so the Table can use that name.",
        es: "ya existe una fuente \"{input_name}\" en OBS (de tipo {kind}). Renómbrala o bórrala para que la Mesa use ese nombre.";
    ObsCurrentSceneUnknown = "rust.obs.currentSceneUnknown" =>
        pt: "não consegui descobrir a cena atual do OBS",
        en: "Couldn't tell which OBS scene is on",
        es: "no pude saber cuál es la escena actual de OBS";
    ObsRefusedSceneItem { added: &'a str } = "rust.obs.refusedSceneItem" =>
        pt: "o OBS recusou pôr a Mesa na cena atual: {added}",
        en: "OBS wouldn't put the Table into the current scene: {added}",
        es: "OBS no quiso poner la Mesa en la escena actual: {added}";
    ObsRefusedSource { resp: &'a str } = "rust.obs.refusedSource" =>
        pt: "o OBS recusou a fonte da Mesa: {resp}",
        en: "OBS turned down the Table source: {resp}",
        es: "OBS rechazó la fuente de la Mesa: {resp}";
    ObsRefusedRemoveSource { resp: &'a str } = "rust.obs.refusedRemoveSource" =>
        pt: "o OBS recusou remover a fonte da Mesa: {resp}",
        en: "OBS wouldn't remove the Table source: {resp}",
        es: "OBS no quiso quitar la fuente de la Mesa: {resp}";

    ChatBadgeMonths { badge: &'a str, months: &'a str } = "rust.chat.badgeMonths" =>
        pt: "{badge} · {months} meses",
        en: "{badge} · {months} months",
        es: "{badge} · {months} meses";
    ChatCelebrationMonths { months: &'a str } = "rust.chat.celebrationMonths" =>
        pt: "{months} meses de inscrição",
        en: "{months} months subscribed",
        es: "{months} meses de suscripción";
    ChatHypeTrainStarted { level: &'a str } = "rust.chat.hypeTrainStarted" =>
        pt: "🚂 Hype Train começou! Nível {level}",
        en: "🚂 Hype Train started! Level {level}",
        es: "🚂 ¡Empezó el Hype Train! Nivel {level}";
    ChatHypeTrainEnded { level: &'a str } = "rust.chat.hypeTrainEnded" =>
        pt: "🚂 Hype Train terminou no nível {level}",
        en: "🚂 Hype Train ended at level {level}",
        es: "🚂 El Hype Train terminó en el nivel {level}";
    ChatSharedChatStarted { channels: &'a str } = "rust.chat.sharedChatStarted" =>
        pt: "Chat compartilhado começou: {channels}",
        en: "Shared chat started: {channels}",
        es: "Empezó el chat compartido: {channels}";
    ChatSharedChatEnded = "rust.chat.sharedChatEnded" =>
        pt: "O chat compartilhado terminou",
        en: "Shared chat ended",
        es: "El chat compartido terminó";
    ChatGiftReceived { user: &'a str } = "rust.chat.giftReceived" =>
        pt: "{user} recebeu uma assinatura de presente",
        en: "{user} received a gift membership",
        es: "{user} recibió una membresía de regalo";
    ChatGiftRecipient { recipient: &'a str } = "rust.chat.giftRecipient" =>
        pt: "🎁 para {recipient}",
        en: "🎁 for {recipient}",
        es: "🎁 para {recipient}";
    ChatUnknownUser = "rust.chat.unknownUser" =>
        pt: "alguém",
        en: "someone",
        es: "alguien";
    ChatEmptyMessage = "rust.chat.emptyMessage" =>
        pt: "mensagem vazia",
        en: "nothing to send",
        es: "mensaje vacío";
    // A poisoned mutex cannot recover by retrying; the message asks for a process restart.
    ChatStateLocked = "rust.chat.stateLocked" =>
        pt: "Não consegui enviar a mensagem — feche e abra a Corneta.",
        en: "Couldn't send your message — close and reopen Corneta.",
        es: "No pude enviar el mensaje: cierra y abre Corneta.";
    ChatSelfAuthor = "rust.chat.selfAuthor" =>
        pt: "você",
        en: "you",
        es: "tú";
    ChatNoChannelSignedIn = "rust.chat.noChannelSignedIn" =>
        pt: "nenhum canal logado pra enviar",
        en: "you're not signed in to any channel — sign in first",
        es: "no hay ningún canal con sesión iniciada para enviar";
    ChatBadgeMember = "rust.chat.badge.member" =>
        pt: "MEMBRO",
        en: "MEMBER",
        es: "MIEMBRO";
    ChatYoutubeNotSignedIn = "rust.chat.youtube.notSignedIn" =>
        pt: "entre no YouTube pra mandar mensagem",
        en: "sign in to YouTube to send messages",
        es: "entra en YouTube para enviar mensajes";
    ChatYoutubeNoActiveLive = "rust.chat.youtube.noActiveLive" =>
        pt: "Nenhuma live ativa no YouTube agora",
        en: "No live stream running on YouTube right now",
        es: "Ningún stream activo en YouTube ahora";
    ChatYoutubeApiError { c: u16, reason: &'a str } = "rust.chat.youtube.apiError" =>
        pt: "O YouTube recusou a solicitação (HTTP {c}; código {reason}). Confira sua conta e tente novamente.",
        en: "YouTube rejected the request (HTTP {c}; code {reason}). Check your account and try again.",
        es: "YouTube rechazó la solicitud (HTTP {c}; código {reason}). Revisa tu cuenta e inténtalo de nuevo.";
    TwitchStreamKeyWrongTarget = "rust.twitch.streamKey.wrongTarget" =>
        pt: "Esse destino não é da Twitch.",
        en: "That destination isn't a Twitch one.",
        es: "Ese destino no es de Twitch.";
    TwitchStreamKeyNeedsLogin = "rust.twitch.streamKey.needsLogin" =>
        pt: "Entre com a Twitch na Corneta para pegar a chave pela conta.",
        en: "Sign in with Twitch in Corneta to fetch the key from your account.",
        es: "Entra con Twitch en Corneta para traer la clave de tu cuenta.";
    TwitchStreamKeyReconnect = "rust.twitch.streamKey.reconnect" =>
        pt: "Reconecte a Twitch para a Corneta poder ler sua chave de transmissão.",
        en: "Reconnect Twitch so Corneta can read your stream key.",
        es: "Reconecta Twitch para que Corneta pueda leer tu clave de transmisión.";
    TwitchStreamKeyRefused { reason: &'a str } = "rust.twitch.streamKey.refused" =>
        pt: "A Twitch não liberou a chave: {reason}",
        en: "Twitch didn't release the key: {reason}",
        es: "Twitch no entregó la clave: {reason}";
    KickStreamKeyWrongTarget = "rust.kick.streamKey.wrongTarget" =>
        pt: "Esse destino não é da Kick.",
        en: "That destination isn't a Kick one.",
        es: "Ese destino no es de Kick.";
    KickStreamKeyNeedsLogin = "rust.kick.streamKey.needsLogin" =>
        pt: "Entre com a Kick na Corneta para pegar a chave pela conta.",
        en: "Sign in with Kick in Corneta to fetch the key from your account.",
        es: "Entra con Kick en Corneta para traer la clave de tu cuenta.";
    KickStreamKeyReconnect = "rust.kick.streamKey.reconnect" =>
        pt: "Reconecte a Kick para a Corneta poder ler sua chave de transmissão.",
        en: "Reconnect Kick so Corneta can read your stream key.",
        es: "Reconecta Kick para que Corneta pueda leer tu clave de transmisión.";
    KickStreamKeyFailed = "rust.kick.streamKey.failed" =>
        pt: "Não consegui pegar a chave na Kick. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from Kick. Try again or paste it by hand.",
        es: "No pude traer la clave de Kick. Inténtalo de nuevo o pega la clave a mano.";
    StreamKeyFailed = "rust.streamKey.failed" =>
        pt: "Não consegui pegar a chave pela conta. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from your account. Try again or paste it by hand.",
        es: "No pude traer la clave de tu cuenta. Inténtalo de nuevo o pega la clave a mano.";
    TwitchStreamKeyFailed = "rust.twitch.streamKey.failed" =>
        pt: "Não consegui pegar a chave na Twitch. Tente de novo ou cole a chave à mão.",
        en: "I couldn't fetch the key from Twitch. Try again or paste it by hand.",
        es: "No pude traer la clave de Twitch. Inténtalo de nuevo o pega la clave a mano.";
    ChatYoutubeTransportError = "rust.chat.youtube.transportError" =>
        pt: "Não consegui conectar ao YouTube. Confira sua conexão e tente novamente.",
        en: "I couldn't connect to YouTube. Check your connection and try again.",
        es: "No pude conectar con YouTube. Revisa tu conexión e inténtalo de nuevo.";
    ChatYoutubeApiTemporary { c: u16, reason: &'a str } = "rust.chat.youtube.apiTemporary" =>
        pt: "O YouTube está indisponível ou limitou os pedidos (HTTP {c}; código {reason}). Aguarde e tente novamente.",
        en: "YouTube is unavailable or limiting requests (HTTP {c}; code {reason}). Wait and try again.",
        es: "YouTube no está disponible o limitó las solicitudes (HTTP {c}; código {reason}). Espera e inténtalo de nuevo.";
    YoutubeDailyQuota { at: &'a str } = "rust.youtube.dailyQuota" =>
        pt: "A cota diária da API do YouTube acabou. Ela volta às {at} (meia-noite no horário do Pacífico); até lá, a live automática, o título e o chat pelo app no YouTube ficam parados.",
        en: "The daily YouTube API quota is used up. It resets at {at} (midnight Pacific time); until then, automatic lives, title changes and app chat on YouTube are on hold.",
        es: "Se acabó la cuota diaria de la API de YouTube. Vuelve a las {at} (medianoche en la hora del Pacífico); hasta entonces, el stream automático, el título y el chat desde la app en YouTube quedan en pausa.";

    AlertsTokenInvalidOrExpired = "rust.alerts.tokenInvalidOrExpired" =>
        pt: "token inválido ou expirado",
        en: "that token is invalid or expired",
        es: "token no válido o vencido";
    AlertsNoConnection { kind: &'a str } = "rust.alerts.noConnection" =>
        pt: "sem conexão ({kind})",
        en: "no connection ({kind})",
        es: "sin conexión ({kind})";
    AlertsConnectFailed = "rust.alerts.connectFailed" =>
        pt: "não consegui conectar",
        en: "Couldn't connect",
        es: "no pude conectar";
    AlertsUnknownSourceKind = "rust.alerts.unknownSourceKind" =>
        pt: "fonte de alerta desconhecida",
        en: "I don't know that alert source",
        es: "fuente de alertas desconocida";
    AlertsStreamElementsTimeout = "rust.alerts.streamElementsTimeout" =>
        pt: "o StreamElements não confirmou a tempo — tente de novo",
        en: "StreamElements didn't confirm in time — try again",
        es: "StreamElements no confirmó a tiempo; inténtalo de nuevo";
    AlertsProbeTimeout = "rust.alerts.probeTimeout" =>
        pt: "sem resposta a tempo — tente de novo",
        en: "No answer in time — try again",
        es: "sin respuesta a tiempo; inténtalo de nuevo";

    YoutubeKeyPasteFirst = "rust.youtubeKey.pasteFirst" =>
        pt: "cole a API key primeiro",
        en: "paste the API key first",
        es: "pega la API key primero";
    YoutubeKeyValid = "rust.youtubeKey.valid" =>
        pt: "chave válida",
        en: "key works",
        es: "clave válida";
    YoutubeKeyInvalid = "rust.youtubeKey.invalid" =>
        pt: "chave inválida — confira se copiou certo",
        en: "that key's wrong — check you copied all of it",
        es: "clave no válida; revisa que la hayas copiado completa";
    YoutubeKeyApiNotEnabled = "rust.youtubeKey.apiNotEnabled" =>
        pt: "ative a YouTube Data API v3 no projeto dessa chave",
        en: "turn on YouTube Data API v3 in that key's project",
        es: "habilita YouTube Data API v3 en el proyecto de esa clave";
    YoutubeKeyRestricted = "rust.youtubeKey.restricted" =>
        pt: "essa chave tem restrição de app/IP — libere pra uso geral",
        en: "that key is locked to an app or IP — open it up for general use",
        es: "esa clave está restringida a una app o IP; permite el uso general";
    YoutubeKeyValidQuotaMaxed = "rust.youtubeKey.validQuotaMaxed" =>
        pt: "chave válida (mas a cota do dia está no limite)",
        en: "key works (but today's quota is maxed out)",
        es: "clave válida (pero la cuota de hoy está al límite)";
    YoutubeKeyApiError { code: u16, msg: &'a str } = "rust.youtubeKey.apiError" =>
        pt: "YouTube {code}: {msg}",
        en: "YouTube {code}: {msg}",
        es: "YouTube {code}: {msg}";
    YoutubeKeyApiStatus { code: u16 } = "rust.youtubeKey.apiStatus" =>
        pt: "YouTube respondeu {code}",
        en: "YouTube answered {code}",
        es: "YouTube respondió {code}";
    YoutubeKeyNoConnection = "rust.youtubeKey.noConnection" =>
        pt: "sem conexão com o YouTube (rede/proxy?)",
        en: "No connection to YouTube — network or proxy?",
        es: "sin conexión con YouTube (¿red o proxy?)";

    AuthBrokerDown = "rust.auth.brokerDown" =>
        pt: "Não consegui falar com o serviço de login — sem internet?",
        en: "Couldn't reach the login service — no internet?",
        es: "No pude hablar con el servicio de inicio de sesión. ¿Sin internet?";
    AuthBrokerNotConfigured = "rust.auth.brokerNotConfigured" =>
        pt: "O serviço de login ainda não está configurado no servidor",
        en: "The login service isn't set up on the server yet",
        es: "El servicio de inicio de sesión todavía no está configurado en el servidor";
    AuthBrokerSessionExpired = "rust.auth.brokerSessionExpired" =>
        pt: "A sessão expirou — entre de novo",
        en: "Your session expired — sign in again",
        es: "La sesión venció: entra de nuevo";
    AuthBrokerRateLimited = "rust.auth.brokerRateLimited" =>
        pt: "Muitas tentativas seguidas — espere um pouco e tente de novo",
        en: "Too many attempts in a row — wait a bit and try again",
        es: "Muchos intentos seguidos: espera un poco e inténtalo de nuevo";
    AuthBrokerUnavailable = "rust.auth.brokerUnavailable" =>
        pt: "O login está fora do ar agora — tente de novo daqui a pouco",
        en: "Sign-in is down right now — try again in a bit",
        es: "El inicio de sesión no está disponible ahora: inténtalo de nuevo en un rato";
    AuthSetupApiMissing = "rust.auth.setupApiMissing" =>
        pt: "serviço de login não configurado (VITE_SETUP_API_URL vazio)",
        en: "login service isn't set up (VITE_SETUP_API_URL is empty)",
        es: "servicio de inicio de sesión sin configurar (VITE_SETUP_API_URL vacío)";
    AuthSetupApiNotHttps { base: &'a str } = "rust.auth.setupApiNotHttps" =>
        pt: "o serviço de login precisa ser HTTPS ({base})",
        en: "the login service has to be HTTPS ({base})",
        es: "el servicio de inicio de sesión tiene que ser HTTPS ({base})";
    AuthSetupApiUnreachable { base: &'a str } = "rust.auth.setupApiUnreachable" =>
        pt: "não consegui falar com o serviço de login em {base}",
        en: "Couldn't reach the login service at {base}",
        es: "no pude hablar con el servicio de inicio de sesión en {base}";
    AuthSetupApiStatus { base: &'a str, code: u16 } = "rust.auth.setupApiStatus" =>
        pt: "o serviço de login em {base} respondeu {code}",
        en: "the login service at {base} answered {code}",
        es: "el servicio de inicio de sesión en {base} respondió {code}";
    AuthSetupApiWrongService { base: &'a str } = "rust.auth.setupApiWrongService" =>
        pt: "{base} respondeu, mas não é a setup API da Corneta",
        en: "{base} answered, but that's not Corneta's setup API",
        es: "{base} respondió, pero no es la setup API de Corneta";
    AuthGoogleWrongClientType = "rust.auth.google.wrongClientType" =>
        pt: "credenciais recusadas — o cliente OAuth precisa ser do tipo \"TVs e dispositivos de entrada limitada\" e no mesmo projeto do Client Secret",
        en: "Google turned down those credentials — the OAuth client has to be the \"TVs and Limited Input devices\" type, in the same project as the Client Secret",
        es: "Google rechazó esas credenciales: el cliente OAuth tiene que ser del tipo \"TV y dispositivos de entrada limitada\" y estar en el mismo proyecto que el Client Secret";
    AuthGoogleNoConnection = "rust.auth.google.noConnection" =>
        pt: "sem conexão com o Google (rede/proxy?)",
        en: "No connection to Google — network or proxy?",
        es: "sin conexión con Google (¿red o proxy?)";
    AuthGoogleStatus { code: u16 } = "rust.auth.google.status" =>
        pt: "Google respondeu {code}",
        en: "Google answered {code}",
        es: "Google respondió {code}";
    AuthByokFillClientIdAndSecret = "rust.auth.byok.fillClientIdAndSecret" =>
        pt: "preencha o Client ID e o Client Secret",
        en: "fill in the Client ID and the Client Secret",
        es: "completa el Client ID y el Client Secret";
    AuthYoutubeOfficialUnavailableReason { reason: &'a str } = "rust.auth.youtube.officialUnavailableReason" =>
        pt: "Login oficial do YouTube indisponível: {reason}. Suas credenciais continuam salvas",
        en: "The official YouTube login isn't available: {reason}. Your credentials are still saved",
        es: "Inicio de sesión oficial de YouTube no disponible: {reason}. Tus credenciales siguen guardadas";
    AuthYoutubeOfficialNotEnabled = "rust.auth.youtube.officialNotEnabled" =>
        pt: "O login oficial do YouTube ainda não está habilitado no servidor. Suas credenciais continuam salvas",
        en: "The server hasn't switched on the official YouTube login yet. Your credentials are still saved",
        es: "El inicio de sesión oficial de YouTube todavía no está habilitado en el servidor. Tus credenciales siguen guardadas";
    AuthByokNoSavedCreds = "rust.auth.byok.noSavedCreds" =>
        pt: "não achei credenciais próprias salvas — cole o Client ID e o Secret",
        en: "Couldn't find any saved credentials of your own — paste the Client ID and the Secret",
        es: "no encontré credenciales propias guardadas: pega el Client ID y el Secret";
    AuthKickFillValidCreds = "rust.auth.kick.fillValidCreds" =>
        pt: "preencha credenciais válidas da Kick",
        en: "fill in valid Kick credentials",
        es: "completa credenciales válidas de Kick";
    AuthKickOfficialUnavailableReason { reason: &'a str } = "rust.auth.kick.officialUnavailableReason" =>
        pt: "Login oficial da Kick indisponível: {reason}. Suas credenciais continuam salvas",
        en: "The official Kick login isn't available: {reason}. Your credentials are still saved",
        es: "Inicio de sesión oficial de Kick no disponible: {reason}. Tus credenciales siguen guardadas";
    AuthKickOfficialNotEnabled = "rust.auth.kick.officialNotEnabled" =>
        pt: "O login oficial da Kick ainda não está habilitado no servidor. Suas credenciais continuam salvas",
        en: "The server hasn't switched on the official Kick login yet. Your credentials are still saved",
        es: "El inicio de sesión oficial de Kick todavía no está habilitado en el servidor. Tus credenciales siguen guardadas";
    AuthTwitchMissingClientId = "rust.auth.twitch.missingClientId" =>
        pt: "Falta VITE_TWITCH_CLIENT_ID no .env",
        en: "VITE_TWITCH_CLIENT_ID is missing from .env",
        es: "Falta VITE_TWITCH_CLIENT_ID en .env";
    AuthStartFailed = "rust.auth.startFailed" =>
        pt: "Não consegui iniciar o login",
        en: "Couldn't start the login",
        es: "No pude empezar el inicio de sesión";
    AuthTwitchBadResponse = "rust.auth.twitch.badResponse" =>
        pt: "Resposta inválida da Twitch",
        en: "Twitch sent back something I couldn't read",
        es: "Respuesta no válida de Twitch";
    AuthCodeExpired = "rust.auth.codeExpired" =>
        pt: "Código expirou — tente de novo",
        en: "That code expired — try again",
        es: "El código venció: inténtalo de nuevo";
    AuthYoutubeServerNotEnabled = "rust.auth.youtube.serverNotEnabled" =>
        pt: "o servidor ainda não habilitou o YouTube oficial",
        en: "the server hasn't switched on the official YouTube login yet",
        es: "el servidor todavía no habilitó el inicio de sesión oficial de YouTube";
    AuthOfficialUnavailable { reason: &'a str } = "rust.auth.officialUnavailable" =>
        pt: "Login oficial indisponível ({reason}). Use credenciais próprias nas opções avançadas",
        en: "Official login isn't available ({reason}). Use your own credentials under advanced options",
        es: "Inicio de sesión oficial no disponible ({reason}). Usa credenciales propias en las opciones avanzadas";
    AuthGoogleBadResponse = "rust.auth.google.badResponse" =>
        pt: "Resposta inválida do Google",
        en: "Google sent back something I couldn't read",
        es: "Respuesta no válida de Google";
    AuthYoutubeOfficialNotConfigured = "rust.auth.youtube.officialNotConfigured" =>
        pt: "Login oficial do YouTube não configurado",
        en: "The official YouTube login isn't set up",
        es: "Inicio de sesión oficial de YouTube sin configurar";
    AuthYoutubeCallbackOpenFailed = "rust.auth.youtube.callbackOpenFailed" =>
        pt: "Não consegui abrir a porta local pro login do YouTube",
        en: "Couldn't open the local port for the YouTube login",
        es: "No pude abrir el puerto local para el inicio de sesión de YouTube";
    AuthYoutubeCallbackPrepFailed = "rust.auth.youtube.callbackPrepFailed" =>
        pt: "Não consegui preparar a porta local pro login do YouTube",
        en: "Couldn't set up the local port for the YouTube login",
        es: "No pude preparar el puerto local para el inicio de sesión de YouTube";
    AuthGoogleWrongDesktopClient = "rust.auth.google.wrongDesktopClient" =>
        pt: "O Client ID do Google precisa ser do tipo Aplicativo para computador",
        en: "That Google Client ID has to be the Desktop app type",
        es: "El Client ID de Google tiene que ser del tipo Aplicación de escritorio";
    AuthGoogleNoRefreshableSession = "rust.auth.google.noRefreshableSession" =>
        pt: "O Google não retornou uma sessão renovável",
        en: "Google didn't send back a session I can renew",
        es: "Google no devolvió una sesión renovable";
    AuthTwitchTokenInvalid = "rust.auth.twitch.tokenInvalid" =>
        pt: "token da Twitch inválido",
        en: "that Twitch token isn't valid",
        es: "token de Twitch no válido";
    AuthTwitchApiError { c: u16, body: &'a str } = "rust.auth.twitch.apiError" =>
        pt: "Twitch {c}: {body}",
        en: "Twitch {c}: {body}",
        es: "Twitch {c}: {body}";
    AuthTwitchTransportError { e: &'a str } = "rust.auth.twitch.transportError" =>
        pt: "Twitch: {e}",
        en: "Twitch: {e}",
        es: "Twitch: {e}";
    AuthKickServerNotEnabled = "rust.auth.kick.serverNotEnabled" =>
        pt: "o servidor ainda não habilitou a Kick oficial",
        en: "the server hasn't switched on the official Kick login yet",
        es: "el servidor todavía no habilitó el inicio de sesión oficial de Kick";
    AuthPortBusy { port: u16 } = "rust.auth.portBusy" =>
        pt: "Porta {port} ocupada",
        en: "Port {port} is taken",
        es: "Puerto {port} ocupado";
    AuthCallbackPageOk = "rust.auth.callbackPage.ok" =>
        pt: "Pronto! Pode fechar esta aba e voltar pra Corneta.",
        en: "Done! You can close this tab and head back to Corneta.",
        es: "¡Listo! Puedes cerrar esta pestaña y volver a Corneta.";
    AuthCallbackPageError = "rust.auth.callbackPage.error" =>
        pt: "Não consegui concluir o login. Volte pra Corneta e tente de novo.",
        en: "Couldn't finish the login. Head back to Corneta and try again.",
        es: "No pude completar el inicio de sesión. Vuelve a Corneta e inténtalo de nuevo.";
    AuthCallbackPageWaiting = "rust.auth.callbackPage.waiting" =>
        pt: "Corneta — aguardando a conclusão do login…",
        en: "Corneta — waiting for the login to finish…",
        es: "Corneta — esperando a que termine el inicio de sesión…";
    AuthLoginExpired { provider: &'a str } = "rust.auth.loginExpired" =>
        pt: "Login do {provider} expirou (5 min)",
        en: "The {provider} login expired (5 min)",
        es: "El inicio de sesión de {provider} venció (5 min)";
    AuthAuthorizationDenied { provider: &'a str, err: &'a str } = "rust.auth.authorizationDenied" =>
        pt: "{provider} não me deixou entrar ({err}) — tente de novo",
        en: "{provider} didn't let me in ({err}) — try again",
        es: "{provider} no me dejó entrar ({err}): inténtalo de nuevo";
    AuthKickBrokerNotConfigured = "rust.auth.kick.brokerNotConfigured" =>
        pt: "Serviço de login da Kick não configurado",
        en: "Kick's login service isn't set up",
        es: "Servicio de inicio de sesión de Kick sin configurar";
    AuthKickLoginFailed = "rust.auth.kick.loginFailed" =>
        pt: "Não consegui concluir o login da Kick",
        en: "Couldn't finish the Kick login",
        es: "No pude completar el inicio de sesión de Kick";
    AuthKickLoginRefused { status: u16 } = "rust.auth.kick.loginRefused" =>
        pt: "Kick recusou o login ({status})",
        en: "Kick turned down the login ({status})",
        es: "Kick rechazó el inicio de sesión ({status})";
    AuthKickEmptyToken = "rust.auth.kick.emptyToken" =>
        pt: "Kick: token vazio",
        en: "Kick: empty token",
        es: "Kick: token vacío";
    AuthKickNoRefreshableSession = "rust.auth.kick.noRefreshableSession" =>
        pt: "Kick não retornou uma sessão renovável",
        en: "Kick didn't send back a session I can renew",
        es: "Kick no devolvió una sesión renovable";
    AuthKickSignInFirst = "rust.auth.kick.signInFirst" =>
        pt: "entre na Kick primeiro",
        en: "sign in to Kick first",
        es: "entra en Kick primero";
    AuthKickSessionExpired = "rust.auth.kick.sessionExpired" =>
        pt: "Kick: sessão expirou, entre de novo",
        en: "Kick: your session expired — sign in again",
        es: "Kick: la sesión venció, entra de nuevo";
    AuthKickApiError { c: u16, body: &'a str } = "rust.auth.kick.apiError" =>
        pt: "Kick {c}: {body}",
        en: "Kick {c}: {body}",
        es: "Kick {c}: {body}";
    AuthKickTransportError { e: &'a str } = "rust.auth.kick.transportError" =>
        pt: "Kick: {e}",
        en: "Kick: {e}",
        es: "Kick: {e}";
    AuthKickStillFailingAfterRefresh = "rust.auth.kick.stillFailingAfterRefresh" =>
        pt: "Kick: falha após renovar a sessão",
        en: "Kick: still failing after renewing the session",
        es: "Kick: sigue fallando después de renovar la sesión";
    AuthKickChannelHasNoName = "rust.auth.kick.channelHasNoName" =>
        pt: "Kick: canal sem nome",
        en: "Kick: the channel has no name",
        es: "Kick: canal sin nombre";
    AuthKickBadResponse = "rust.auth.kick.badResponse" =>
        pt: "Kick: resposta inválida",
        en: "Kick: I couldn't read that answer",
        es: "Kick: respuesta no válida";
    AuthKickChannelNotFound = "rust.auth.kick.channelNotFound" =>
        pt: "Kick: canal não encontrado",
        en: "Kick: channel not found",
        es: "Kick: canal no encontrado";
    AuthYoutubeBadResponse = "rust.auth.youtube.badResponse" =>
        pt: "YouTube: resposta inválida",
        en: "YouTube: I couldn't read that answer",
        es: "YouTube: respuesta no válida";
    YoutubeRecoveryVaultFailed = "rust.youtubeRecovery.vaultFailed" =>
        pt: "Não consegui salvar ou consultar a recuperação da live no cofre. O YouTube automático não vai continuar; confira o YouTube Studio e tente novamente.",
        en: "I couldn't save or read stream recovery in the vault. YouTube autopilot will not continue; check YouTube Studio and try again.",
        es: "No pude guardar ni consultar en la bóveda la recuperación del stream. YouTube automático no va a continuar; revisa YouTube Studio e inténtalo de nuevo.";
    YoutubeRecoveryPending = "rust.youtubeRecovery.pending" =>
        pt: "Ainda há uma transmissão do YouTube pendente. Espere um pouco e tente de novo; se continuar, use Recuperar YouTube em Chat > Contas.",
        en: "A YouTube broadcast is still pending. Wait a moment and try again; if that doesn't help, use Recover YouTube in Chat > Accounts.",
        es: "Todavía hay una transmisión de YouTube pendiente. Espera un momento e inténtalo de nuevo; si sigue igual, usa Recuperar YouTube en Chat > Cuenta.";
    YoutubeCreationUnknown = "rust.youtubeRecovery.creationUnknown" =>
        pt: "O YouTube não confirmou se criou a transmissão. Confira e encerre qualquer live pendente no YouTube Studio; depois use Recuperar YouTube em Chat > Contas.",
        en: "YouTube didn't confirm whether it created the broadcast. Check and end any pending stream in YouTube Studio, then use Recover YouTube in Chat > Accounts.",
        es: "YouTube no confirmó si creó la transmisión. Revisa y termina cualquier stream pendiente en YouTube Studio; después usa Recuperar YouTube en Chat > Cuenta.";
    YoutubeCreationCancelled = "rust.youtubeRecovery.cancelled" =>
        pt: "A criação automática no YouTube foi cancelada.",
        en: "Automatic YouTube broadcast creation was cancelled.",
        es: "Se canceló la creación automática en YouTube.";

    InstagramLoginUnavailable = "rust.instagram.loginUnavailable" =>
        pt: "O login do Instagram ainda não está disponível. Por enquanto, use a chave.",
        en: "Instagram login isn't available yet. Use the stream key for now.",
        es: "El inicio de sesión de Instagram todavía no está disponible. Por ahora, usa la clave.";
    InstagramLoginFailed = "rust.instagram.loginFailed" =>
        pt: "Não consegui concluir o login do Instagram. Tente de novo.",
        en: "Couldn't finish the Instagram login. Try again.",
        es: "No pude completar el inicio de sesión de Instagram. Inténtalo de nuevo.";
    InstagramNoAccount = "rust.instagram.noAccount" =>
        pt: "Não achei uma conta profissional do Instagram ligada a uma Página do Facebook. Ligue as duas e entre de novo.",
        en: "Couldn't find a professional Instagram account linked to a Facebook Page. Link them and sign in again.",
        es: "No encontré una cuenta profesional de Instagram vinculada a una página de Facebook. Vincúlalas y entra de nuevo.";
    InstagramManyAccounts { count: usize } = "rust.instagram.manyAccounts" =>
        pt: "Você marcou {count} contas. Entre de novo e marque só a da live.",
        en: "You picked {count} accounts. Sign in again and pick only the one that goes live.",
        es: "Marcaste {count} cuentas. Entra de nuevo y marca solo la del stream.";
    InstagramUnreachable = "rust.instagram.unreachable" =>
        pt: "Não consegui falar com o Instagram. Confira a internet e tente de novo.",
        en: "Couldn't reach Instagram. Check your connection and try again.",
        es: "No pude hablar con Instagram. Revisa tu internet e inténtalo de nuevo.";
    InstagramSignInAgain = "rust.instagram.signInAgain" =>
        pt: "Entre no Instagram de novo.",
        en: "Sign in to Instagram again.",
        es: "Entra en Instagram de nuevo.";
    InstagramPermissionMissing = "rust.instagram.permissionMissing" =>
        pt: "Faltou permissão no Instagram. Desconecte a conta e conecte de novo.",
        en: "Instagram is missing a permission. Disconnect the account and connect it again.",
        es: "Faltó un permiso en Instagram. Desconecta la cuenta y conéctala de nuevo.";
    InstagramNotEligible = "rust.instagram.notEligible" =>
        pt: "O Instagram não deixa essa conta abrir live. Confira em Status da conta, no app.",
        en: "Instagram won't let this account go live. Check Account Status in the app.",
        es: "Instagram no deja que esta cuenta transmita en vivo. Revisa Estado de la cuenta, en la app.";
    InstagramRateLimited = "rust.instagram.rateLimited" =>
        pt: "O Instagram pediu pra esperar. Tente de novo daqui a pouco.",
        en: "Instagram asked for a break. Try again in a moment.",
        es: "Instagram pidió esperar. Inténtalo de nuevo en un rato.";
    InstagramRefused { status: u16 } = "rust.instagram.refused" =>
        pt: "O Instagram recusou a live ({status}).",
        en: "Instagram turned down the live ({status}).",
        es: "Instagram rechazó el stream ({status}).";
    InstagramEnded = "rust.instagram.ended" =>
        pt: "O Instagram encerrou a live. Lá, cada uma costuma durar até 1 hora.",
        en: "Instagram ended the live. Each one there usually lasts up to 1 hour.",
        es: "Instagram terminó el stream. Ahí, cada uno suele durar hasta 1 hora.";
    NotifyInstagramOpenFailedTitle = "rust.notify.instagramOpenFailed.title" =>
        pt: "O Instagram ficou de fora",
        en: "Instagram was left out",
        es: "Instagram quedó fuera";
    NotifyInstagramCleanupFailedTitle = "rust.notify.instagramCleanupFailed.title" =>
        pt: "Confira sua live no Instagram",
        en: "Check your Instagram live",
        es: "Revisa tu stream en Instagram";
    NotifyInstagramCleanupFailedBody = "rust.notify.instagramCleanupFailed.body" =>
        pt: "Não consegui encerrar a live. Encerre pelo app do Instagram.",
        en: "Couldn't end the live. End it in the Instagram app.",
        es: "No pude terminar el stream. Termínalo desde la app de Instagram.";

    ModeratePlatformUnsupported = "rust.moderate.platformUnsupported" =>
        pt: "ainda não sei moderar nessa plataforma",
        en: "I can't moderate on that platform yet",
        es: "todavía no sé moderar en esa plataforma";
    ModerateTwitchSignInFirst = "rust.moderate.twitch.signInFirst" =>
        pt: "entre na Twitch pra moderar",
        en: "sign in to Twitch to moderate",
        es: "entra en Twitch para moderar";
    ModerateTwitchChannelNotFound = "rust.moderate.twitch.channelNotFound" =>
        pt: "canal não encontrado",
        en: "channel not found",
        es: "canal no encontrado";
    ModerateNoMessageId = "rust.moderate.noMessageId" =>
        pt: "sem id da mensagem",
        en: "no message id",
        es: "mensaje sin id";
    ModerateNoUser = "rust.moderate.noUser" =>
        pt: "sem o nome de quem mandou",
        en: "no username",
        es: "falta el nombre de quien lo envió";
    ModerateUserNotFound = "rust.moderate.userNotFound" =>
        pt: "não achei essa pessoa na Twitch",
        en: "couldn't find that person on Twitch",
        es: "no encontré a esa persona en Twitch";
    ModerateInvalidAction = "rust.moderate.invalidAction" =>
        pt: "ação inválida",
        en: "I don't know that action",
        es: "acción no válida";
    ModerateYoutubeSignInFirst = "rust.moderate.youtube.signInFirst" =>
        pt: "entre no YouTube pra moderar",
        en: "sign in to YouTube to moderate",
        es: "entra en YouTube para moderar";
    ModerateNoAuthorId = "rust.moderate.noAuthorId" =>
        pt: "essa mensagem chegou sem o ID de quem mandou; dá pra apagar, mas timeout e ban só pelo site",
        en: "this message arrived without the sender's ID; you can delete it, but timeouts and bans need the website",
        es: "este mensaje llegó sin el ID de quien lo envió; se puede borrar, pero el timeout y el baneo solo desde el sitio";
    ModerateKickReconnect = "rust.moderate.kick.reconnect" =>
        pt: "reconecte a Kick pra liberar timeout e ban",
        en: "reconnect Kick to allow timeouts and bans",
        es: "reconecta Kick para poder dar timeout y banear";

    StreamInfoEmptyTitle = "rust.streamInfo.emptyTitle" =>
        pt: "digite um título",
        en: "type a title",
        es: "escribe un título";
    StreamInfoNoPlatformSignedIn = "rust.streamInfo.noPlatformSignedIn" =>
        pt: "entre em alguma plataforma primeiro (aba Conta)",
        en: "sign in to a platform first (Account tab)",
        es: "entra primero en alguna plataforma (pestaña Cuenta)";
    StreamInfoTwitchSignIn = "rust.streamInfo.twitch.signIn" =>
        pt: "entre na Twitch",
        en: "sign in to Twitch",
        es: "entra en Twitch";
    StreamInfoCategoryNotFound { category: &'a str } = "rust.streamInfo.categoryNotFound" =>
        pt: "categoria \"{category}\" não encontrada",
        en: "couldn't find the category \"{category}\"",
        es: "categoría \"{category}\" no encontrada";
    StreamInfoTwitchMissingScope = "rust.streamInfo.twitch.missingScope" =>
        pt: "entre de novo na Twitch (faltou a permissão de editar a live)",
        en: "sign in to Twitch again (the permission to edit the stream is missing)",
        es: "entra de nuevo en Twitch (faltó el permiso para editar el stream)";
    StreamInfoYoutubeSignIn = "rust.streamInfo.youtube.signIn" =>
        pt: "entre no YouTube",
        en: "sign in to YouTube",
        es: "entra en YouTube";
    StreamInfoYoutubeNoActiveBroadcast = "rust.streamInfo.youtube.noActiveBroadcast" =>
        pt: "nenhuma transmissão ativa no YouTube agora",
        en: "no stream running on YouTube right now",
        es: "ninguna transmisión activa en YouTube ahora";
    StreamInfoYoutubeVideoNotFound = "rust.streamInfo.youtube.videoNotFound" =>
        pt: "YouTube: vídeo da live não encontrado",
        en: "YouTube: couldn't find the stream's video",
        es: "YouTube: no encontré el video del stream";
    StreamInfoYoutubeTitleTruncated = "rust.streamInfo.youtube.titleTruncated" =>
        pt: "título cortado em 100 (limite do YouTube)",
        en: "title cut at 100 characters (YouTube's limit)",
        es: "título cortado en 100 caracteres (límite de YouTube)";
    StreamInfoKickMissingScope = "rust.streamInfo.kick.missingScope" =>
        pt: "entre de novo na Kick (faltou a permissão channel:write)",
        en: "sign in to Kick again (the channel:write permission is missing)",
        es: "entra de nuevo en Kick (faltó el permiso channel:write)";
    StreamInfoInstagramMidLive = "rust.streamInfo.instagram.midLive" =>
        pt: "o Instagram não troca o título no meio da live",
        en: "Instagram doesn't change the title mid-stream",
        es: "Instagram no cambia el título en pleno stream";
    StreamInfoTagsRefused = "rust.streamInfo.tagsRefused" =>
        pt: "uma das tags não foi aceita",
        en: "one of the tags was refused",
        es: "no se aceptó una de las etiquetas";
    StreamInfoCoverFailed { reason: &'a str } = "rust.streamInfo.coverFailed" =>
        pt: "a capa não foi ({reason})",
        en: "the cover didn't go through ({reason})",
        es: "la miniatura no se envió ({reason})";
    StreamInfoYoutubeCoverRefused = "rust.streamInfo.youtube.coverRefused" =>
        pt: "o YouTube só aceita capa de canal com telefone verificado",
        en: "YouTube only takes covers from channels with a verified phone number",
        es: "YouTube solo acepta miniaturas de canales con el teléfono verificado";
    StreamCoverFilter = "rust.streamCover.filter" =>
        pt: "Imagem",
        en: "Image",
        es: "Imagen";
    StreamCoverUnreadable = "rust.streamCover.unreadable" =>
        pt: "Não consegui abrir essa imagem. Tente um JPG ou PNG.",
        en: "I couldn't open that picture. Try a JPG or PNG.",
        es: "No pude abrir esa imagen. Prueba con un JPG o PNG.";
    NotifyYoutubeCoverFailedTitle = "rust.notify.youtubeCoverFailed.title" =>
        pt: "A capa não foi pro YouTube",
        en: "The cover didn't reach YouTube",
        es: "La miniatura no llegó a YouTube";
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
    fn translations_do_not_contain_portuguese_diacritics() {
        const DIACRITICS: &str = "áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ";
        for m in all_samples() {
            let pt = m.text(Locale::PtBr);
            let en = m.text(Locale::En);
            assert!(!pt.trim().is_empty(), "{} has no Portuguese text", m.key());
            let es = m.text(Locale::Es);
            assert!(!en.trim().is_empty(), "{} has no English text", m.key());
            assert!(!es.trim().is_empty(), "{} has no Spanish text", m.key());
            assert!(
                pt == es || !es.chars().any(|c| "ãõçâêôàÃÕÇÂÊÔÀ".contains(c)),
                "{}: Spanish text contains Portuguese diacritics: {es}",
                m.key()
            );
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
    fn interpolation_preserves_values_in_every_locale() {
        let m = Msg::NotifyTargetErrorBody {
            name: "Twitch",
            msg: "sem conexão",
        };
        for locale in Locale::ALL {
            assert_eq!(m.text(locale), "Twitch: sem conexão");
        }

        let m = Msg::TrayTooltipLive { n: 3 };
        assert_eq!(m.text(Locale::PtBr), "Corneta · no ar (3)");
        assert_eq!(m.text(Locale::En), "Corneta · live (3)");
        assert_eq!(m.text(Locale::Es), "Corneta · al aire (3)");
    }

    #[test]
    fn locale_resolution_matches_the_frontend() {
        assert_eq!(resolve("en"), Locale::En);
        assert_eq!(resolve("pt-BR"), Locale::PtBr);
        assert_eq!(resolve("es"), Locale::Es);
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
        assert_eq!(match_tag("es-ES"), Some(Locale::Es));
        assert_eq!(match_tag("es_MX.UTF-8"), Some(Locale::Es));
        assert_eq!(match_tag("fr-FR"), None);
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
        active.set(Locale::Es);
        assert_eq!(active.get(), Locale::Es);
        assert_eq!(active.generation.load(Ordering::Relaxed), 2);
        active.set(Locale::PtBr);
        assert_eq!(active.get(), Locale::PtBr);
        assert_eq!(active.generation.load(Ordering::Relaxed), 3);
    }
}
