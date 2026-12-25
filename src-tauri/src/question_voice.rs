const WAV_SIZE: std::ops::RangeInclusive<u64> = 44..=4_194_304;

fn valid_question(text: &str) -> bool {
    !text.trim().is_empty() && text.chars().count() <= 240 && !text.contains(char::is_control)
}

#[cfg(windows)]
fn synthesize(text: &str, locale: &str) -> Result<Vec<u8>, &'static str> {
    use windows::core::HSTRING;
    use windows::Media::SpeechSynthesis::SpeechSynthesizer;
    use windows::Storage::Streams::DataReader;

    let speaker = SpeechSynthesizer::new().map_err(|_| "voice-unavailable")?;
    let voices = SpeechSynthesizer::AllVoices().map_err(|_| "voice-unavailable")?;
    let language = locale.split('-').next().unwrap_or_default();
    let mut selected = None;
    for voice in voices {
        let Ok(tag) = voice.Language() else { continue };
        let tag = tag.to_string_lossy();
        if tag.eq_ignore_ascii_case(locale) {
            selected = Some(voice);
            break;
        }
        if selected.is_none() && tag.split('-').next() == Some(language) {
            selected = Some(voice);
        }
    }
    let voice = selected.ok_or("voice-unavailable")?;
    speaker.SetVoice(&voice).map_err(|_| "voice-unavailable")?;
    let stream = speaker
        .SynthesizeTextToStreamAsync(&HSTRING::from(text))
        .and_then(|op| op.join())
        .map_err(|_| "speech-failed")?;
    let size = stream.Size().map_err(|_| "speech-failed")?;
    if !WAV_SIZE.contains(&size) {
        return Err("speech-size");
    }
    let reader = stream
        .GetInputStreamAt(0)
        .and_then(|input| DataReader::CreateDataReader(&input))
        .map_err(|_| "speech-failed")?;
    let count = reader
        .LoadAsync(size as u32)
        .and_then(|op| op.join())
        .map_err(|_| "speech-failed")?;
    if u64::from(count) != size {
        return Err("speech-truncated");
    }
    let mut wav = vec![0; count as usize];
    reader.ReadBytes(&mut wav).map_err(|_| "speech-failed")?;
    Ok(wav)
}

#[cfg(target_os = "macos")]
fn synthesize(text: &str, locale: &str) -> Result<Vec<u8>, &'static str> {
    let say = || {
        let mut say = std::process::Command::new("/usr/bin/say");
        // Finder opens apps without a locale, and accents would be misread.
        say.env("LC_ALL", "en_US.UTF-8");
        say
    };
    let voices = say()
        .args(["-v", "?"])
        .output()
        .map_err(|_| "voice-unavailable")?;
    let voices = String::from_utf8_lossy(&voices.stdout);
    let voice = mac_voice(&voices, locale).ok_or("voice-unavailable")?;
    let mut program = say();
    program.args(["-v", voice, "-f", "-"]);
    program.args(["--file-format=WAVE", "--data-format=LEI16@22050", "-o"]);
    record(program, text)
}

/// The list starts with novelty voices such as bells, so look for the standard voice of the
/// language first. Its better versions come after it.
#[cfg(any(target_os = "macos", test))]
fn mac_voice<'a>(list: &'a str, locale: &str) -> Option<&'a str> {
    let (region, standard) = match locale {
        "en" => ("en_US", "Samantha"),
        "es" => ("es_MX", "Paulina"),
        _ => ("pt_BR", "Luciana"),
    };
    let voices = || {
        list.lines().filter_map(|line| {
            let (voice, _sample) = line.split_once('#')?;
            let (name, region) = voice.trim_end().rsplit_once(char::is_whitespace)?;
            Some((name.trim(), region))
        })
    };
    voices()
        .rfind(|(name, tag)| *tag == region && name.starts_with(standard))
        .or_else(|| voices().find(|(_, tag)| *tag == region))
        .or_else(|| voices().find(|(_, tag)| tag.get(..3) == region.get(..3)))
        .map(|(name, _)| name)
}

