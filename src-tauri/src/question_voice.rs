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
    if !(44..=4_194_304).contains(&size) {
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
        || !matches!(locale.as_str(), "pt-BR" | "en")
    {
        return Err("invalid-question");
    }
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || synthesize(&text, &locale))
            .await
            .map_err(|_| "speech-worker")?
            .map(tauri::ipc::Response::new)
    }
    #[cfg(not(windows))]
    Err("voice-unavailable")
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
