import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";
import { assertLockedWorkflows, workflowSteps } from "./workflow-policy.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workflow = (name) =>
  readFileSync(resolve(root, `.github/workflows/${name}.yml`), "utf8");

describe("workflow safety contracts", () => {
  it("passes the release override as a file without rebuilding the audited frontend", () => {
    const steps = parse(workflow("release")).jobs.windows.steps;
    const build = steps.find(
      (step) => step.name === "Build Tauri and sign updater",
    );
    expect(build.shell).toBe("pwsh");
    expect(build.run).toBe(
      "node node_modules/@tauri-apps/cli/tauri.js build --config src-tauri/tauri.release.conf.json -- --locked",
    );
    const override = JSON.parse(
      readFileSync(resolve(root, "src-tauri/tauri.release.conf.json"), "utf8"),
    );
    expect(override).toEqual({
      $schema: "https://schema.tauri.app/config/2",
      build: { beforeBuildCommand: "pnpm --version" },
    });
    const base = JSON.parse(
      readFileSync(resolve(root, "src-tauri/tauri.conf.json"), "utf8"),
    );
    expect(base.build.beforeBuildCommand).toBe("pnpm build:release");
    expect(base.bundle.createUpdaterArtifacts).toBe(true);
  });

  it("scans both frontend build paths before native packaging", () => {
    const steps = parse(workflow("release")).jobs.windows.steps;
    const frontendScan = steps.findIndex(
      (step) => step.run === "pnpm bundle:check",
    );
    const nativeBuild = steps.findIndex(
      (step) => step.name === "Build Tauri and sign updater",
    );
    for (const name of [
      "Build frontend and upload source maps",
      "Build frontend with telemetry disabled",
    ]) {
      const build = steps.findIndex((step) => step.name === name);
      expect(build).toBeGreaterThan(-1);
      expect(frontendScan).toBeGreaterThan(build);
    }
    expect(steps[frontendScan].if).toBeUndefined();
    expect(nativeBuild).toBeGreaterThan(frontendScan);
  });

  it("publishes only the approved build after a separate environment approval", () => {
    const release = parse(workflow("release"));
    const publish = release.jobs.publish;
    expect(publish.needs).toEqual(["quality", "release"]);
    expect(publish.environment.name).toBe("production-release");
    expect(publish.permissions).toEqual({
      contents: "write",
      actions: "read",
      "id-token": "write",
      attestations: "write",
    });
    expect(publish.concurrency).toEqual({
      group: "release-publication",
      "cancel-in-progress": false,
      queue: "max",
    });
    expect(publish.concurrency.group).not.toBe(release.concurrency.group);
    expect(publish.steps[0].with.ref).toBe("${{ needs.release.outputs.sha }}");
    const download = publish.steps.find((step) =>
      step.uses?.startsWith("actions/download-artifact@"),
    );
    expect(download.with["artifact-ids"]).toBe(
      "${{ needs.release.outputs.artifact_id }}",
    );
    expect(download.with["digest-mismatch"]).toBe("error");
    const promotion = publish.steps.find(
      (step) => step.run === "node scripts/promote-release.mjs",
    );
    expect(promotion.env.RELEASE_ASSETS_JSON).toBe(
      "${{ needs.release.outputs.assets }}",
    );
    expect(promotion.env.RELEASE_TELEMETRY_JSON).toBe(
      "${{ needs.release.outputs.telemetry }}",
    );
    expect(promotion.env.QUALITY_SHA).toBe(
      "${{ needs.quality.outputs.validated_sha }}",
    );
    expect(JSON.stringify(publish)).not.toContain("secrets.");
    expect(JSON.stringify(publish)).not.toContain("POSTHOG");
  });

  it("attests all approved files and the source SBOM before publishing", () => {
    const steps = parse(workflow("release")).jobs.publish.steps;
    const index = (prefix) =>
      steps.findIndex((step) => step.uses?.startsWith(prefix));
    const sbom = index("anchore/sbom-action@");
    const download = index("actions/download-artifact@");
    const provenance = index("actions/attest-build-provenance@");
    const sbomAttestation = index("actions/attest-sbom@");
    const promotion = steps.findIndex(
      (step) => step.run === "node scripts/promote-release.mjs",
    );
    expect(sbom).toBeGreaterThan(-1);
    expect(sbom).toBeLessThan(download);
    expect(steps[sbom].with["upload-artifact"]).toBe(false);
    expect(steps[sbom].with["upload-release-assets"]).toBe(false);
    expect(provenance).toBeGreaterThan(download);
    expect(sbomAttestation).toBeGreaterThan(download);
    expect(promotion).toBeGreaterThan(provenance);
    expect(promotion).toBeGreaterThan(sbomAttestation);
    expect(steps[provenance].with["subject-path"]).toBe(
      ".artifacts/release-publication/*",
    );
    const macInstallerSbom = steps.find(
      (step) =>
        step.with?.["subject-path"] === ".artifacts/release-publication/*.dmg",
    );
    expect(macInstallerSbom.if).toBe("needs.release.outputs.macos == '1'");
    const linuxInstallerSbom = steps.find((step) =>
      step.with?.["subject-path"]?.includes("*.AppImage"),
    );
    expect(linuxInstallerSbom.if).toBe("needs.release.outputs.linux == '1'");
    expect(linuxInstallerSbom.with["subject-path"]).toContain(
      ".artifacts/release-publication/*.deb",
    );
    expect(steps[sbomAttestation].with["subject-path"]).toBe(
      steps[promotion].env.INSTALLER_PATH,
    );
    expect(steps[sbomAttestation].with["sbom-path"]).toBe(
      steps[sbom].with["output-file"],
    );
  });

  it("keeps Scorecard results publishable", () => {
    const scorecard = parse(workflow("scorecard"));
    expect(scorecard.permissions).toEqual({});
    expect(scorecard.env).toBeUndefined();
    expect(scorecard.defaults).toBeUndefined();
    const jobs = Object.values(scorecard.jobs);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]["runs-on"]).toMatch(/^ubuntu-/);
    expect(jobs[0].env).toBeUndefined();
    for (const step of jobs[0].steps)
      expect(step.uses).toMatch(
        /^(?:actions\/checkout|actions\/upload-artifact|github\/codeql-action\/upload-sarif|ossf\/scorecard-action)@/,
      );
  });

  it("hands off only scanned assets and waits for the exact production deployment", () => {
    const { windows: job, release } = parse(workflow("release")).jobs;
    const steps = job.steps;
    const scan = steps.findIndex((step) => step.run === "pnpm artifacts:check");
    const upload = steps.findIndex((step) =>
      step.uses?.startsWith("actions/upload-artifact@"),
    );
    expect(scan).toBeGreaterThan(0);
    expect(upload).toBeGreaterThan(scan);
    expect(steps[upload].with["if-no-files-found"]).toBe("error");
    expect(steps[upload].with.path).toBe(
      "${{ runner.temp }}/corneta-release-handoff/",
    );
    expect(steps[upload].with["retention-days"]).toBe(14);
    expect(
      steps.some(
        (step) =>
          step.id === "telemetry" &&
          step.run ===
            "pnpm telemetry:release:check --wait-for-deployment --github-output",
      ),
    ).toBe(true);
    expect(job.outputs.telemetry).toBe(
      "${{ steps.telemetry.outputs.configuration }}",
    );
    const handoff = steps.findIndex((step) => step.id === "handoff");
    expect(handoff).toBeGreaterThan(scan);
    expect(upload).toBeGreaterThan(handoff);
    expect(release.needs).toEqual([
      "windows",
      "macos-arm64",
      "macos-intel",
      "linux-x64",
      "linux-arm64",
    ]);
    const assembly = release.steps.findIndex((step) => step.id === "handoff");
    const draft = release.steps.findIndex((step) =>
      step.run?.includes("gh release upload"),
    );
    const finalUpload = release.steps.findIndex(
      (step) => step.id === "distribution",
    );
    expect(assembly).toBeGreaterThan(0);
    expect(draft).toBeGreaterThan(assembly);
    expect(finalUpload).toBeGreaterThan(draft);
    expect(release.steps[draft].env.APPROVED_ASSETS).toBe(
      "${{ steps.handoff.outputs.assets }}",
    );
    const downloads = release.steps
      .slice(0, assembly)
      .filter((step) => step.uses?.startsWith("actions/download-artifact@"));
    expect(downloads.map((step) => step.with["artifact-ids"])).toEqual(
      release.needs.map(
        (job) => "${{ needs." + job + ".outputs.artifact_id }}",
      ),
    );
    for (const download of downloads)
      expect(download.with["digest-mismatch"]).toBe("error");
    expect(steps.find((step) => step.id === "handoff").run).toContain(
      "Get-FileHash",
    );
  });

  it.each([
    "ci",
    "release",
    "macos-distribution",
    "linux-distribution",
    "codeql",
    "scorecard",
    "distribution",
  ])("pins every external action implementation in %s", (name) => {
    const actions = workflowSteps(workflow(name)).filter((step) => step.uses);
    expect(actions.length).toBeGreaterThan(0);
    for (const { uses: action } of actions) {
      if (action.startsWith("./")) continue;
      expect(action).toMatch(/^[\w-]+\/[\w./-]+@[a-f\d]{40}$/);
    }
  });
  it("keeps Rust dependency resolution locked and its toolchain explicitly versioned", () => {
    const sources = [workflow("ci"), workflow("release")];
    expect(
      assertLockedWorkflows(sources, {
        "cargo clippy": 1,
        "cargo test": 3,
        "node node_modules/@tauri-apps/cli/tauri.js build": 1,
      }),
    ).toEqual({
      "cargo clippy": 1,
      "cargo test": 3,
      "node node_modules/@tauri-apps/cli/tauri.js build": 1,
    });
    const toolchains = sources
      .flatMap(workflowSteps)
      .filter((step) => step.uses?.startsWith("dtolnay/rust-toolchain@"));
    expect(toolchains).toHaveLength(2);
    for (const step of toolchains) expect(step.with.toolchain).toBe("1.97.1");
  });
  it("keeps the macOS media build independent of Homebrew's Python links", () => {
    const action = parse(
      readFileSync(
        resolve(root, ".github/actions/macos-tools/action.yml"),
        "utf8",
      ),
    );
    const setup = action.runs.steps.map((step) => step.run).join("\n");
    expect(setup).toContain("HOMEBREW_NO_INSTALL_UPGRADE=1 brew install");
    expect(setup).not.toMatch(/brew (?:install|link).*\b(?:meson|python)\b/);
    const build = readFileSync(
      resolve(root, "scripts/build-macos-media.sh"),
      "utf8",
    );
    expect(build).toMatch(/^meson_sum=[a-f0-9]{64}$/m);
    expect(build).toMatch(
      /^fetch "https:\/\/github\.com\/mesonbuild\/meson\/.*" "\$meson_sum"$/m,
    );
  });
  it("cancels superseded checks without sharing the release concurrency group", () => {
    const ci = workflow("ci");
    expect(ci).toContain("group: ci-");
    expect(ci).toContain(
      "cancel-in-progress: ${{ !inputs.release_sha && !startsWith(github.ref, 'refs/tags/') }}",
    );
    expect(workflow("release")).toContain("group: release-");
    expect(workflow("release")).toContain("cancel-in-progress: false");
    expect(ci).not.toContain("pull_request_target:");
    expect(ci).not.toMatch(/\$\{\{\s*secrets\./);
  });
  it("pins CI checkouts to the event commit or the verified release commit", () => {
    const ci = parse(workflow("ci"));
    expect(Object.keys(ci.on.workflow_dispatch.inputs)).toEqual([
      "extended_macos",
    ]);
    expect(Object.keys(ci.on.workflow_call.inputs)).toEqual(["release_sha"]);
    for (const job of Object.values(ci.jobs)) {
      if (!job.steps.some((step) => step.uses?.startsWith("actions/checkout@")))
        continue;
      const checkout = job.steps[0];
      expect(checkout.uses).toMatch(/^actions\/checkout@/);
      expect(checkout.with.ref).toBe("${{ inputs.release_sha || github.sha }}");
      expect(checkout.with["persist-credentials"]).toBe(false);
    }
    const release = parse(workflow("release"));
    const preflight = release.jobs["resolve-tag"];
    expect(preflight.steps[0].with).toEqual({
      ref: "refs/heads/${{ github.event.repository.default_branch }}",
      "fetch-depth": 0,
      "persist-credentials": false,
    });
    expect(preflight.steps[1].run).toContain(
      'git merge-base --is-ancestor "$sha" HEAD',
    );
    expect(release.jobs.quality.needs).toBe("resolve-tag");
    expect(release.jobs.quality.with.release_sha).toBe(
      "${{ needs.resolve-tag.outputs.sha }}",
    );
    expect(release.jobs.windows.steps[0].with.ref).toBe(
      "${{ needs.quality.outputs.validated_sha }}",
    );
  });
  it("gives every directly executed CI job an explicit timeout", () => {
    const jobs = workflow("ci")
      .split(/^jobs:\s*$/m)[1]
      .split(/^ {2}[\w-]+:\s*$/m)
      .slice(1);
    expect(jobs.length).toBeGreaterThanOrEqual(5);
    for (const job of jobs) expect(job).toMatch(/timeout-minutes: \d+/);
    expect(workflow("release")).toContain("timeout-minutes: 90");
  });
  it("validates pushes only on main and each pull request once", () => {
    const triggers = workflow("ci").split(/^jobs:\s*$/m)[0];
    expect(triggers).toMatch(/push:\s+branches:\s+- main\s/);
    expect(triggers).toContain("pull_request:");
    expect(triggers).toContain("workflow_dispatch:");
    expect(triggers).not.toContain('"**"');
  });
  it("runs the media integration tests on the rust build with verified tools on PATH", () => {
    const rust = workflow("ci").split("  rust:\n")[1];
    expect(rust).toContain("fetch-binaries.ps1 -ToolDirectory");
    expect(rust).toContain(
      "cargo test --locked --lib -- --ignored --test-threads=1",
    );
    expect(rust).toContain('$env:PATH = "$env:CORNETA_MEDIA_TOOLS;$env:PATH"');
    expect(workflow("ci")).not.toContain("media-integration:");
  });
  it("runs both browser locales without app secrets and retains only smoke artifacts", () => {
    const ci = workflow("ci");
    expect(ci).toContain("node scripts/smoke-reports.mjs");
    expect(ci).toContain("@('pt-BR', 'en', 'es')");
    expect(ci).toContain("path: .artifacts/browser-smoke/");
    expect(ci).toContain("retention-days: 7");
  });
  it("runs frontend checks and browser smoke in parallel while keeping the frontend gate", () => {
    const ci = parse(workflow("ci"));
    expect(ci.jobs["frontend-checks"].needs).toBe("resolve");
    expect(ci.jobs["browser-smoke"].needs).toBe("resolve");
    const frontend = workflow("ci")
      .split("  frontend:\n")[1]
      .split("  rust:\n")[0];
    expect(frontend).toContain(
      "needs: [resolve, frontend-checks, browser-smoke]",
    );
    expect(frontend).toContain("if: ${{ always() && !cancelled() }}");
    expect(frontend).toContain("RESOLVE_RESULT: ${{ needs.resolve.result }}");
    expect(frontend).toContain(
      "FRONTEND_RESULT: ${{ needs.frontend-checks.result }}",
    );
    expect(frontend).toContain(
      "BROWSER_RESULT: ${{ needs.browser-smoke.result }}",
    );
    expect(frontend).toContain(
      'if [[ "$RESOLVE_RESULT" != success || "$FRONTEND_RESULT" != success || "$BROWSER_RESULT" != success ]]; then',
    );
  });
});