#[cfg(target_os = "linux")]
fn synthesize(text: &str, locale: &str) -> Result<Vec<u8>, &'static str> {
    let voice = match locale {
        "en" => "en-us",
        "es" => "es",
        _ => "pt-br",
    };
    for name in ["espeak-ng", "espeak"] {
        let mut program = std::process::Command::new(name);
        program.args(["-v", voice, "--stdin", "-w"]);
        crate::linux_desktop::restore_environment(&mut program);
        match record(program, text) {
            Err("voice-unavailable") => {}
            result => return result,
        }
    }
    Err("voice-unavailable")
}

/// Runs a program that speaks its input into the WAV file named by its last argument.
#[cfg(not(windows))]
fn record(mut program: std::process::Command, text: &str) -> Result<Vec<u8>, &'static str> {
    use std::io::Write;
    use std::process::Stdio;
    use std::time::{Duration, Instant};

    let directory = tempfile::tempdir().map_err(|_| "speech-failed")?;
    let wav = directory.path().join("question.wav");
    let mut child = program
        .arg(&wav)
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "voice-unavailable")?;
    // The page stops waiting after 15 seconds.
    let deadline = Instant::now() + Duration::from_secs(12);
    // Speech programs obey commands between double brackets, and anyone in the chat could write one.
    let text = text.replace(['[', ']'], " ");
    // A question fits in the pipe, so this does not wait for the program.
    let sent = child
        .stdin
        .take()
        .is_some_and(|mut input| input.write_all(text.as_bytes()).is_ok());
    let spoken = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status.success(),
            Ok(None) if sent && Instant::now() < deadline => {
                std::thread::sleep(Duration::from_millis(10));
            }
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                break false;
            }
        }
    };
    if !spoken {
        return Err("speech-failed");
    }
    let size = wav.metadata().map_err(|_| "speech-failed")?.len();
    if !WAV_SIZE.contains(&size) {
        return Err("speech-size");
    }
    std::fs::read(&wav).map_err(|_| "speech-failed")
}

/// The main page plays the questions, also while its window is minimized or in the tray.
#[tauri::command]
pub fn set_question_listening(window: tauri::WebviewWindow, on: bool) {
    if window.label() == "main" {
        crate::page_visibility::keep_visible(&window, on);
    }
}

