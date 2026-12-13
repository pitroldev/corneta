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
    #[ignore = "Requires an installed Portuguese Windows voice"]
    fn installed_voice_returns_wave_audio() {
        let bytes = synthesize("Falta quanto tempo?", "pt-BR").unwrap();
        assert_eq!(&bytes[0..4], b"RIFF");
        assert_eq!(&bytes[8..12], b"WAVE");
    }
}
