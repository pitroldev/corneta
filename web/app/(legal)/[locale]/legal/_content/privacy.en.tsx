import Link from "next/link";
import { TelemetryPreference } from "@/app/_components/telemetry-preference";
import {
  Callout,
  Contact,
  LegalSection,
  LegalTable,
  Todo,
} from "../_components/legal-chrome";
import {
  LEGAL_AUTHOR,
  LEGAL_CNPJ,
  LEGAL_HOST,
  LEGAL_OPERATOR,
  LEGAL_UPDATED_LABEL_EN,
  legalHref,
} from "@/lib/legal";

// English translation; privacy.pt.tsx is binding. Preserve published anchors and legal names.

const L = "en" as const;

export const privacyHeroEn = {
  kicker: "Privacy policy",
  title: "Your stream content stays where you are: on your PC.",
  intro:
    "Corneta is a desktop app that runs on your machine. This policy explains, in detail and without the runaround, what happens to data on the website, in the sign-in API and inside the app — including what we deliberately don’t collect.",
};

export const privacySectionsEn = [
  { id: "responsavel", title: "Who’s responsible" },
  { id: "escopo", title: "What this policy covers" },
  { id: "principio", title: "The principle: Corneta is local" },
  { id: "site", title: "Data on the website" },
  { id: "api", title: "Data in the sign-in API" },
  { id: "app", title: "Data on your computer" },
  { id: "bases", title: "Legal bases" },
  { id: "google", title: "Google and YouTube data" },
  { id: "terceiros", title: "Third parties and the app’s connections" },
  { id: "internacional", title: "International transfers" },
  { id: "retencao", title: "How long we keep things" },
  { id: "seguranca", title: "Security" },
  { id: "direitos", title: "Your rights" },
  { id: "espectadores", title: "Your viewers’ data" },
  { id: "criancas", title: "Children and teenagers" },
  { id: "cookies", title: "Cookies and local preferences" },
  { id: "mudancas", title: "Changes to this policy" },
];

export const privacyTldrEn = {
  points: [
    "Corneta creates no account and needs no sign-up. In the app, usage data is sent only if you enable it. Crash reports start on without a previous choice and can be turned off. Your previous choices are kept.",
    "Stream keys and tokens live in your operating system’s credential vault, never on our servers.",
    "Settings, chat, alerts and stream reports live in files on your computer.",
    "Only the Kick and Instagram sign-ins pass through our servers — in transit, never stored. Twitch and YouTube talk straight to your app.",
    "This website measures only route, language, download clicks and technical errors, with no analytics cookies, replay, page text or link to the app; you can turn these metrics off below.",
  ],
  note: "This summary is a reading courtesy and does not replace the full text below.",
};