#[tauri::command]
pub async fn read_question(
    window: tauri::Window,
    text: String,
    locale: String,
) -> Result<tauri::ipc::Response, &'static str> {
    if window.label() != "main"
        || !valid_question(&text)
        || !matches!(locale.as_str(), "pt-BR" | "en" | "es")
    {
        return Err("invalid-question");
    }
    tauri::async_runtime::spawn_blocking(move || synthesize(&text, &locale))
        .await
        .map_err(|_| "speech-worker")?
        .map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounds_plain_text_input() {
        assert!(!valid_question(" "));
        assert!(!valid_question("line\nbreak"));
        assert!(valid_question(&"á".repeat(240)));
        assert!(!valid_question(&"x".repeat(241)));
    }

    #[test]
    fn picks_the_standard_mac_voice_in_its_best_version() {
        let voices = [
            "Albert              en_US    # Hello! My name is Albert.",
            "Daniel              en_GB    # Hello! My name is Daniel.",
            "Eddy (Português (Brasil)) pt_BR    # Olá! Meu nome é Eddy.",
            "Joana               pt_PT    # Olá! Chamo-me Joana.",
            "Luciana             pt_BR    # Olá! Meu nome é Luciana.",
            "Luciana (Enhanced)  pt_BR    # Olá! Meu nome é Luciana.",
            "Mónica              es_ES    # ¡Hola! Me llamo Mónica.",
            "Paulina             es_MX    # ¡Hola! Me llamo Paulina.",
            "Samantha            en_US    # Hello! My name is Samantha.",
        ];
        for (installed, portuguese, english, spanish) in [
            (
                &voices[..],
                Some("Luciana (Enhanced)"),
                Some("Samantha"),
                Some("Paulina"),
            ),
            (
                &voices[..4],
                Some("Eddy (Português (Brasil))"),
                Some("Albert"),
                None,
            ),
            (&voices[3..4], Some("Joana"), None, None),
            (&voices[1..2], None, Some("Daniel"), None),
            (&voices[6..7], None, None, Some("Mónica")),
            (&[][..], None, None, None),
        ] {
            let list = installed.join("\n");
            assert_eq!(mac_voice(&list, "pt-BR"), portuguese);
            assert_eq!(mac_voice(&list, "en"), english);
            assert_eq!(mac_voice(&list, "es"), spanish);
        }
    }

    #[cfg(not(windows))]
    #[test]
    #[ignore = "Exercises the speech program installed on the host"]
    fn speaks_the_question_and_nothing_else() {
        let seconds = |text: &str, locale: &str| {
            let wav = synthesize(text, locale)
                .unwrap_or_else(|error| panic!("Synthesis failed for {locale}: {error}"));
            assert_eq!(&wav[0..4], b"RIFF");
            assert_eq!(&wav[8..12], b"WAVE");
            wav.len() as f64 / 44_100.0
        };
        for (locale, text) in [
            ("pt-BR", "Falta quanto tempo?"),
            ("en", "How much time is left?"),
            ("es", "¿Cuánto tiempo falta?"),
        ] {
            assert!((0.5..5.0).contains(&seconds(text, locale)), "{locale}");
        }
        // In the wrong encoding, each accent turns into two symbols read by name.
        let plain = seconds("Voces tem maca, limao e cafe?", "pt-BR");
        let accents = seconds("Vocês têm maçã, limão e café?", "pt-BR");
        assert!(accents < 1.5 * plain, "{accents} {plain}");
        for command in ["[[slnc 9000]] Oi?", "[[rate 5]] Oi?"] {
            assert!(seconds(command, "pt-BR") < 6.0, "{command}");
        }
    }

    #[cfg(not(windows))]
    #[test]
    fn a_speech_program_that_fails_or_is_missing_gives_no_audio() {
        let shell = |script: &str| {
            let mut program = std::process::Command::new("/bin/sh");
            program.args(["-c", script]);
            program
        };
        let missing = std::process::Command::new("corneta-no-such-voice");
        for (program, error) in [
            (missing, "voice-unavailable"),
            (shell("printf %44s > \"$0\"; exit 1"), "speech-failed"),
            (shell("exit 0"), "speech-failed"),
            (shell("cat > \"$0\""), "speech-size"),
        ] {
            assert_eq!(record(program, "Oi?").unwrap_err(), error);
        }
        let heard = record(
            shell("printf %44s > \"$0\"; cat >> \"$0\""),
            "[[rate 5]] Oi?",
        );
        assert_eq!(heard.unwrap()[44..], *b"  rate 5   Oi?");
    }

    #[cfg(windows)]
    #[test]
    #[ignore = "Exercises the Windows speech components installed on the host"]
    fn synthesis_matches_installed_windows_voices() {
        use windows::Media::SpeechSynthesis::SpeechSynthesizer;
        use windows::Win32::Foundation::REGDB_E_CLASSNOTREG;

        let languages: Vec<_> = match SpeechSynthesizer::AllVoices() {
            Ok(voices) => voices
                .into_iter()
                .map(|voice| voice.Language().expect("Voice language").to_string_lossy())
                .collect(),
            Err(error) if error.code() == REGDB_E_CLASSNOTREG => Vec::new(),
            Err(error) => panic!("Cannot enumerate Windows voices: {error}"),
        };
        for (locale, language, text) in [
            ("pt-BR", "pt", "Falta quanto tempo?"),
            ("en", "en", "How much time is left?"),
            ("es", "es", "¿Cuánto tiempo falta?"),
        ] {
            let result = synthesize(text, locale);
            if languages
                .iter()
                .any(|tag| tag.split('-').next() == Some(language))
            {
                let bytes =
                    result.unwrap_or_else(|error| panic!("Synthesis failed for {locale}: {error}"));
                assert_eq!(&bytes[0..4], b"RIFF");
                assert_eq!(&bytes[8..12], b"WAVE");
                assert!(bytes.len() > 44);
            } else {
                assert_eq!(result.unwrap_err(), "voice-unavailable", "{locale}");
            }
        }
        assert_eq!(synthesize("Test", "zxx").unwrap_err(), "voice-unavailable");
    }
}