export function PrivacyBodyEn() {
  return (
    <>
      <LegalSection id="responsavel" n={1} title="Who’s responsible">
        <p>
          The party responsible for the processing described here — the
          “controller”, in the language of Brazil’s General Data Protection Law
          (Lei nº 13.709/2018, the LGPD) — is <strong>{LEGAL_OPERATOR}</strong>,
          registered under CNPJ no. <strong>{LEGAL_CNPJ}</strong>, which
          operates this website and the sign-in API.
        </p>
        <p>
          The Corneta software is distributed under the MIT licence and its
          copyright belongs to <strong>{LEGAL_AUTHOR}</strong>, the project’s
          author. Authorship of the code and operation of the service are
          separate things: the company above is who answers for the data
          processed here.
        </p>
        <p>
          For any privacy matter, including exercising your rights, the channel
          for data subjects is <Contact locale={L} />.
        </p>
        <Callout>
          In plain terms: the company is small enough that the law waives the
          formal “data protection officer” role, as long as there’s an open
          channel to you — which is the email above. That’s set out in ANPD
          Resolution CD/ANPD nº 2/2022. If an officer is ever appointed, their
          name will appear here.
        </Callout>
      </LegalSection>

      <LegalSection id="escopo" n={2} title="What this policy covers">
        <p>
          This policy covers three distinct things, and the difference matters:
        </p>
        <ul>
          <li>
            <strong>This website</strong> — the public pages that present
            Corneta and offer the download, and the page that uses your phone as
            a camera.
          </li>
          <li>
            <strong>The sign-in API</strong> — a minimal service on this same
            domain that helps the app finish the Kick and Instagram sign-ins and
            find out which sign-in providers are available.
          </li>
          <li>
            <strong>The Corneta app</strong> — the program you install on
            Windows, macOS or Linux and run on your own computer.
          </li>
        </ul>
        <p>
          We don’t cover the streaming platforms (Twitch, YouTube, Kick,
          Facebook and others), the alert aggregators (Streamlabs,
          StreamElements) or OBS. Each has its own policy, and it’s with them
          that you deal about the data under their care.
        </p>
      </LegalSection>

      <LegalSection
        id="principio"
        n={3}
        title="The principle: Corneta is local"
      >
        <p>
          Corneta was built to distribute your stream from your computer,
          without routing the video through a cloud of our own. That isn’t a
          marketing promise: it’s the architecture. Video leaves OBS, enters
          Corneta and goes straight from your machine to each destination
          platform.
        </p>
        <p>
          As a result, <strong>we don’t receive</strong> your video, your audio,
          your stream keys, your chat, your alerts or your reports. There’s no
          dashboard of ours where that data shows up, because it never reaches
          us.
        </p>
        <Callout>
          In the app,{" "}
          <strong>usage data requires your explicit activation</strong>,
          separate from accepting the terms. Without a previous choice, this
          purpose is off. Crash reports start on without a previous choice and
          can be turned off. The intended basis for usage data is consent (art.
          7º, I); for crash reports, the proposed basis is legitimate interest
          (art. 7º, IX), subject to the controller’s assessment, not automatic
          approval by the software. You can withdraw usage activation or object
          to crash reporting in Settings without losing Corneta features. Your
          previous choices are kept; closing the notice does not enable usage
          data. A random installation UUID is created on first use with an
          active purpose. Turning both off stops new events but does not delete
          data already received by the processor. Copy the UUID before
          regenerating it or restarting the app with both purposes off if you
          want to request deletion. You can verify this behaviour in the source
          code.
        </Callout>
      </LegalSection>

      <LegalSection id="site" n={4} title="Data on the website">
        <p>
          This site has no sign-up form, newsletter, support chat, advertising
          pixel or user profile. Its fonts are served by the site itself, so
          your visit generates no request to third-party font services.
        </p>
        <p>
          We use PostHog in cookieless mode to measure only the route and
          language visited, which download button was used and redacted
          technical failures, together with the environment and build version.
          We do not collect query strings, URL fragments, visible text, typed
          fields, session replay, heatmaps, autocapture or network performance.
          The browser receives no persistent analytics identifier, we create no
          person profile and we do not connect the visit to the app’s optional
          installation UUID.
        </p>
        <p>
          The connection reveals the IP address to the provider in transit, as
          every internet request does, but the project is configured to discard
          it at ingestion and not use geolocation. We honour Do Not Track and
          Global Privacy Control. You can also stop new metrics at any time
          through the control in section 16.
        </p>
        <p>
          As with any website, the server that delivers it records technical
          access data — IP address, date and time, page requested, response code
          and browser information. Those records are generated and kept by the
          hosting provider,{" "}
          {LEGAL_HOST ? (
            <strong>{LEGAL_HOST}</strong>
          ) : (
            <Todo locale={L}>hosting provider</Todo>
          )}
          , acting as a processor, and serve to deliver the site, keep it secure
          and diagnose failures.
        </p>
        <p>
          Only the phone camera page asks for access to your camera. The picture
          goes from the phone straight to your computer, over the local network,
          without passing through our servers: we never see it or keep it. That
          page has no metrics, and the key in the QR code’s link never reaches
          the site’s server.
        </p>
        <p>
          The download button points to the installer. When you download it, the
          provider hosting the file may record the same kind of technical access
          data.
        </p>
      </LegalSection>

      <LegalSection id="api" n={5} title="Data in the sign-in API">
        <p>
          For you to sign in with your account and use chat, alerts and
          automatic broadcast creation, the app needs to complete a sign-in
          (OAuth) flow with each platform. Twitch and YouTube talk{" "}
          <strong>directly</strong> to your computer; Kick and Instagram require
          a server secret, and that’s why they come through here.
        </p>

        <LegalTable>
          <table>
            <thead>
              <tr>
                <th scope="col">Route</th>
                <th scope="col">What it receives</th>
                <th scope="col">What we do</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <code>GET /api/v1/bootstrap</code>
                </td>
                <td>Nothing beyond the request itself.</td>
                <td>
                  Answers which sign-in providers are active and their public
                  client identifiers. No personal data.
                </td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/health</code>
                </td>
                <td>Nothing beyond the request itself.</td>
                <td>Answers whether the service is up.</td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/exchange</code>
                </td>
                <td>
                  Kick’s temporary authorisation code, the PKCE verifier and the
                  return address.
                </td>
                <td>
                  Forwards it to <code>id.kick.com</code> along with the client
                  secret and hands the tokens back to your app.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/refresh</code>
                </td>
                <td>Kick’s refresh token.</td>
                <td>Asks Kick for a new token and hands it to your app.</td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/kick/revoke</code>
                </td>
                <td>Kick’s token, when you sign out.</td>
                <td>Asks Kick to cancel the token.</td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/oauth/instagram/start</code>
                </td>
                <td>The PKCE challenge created by your app.</td>
                <td>Takes your browser to Meta’s sign-in page.</td>
              </tr>
              <tr>
                <td>
                  <code>GET /api/v1/oauth/instagram/callback</code>
                </td>
                <td>
                  Meta’s temporary authorisation code and the PKCE challenge.
                </td>
                <td>Signs the code and takes the browser back to your app.</td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/instagram/exchange</code>
                </td>
                <td>The signed code and the PKCE verifier.</td>
                <td>
                  Forwards the code to <code>graph.facebook.com</code> along
                  with the client secret and hands the token back to your app.
                </td>
              </tr>
              <tr>
                <td>
                  <code>POST /api/v1/oauth/instagram/refresh</code>
                </td>
                <td>The current Instagram token.</td>
                <td>Asks Meta for a new token and hands it to your app.</td>
              </tr>
            </tbody>
          </table>
        </LegalTable>

        <h3>What this API does not do</h3>
        <ul>
          <li>
            <strong>It doesn’t store tokens.</strong> The code and the tokens
            exist only in memory during the request and go on to your app, which
            keeps them in your system’s vault. There’s no database, file or
            cache holding those values.
          </li>
          <li>
            <strong>It doesn’t create accounts or sessions.</strong> There’s no
            sign-up, no website login, no session cookie and no user profile.
          </li>
          <li>
            <strong>It doesn’t log request contents.</strong> When an unexpected
            failure happens, the server may send PostHog only a random request
            identifier, categorised route and provider, error code, response
            class and a duration bucket. An unexpected failure includes a
            redacted type and stack. Request bodies, platform responses, query
            strings, tokens and authentication headers never enter that event.
            The telemetry UUID and operation identifier accompany a request only
            when the app has the corresponding purpose active; otherwise,
            correlation is ephemeral and limited to that request.
          </li>
        </ul>

        <h3>Abuse protection</h3>
        <p>
          To reduce abuse, each server instance limits attempts based on the IP.
          Per 60-second window, that’s 20 code exchanges, 60 token refreshes and
          30 token cancellations, plus 20 openings and 20 returns of the
          Instagram sign-in. Counters are not shared between instances. In the
          limiter’s memory, the key is an identifier derived from the IP with a
          temporary secret (HMAC), not the IP itself. The limiter neither
          persists these counters nor sends them to a remote database; hosting
          access logs are handled separately.
        </p>
        <Callout>
          Twitch sign-in uses the device code flow and YouTube uses PKCE
          straight with Google. In both of those cases, no sign-in data passes
          through our servers.
        </Callout>
      </LegalSection>

      <LegalSection id="app" n={6} title="Data on your computer">
        <p>
          The app keeps, on your machine, what it needs to do its job. None of
          the content described below is sent to us. Only the technical data
          expressly listed further down may be sent when collection is
          configured and the corresponding purpose is active. Before a choice on
          first use, only crash reports and their minimal startup marker may be
          sent, never usage data.
        </p>
        <ul>
          <li>
            <strong>Stream keys and access tokens</strong> live in the operating
            system’s credential vault (Windows Credential Manager, macOS
            Keychain or a Linux Secret Service keyring). The config file stores
            only the fact that a key exists, never the key.
          </li>
          <li>
            <strong>Settings</strong> — destinations, per-platform quality,
            preferences, profiles, stream title and tags — live in a local
            config file that you can export and import whenever you want. The
            cover you choose for the stream is kept in a folder next to it.
          </li>
          <li>
            <strong>Chat, alerts and viewer counts</strong> arrive from the
            platforms straight to your app and are shown in the interface. The
            history is not sent to any server of ours.
          </li>
          <li>
            <strong>Post-stream reports</strong> — stability, audience, chat
            rate, alerts, marked moments — are written to local files.
          </li>
          <li>
            <strong>Stream recording</strong> — off by default. If you turn it
            on, the app saves the video that went out (and, as a separate
            option, chat messages along with the name of whoever wrote them) as
            files in the folder you pick, on your computer. None of it is sent
            to us or anywhere else. Other people&rsquo;s messages that you
            choose to record are your responsibility: you decide how long to
            keep them, and you can delete them at any time from the report
            itself or from the folder.
          </li>
          <li>
            <strong>Support diagnostics</strong> — if you request an export, the
            app generates a file containing only a structured technical summary
            and allowlisted operational events. It does not include raw logs,
            channel or destination names, titles, paths, URLs or credentials.
            Logs can be opened separately on your computer; you decide whether
            and to whom to send the diagnostic file.
          </li>
          <li>
            <strong>Telemetry with independent controls</strong> — “usage data”
            sends only after explicit activation: version, language, categorised
            system family, architecture and GPU, operation stages and outcomes,
            enumerated platforms, destination count and bucketed durations.
            “Crash reports” may send the error code and stage, type, redacted
            stack and random error/operation identifiers, plus a minimal startup
            marker with the version and whether the previous exit was clean, to
            contextualise failures without enabling usage metrics. Without a
            previous choice, usage is off and crash reports are on. Enabling
            usage does not send events from before activation, including
            onboarding stages. Previous explicit choices, on or off, are
            preserved when the notice changes. Even when active, we never send
            video, audio, chat, alerts, stream title, channel, keys, tokens,
            RTMP URL, hostname, full local path, raw logs or configuration.
          </li>
          <li>
            <strong>Telemetry preference and UUID</strong> — these live in a
            separate local file that does not travel with configuration exports
            or imports. The UUID is created on first use with an active purpose,
            including before a choice on first use if crash reports are active.
            This does not enable usage data. Turning both off stops new events
            and clears SDK persistence. The ID remains available in the current
            session so you can copy it and request deletion of previous events;
            copy it before restarting or regenerating it. Regenerating the ID
            does not delete data held by the processor.
          </li>
          <li>
            <strong>The OBS overlay</strong> — when on, the app starts a server
            that answers only on your computer (<code>127.0.0.1</code>), so OBS
            can read alerts and chat as a Browser Source. It is not exposed to
            the internet.
          </li>
          <li>
            <strong>The phone camera</strong> — when on, the app answers the
            phone that scanned the QR code on the local network, and the picture
            goes from that phone to OBS without passing through us. The QR
            code’s key stays in your system’s credential vault.
          </li>
          <li>
            <strong>Your acceptance of these documents</strong> — the date and
            version of the terms you saw on the welcome screen are kept locally,
            only so the app knows when it needs to tell you again. That record
            doesn’t travel with the config export and is never sent to us.
          </li>
        </ul>
        <p>
          Without a valid token or host, or with the build telemetry kill switch
          active, the app does not send these events. Telemetry network failures
          do not prevent using the app or starting and ending a stream; events
          may be lost. Turning collection off does not undo a request already in
          flight.
        </p>
        <p>
          Uninstalling the app does not guarantee removal of credentials or all
          local data. Before uninstalling, disconnect your accounts in Corneta
          and revoke access on the platforms. To check remaining credentials,
          open your system’s credential vault and remove only entries identified
          as Corneta (service <code>br.com.pitroldev.corneta</code>). Use
          Windows Credential Manager, macOS Keychain Access or your Linux
          keyring manager. Do not delete other apps’ credentials. If the app
          reports a failure when disconnecting, cleanup may be incomplete.
        </p>
        <p>
          Settings, reports, recordings and exported copies are separate data:
          review the locations you use before removing them. Telemetry events
          sent before then follow the period in section 11; to request earlier
          deletion, note the UUID shown in Settings before removing local data
          and use the channel in section 13.
        </p>
      </LegalSection>

      <LegalSection id="bases" n={7} title="Legal bases">
        <p>
          For the few processing activities we carry out, the LGPD legal bases
          are:
        </p>
        <ul>
          <li>
            <strong>Performance of a contract</strong> (art. 7º, V) — processing
            the code and tokens from Kick and Instagram is what lets us deliver
            the sign-in feature you asked for when you clicked sign in.
          </li>
          <li>
            <strong>Legitimate interest</strong> (art. 7º, IX) — technical
            access records, the per-IP limit, API failure diagnostics and
            strictly aggregate cookieless site metrics exist to keep the service
            available, secure and understandable, at the minimum needed for
            those purposes. The site offers a direct opt-out and honours browser
            privacy signals.
          </li>
          <li>
            <strong>Consent for usage data</strong> (art. 7º, I) — this purpose
            sends only after explicit activation and can be turned off at any
            time without affecting Corneta features. It helps understand usage
            stages and outcomes to guide improvements. We do not recover events
            from before activation. Accepting the terms or closing the notice
            does not replace this choice.
          </li>
          <li>
            <strong>Legitimate interest for crash reports</strong> (art. 7º, IX)
            — the proposed basis for automatic failure reporting is to find
            defects and guide fixes. Without a previous choice, this purpose
            starts on. Processing must be limited to what is necessary (art. 10,
            §1): a closed list of technical properties, no stream content, no
            geolocation, and no request for an identified profile. You can
            object to crash reporting at any time in Settings (art. 18, §2),
            with immediate effect and without affecting how Corneta works. The
            draft balancing assessment is published in the repository; the
            suitability of the legal basis depends on legal review, not on the
            existence of the switch.
          </li>
          <li>
            <strong>Compliance with a legal or regulatory obligation</strong>{" "}
            (art. 7º, II) — where keeping access records is required by law.
          </li>
        </ul>
      </LegalSection>

      <LegalSection id="google" n={8} title="Google and YouTube data">
        <p>
          If you connect your YouTube account, Corneta asks for the{" "}
          <strong>“manage your YouTube account”</strong> permission (the{" "}
          <code>https://www.googleapis.com/auth/youtube</code> scope). It is
          used exclusively to:
        </p>
        <ul>
          <li>
            <strong>Create, resume and end your live broadcast</strong>, get the
            matching stream key and set the title, category and cover you chose
            in the app, so you don’t have to open YouTube Studio for every
            stream. Those changes affect only the broadcast in progress — no
            video already published on your channel is modified.
          </li>
          <li>
            <strong>Read and send live chat messages</strong>, which is what
            makes unified chat and replying from the app possible.
          </li>
          <li>
            <strong>Read the viewer count</strong> of the broadcast in progress,
            to show your combined audience.
          </li>
        </ul>
        <p>
          This data is requested by the app installed on your machine, directly
          from Google, and stays there. YouTube sign-in uses the official PKCE
          flow for installed apps and{" "}
          <strong>does not pass through our servers</strong>: not the
          authorisation code, not the token, not the refresh. The tokens are
          kept in your operating system’s credential vault.
        </p>

        <h3>Limited Use</h3>
        <p>
          Corneta’s use and transfer of information received from Google APIs
          adheres to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            rel="noreferrer noopener"
            target="_blank"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. In practice, that means
          Corneta:
        </p>
        <ul>
          <li>
            <strong>does not transfer</strong> Google data to third parties,
            except as needed to provide the very feature you asked for or where
            required by law;
          </li>
          <li>
            <strong>does not use</strong> that data for advertising, profiling
            or sale;
          </li>
          <li>
            <strong>does not use</strong> that data to train artificial
            intelligence models, generalised or not;
          </li>
          <li>
            <strong>does not allow</strong> humans to read that data, except
            with your explicit consent, for security purposes, to comply with
            the law, or over aggregated and anonymised data.
          </li>
        </ul>
        <Callout>
          You can revoke access at any time at{" "}
          <a
            href="https://myaccount.google.com/permissions"
            rel="noreferrer noopener"
            target="_blank"
          >
            myaccount.google.com/permissions
          </a>
          . Revoking platform access and deleting local credentials are separate
          actions. Also disconnect the account in Corneta; uninstalling does not
          guarantee that vault entries are deleted. See section 6 for local
          cleanup guidance.
        </Callout>
      </LegalSection>

      <LegalSection
        id="terceiros"
        n={9}
        title="Third parties and the app’s connections"
      >
        <p>
          We don’t sell, rent or share data with third parties for advertising —
          we have no ads, no data sponsor and no marketing partnership. What
          does exist are connections <strong>your computer</strong> makes for
          the app to work. They leave your machine, not ours:
        </p>
        <ul>
          <li>
            <strong>Destination platforms</strong> — the video ingest servers
            (RTMP/RTMPS) your stream is sent to.
          </li>
          <li>
            <strong>Platform APIs</strong> — Twitch, YouTube/Google, Kick and
            Instagram/Meta, for sign-in, chat, viewer counts, alerts, the title,
            tags, category and cover of the stream, and broadcast creation. When
            OBS captures a game’s window, the app looks up its category on
            Twitch and Kick by that window’s title or by the game’s name.
          </li>
          <li>
            <strong>Emote services</strong> — BetterTTV, FrankerFaceZ and 7TV,
            to show chat emotes, plus the platforms’ own image CDNs.
          </li>
          <li>
            <strong>Alert aggregators</strong> — Streamlabs and StreamElements,
            only if you set those sources up; the token stays in your vault.
          </li>
          <li>
            <strong>Speed test</strong> — the upload meter sends throwaway data
            to a public Cloudflare endpoint (<code>speed.cloudflare.com</code>)
            to estimate your bandwidth. None of your content is transmitted in
            that test.
          </li>
        </ul>
        <h3>Instagram data</h3>
        <p>
          If you connect your professional Instagram account, Corneta asks Meta
          to see the Facebook Pages you choose, read the basics of them and of
          the Instagram account linked to them, and publish to that account.
          This is used exclusively to:
        </p>
        <ul>
          <li>
            <strong>Find your account</strong> — the id and username of the
            Instagram account linked to the Page.
          </li>
          <li>
            <strong>Create, put on air and end your live</strong>, with the
            title you wrote, and follow its state.
          </li>
        </ul>
        <p>
          Corneta doesn’t read Instagram comments, messages, followers or posts.
          The app talks straight to Meta; only the sign-in and its renewal pass
          through our servers, as described in section 5. The token lasts about
          60 days and stays in your system’s vault. When you sign out in
          Corneta, the app deletes the token and asks Meta to remove the
          permissions. You can also remove them in your Facebook account
          settings.
        </p>
        <h3>Processors on our side</h3>
        <p>
          On our side, the processors are the hosting provider for the site and
          API, named above, and <strong>PostHog Inc.</strong>. PostHog receives
          only the technical events and redacted exceptions described in this
          policy, for product metrics, operations and diagnosis; it does not
          receive your stream content and is not used for advertising.
        </p>
      </LegalSection>

      <LegalSection id="internacional" n={10} title="International transfers">
        <p>
          The site and the API are hosted on{" "}
          {LEGAL_HOST ? (
            <strong>{LEGAL_HOST}</strong>
          ) : (
            <Todo locale={L}>hosting provider</Todo>
          )}
          , a company based in the United States, which may process requests on
          servers outside Brazil. Telemetry is processed by{" "}
          <strong>PostHog Cloud US, in Virginia, United States</strong>. The
          streaming platforms, alert aggregators and emote services named above
          also operate abroad.
        </p>
        <p>
          When you use those features, the data needed for the communication
          travels internationally, per each service’s policies and per arts. 33
          and following of the LGPD. None of your stream’s content passes
          through those servers: the video leaves your machine straight for each
          platform.
        </p>
      </LegalSection>

      <LegalSection id="retencao" n={11} title="How long we keep things">
        <LegalTable>
          <table>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Retention</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Kick and Instagram authorisation codes and tokens</td>
                <td>
                  Only during the request, in memory. They are never written
                  down.
                </td>
              </tr>
              <tr>
                <td>Per-IP attempt counter</td>
                <td>
                  In each instance’s memory. The count expires after 60 seconds;
                  expired entries are removed during later requests or when the
                  instance shuts down. Without new requests, they may remain in
                  memory until that shutdown.
                </td>
              </tr>
              <tr>
                <td>Technical access records</td>
                <td>
                  For the period the hosting provider practises and for the
                  applicable statutory periods.
                </td>
              </tr>
              <tr>
                <td>
                  Technical events and redacted exceptions from the site, app
                  and API
                </td>
                <td>
                  Up to 90 days in PostHog. The IP address is discarded at
                  ingestion and is not used as a dimension.
                </td>
              </tr>
              <tr>
                <td>App telemetry preferences and UUID</td>
                <td>
                  Preferences remain on your computer until changed or deleted.
                  The UUID can be regenerated with both purposes off; it is also
                  no longer available in the app when restarting with both off.
                </td>
              </tr>
              <tr>
                <td>Website preferences</td>
                <td>
                  The language choice stays in a functional cookie for up to one
                  year; the metrics opt-out stays in local storage until you
                  re-enable metrics or clear browser data.
                </td>
              </tr>
              <tr>
                <td>QR code link and phone camera settings</td>
                <td>
                  In the phone’s local storage, until you clear browser data.
                </td>
              </tr>
              <tr>
                <td>Your settings, keys and reports</td>
                <td>
                  For as long as you want: they’re on your computer, under your
                  care.
                </td>
              </tr>
            </tbody>
          </table>
        </LegalTable>
      </LegalSection>

      <LegalSection id="seguranca" n={12} title="Security">
        <p>
          We take technical measures proportional to what the service does:
          sensitive credentials live in the operating system’s vault instead of
          text files; API responses are not cached; request size is capped;
          sign-in return addresses are validated against a fixed list; and
          there’s a per-IP attempt limit. The OBS overlay answers only on the
          local address. Before every telemetry event, a closed property list
          and a redactor remove secrets, free text, URL parameters and local
          paths; an event outside the schema is dropped.
        </p>
        <p>
          No system is infallible. If we identify a security incident with
          relevant risk, we will notify the data subjects and Brazil’s National
          Data Protection Authority (Autoridade Nacional de Proteção de Dados,
          ANPD) as the law requires.
        </p>
        <Callout>
          Found a flaw? Talk to us at <Contact locale={L} /> before disclosing
          it publicly. We reply, and we credit whoever reports.
        </Callout>
      </LegalSection>

      <LegalSection id="direitos" n={13} title="Your rights">
        <p>
          The LGPD grants you, among others, the right to confirm that
          processing exists, access the data, correct incomplete or outdated
          data, request anonymisation, blocking or deletion of unnecessary data,
          request portability, obtain information about sharing, withdraw
          consent and object to processing based on legitimate interest.
        </p>
        <p>
          To exercise any of them, write to <Contact locale={L} />. We’ll answer
          within the statutory deadline. Since we keep no account, most data
          concerning you is already under your direct control. For telemetry
          sent by the app, include the UUID you can copy from Settings so we can
          locate and delete the events. Cookieless site telemetry creates no
          persistent identifier with which to isolate a past visit; the control
          below prevents new sends in this browser.
        </p>
      </LegalSection>

      <LegalSection id="espectadores" n={14} title="Your viewers’ data">
        <p>
          When you use chat and alerts, your computer receives other people’s
          data: nicknames, messages, donation amounts, subscription notices.
          That data arrives from the platforms straight to your app and{" "}
          <strong>does not pass through us</strong>.
        </p>
        <p>
          For that processing, you’re the one deciding what to do with the data
          — including whether it shows up in the overlay inside your stream. We
          recommend care when displaying the name and amount of whoever supports
          you, and care when sharing recordings and screenshots.
        </p>
      </LegalSection>

      <LegalSection id="criancas" n={15} title="Children and teenagers">
        <p>
          Corneta is a production tool for people who stream live and is not
          directed at children. Streaming platforms have their own minimum age,
          and your use must respect it. If you’re a teenager, use the app with
          the knowledge and assistance of whoever is responsible for you.
        </p>
      </LegalSection>

      <LegalSection id="cookies" n={16} title="Cookies and local preferences">
        <p>
          PostHog runs in cookieless mode: it writes no analytics cookie or
          persistent analytics identifier, performs no fingerprinting and
          creates no person profile. One functional cookie,
          <code> corneta.locale</code>, stores your language choice for up to
          one year.
        </p>
        <p>
          The phone camera page keeps the QR code’s link, the camera you chose
          and the position of the picture in the phone’s local storage, so it
          comes back the way you left it. None of that is sent to us, and it all
          goes away when you clear the site’s data in the browser.
        </p>
        <p>
          If you turn metrics off, the browser stores only the value “disabled”
          under the <code>corneta:site-telemetry:v1</code> local-storage key.
          That preference is not sent to PostHog. Do Not Track and Global
          Privacy Control also keep capture off. Because there is no advertising
          or analytics cookie, we provide the direct control below instead of a
          cookie banner.
        </p>
        <TelemetryPreference locale={L} />
      </LegalSection>

      <LegalSection id="mudancas" n={17} title="Changes to this policy">
        <p>
          If the product changes in a way that alters data processing — say, if
          one day there’s an optional feature that depends on a server — this
          policy will be updated before that change reaches you, with a new
          revision date at the top of the page. The current version is{" "}
          {LEGAL_UPDATED_LABEL_EN}.
        </p>
        <p>
          The <Link href={legalHref(L, "terms")}>Terms of use</Link> complement
          this policy and explain the rules for using the software and the
          sign-in service.
        </p>
      </LegalSection>
    </>
  );
}
