import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  copyFile,
  lstat,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function macosPackages(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version))
    throw new Error("Invalid macOS release version.");
  return ["aarch64", "x86_64"].map((arch) => {
    const stem = `Corneta_${version}_${arch}`;
    const update = stem + ".app.tar.gz";
    return {
      target: "darwin-" + arch,
      installer: stem + ".dmg",
      update,
      signature: update + ".sig",
    };
  });
}

export function macosNames(version) {
  return macosPackages(version).flatMap(({ installer, update, signature }) => [
    installer,
    update,
    signature,
  ]);
}

export async function mergeMacosRelease(directory, version, repository) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository))
    throw new Error("Invalid release repository.");
  const manifestPath = join(directory, "latest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const names = [
    `Corneta_${version}_x64-setup.exe`,
    `Corneta_${version}_x64-setup.exe.sig`,
    "latest.json",
    "corneta-third-party.zip",
    ...macosNames(version),
  ];
  const actual = await readdir(directory);
  if (
    manifest.version !== version ||
    !manifest.platforms?.["windows-x86_64"] ||
    actual.length !== names.length + 1 ||
    ![...names, "SHA256SUMS.txt"].every((name) => actual.includes(name))
  )
    throw new Error(
      "Incomplete or unexpected multi-platform release inventory.",
    );
  for (const name of names) {
    const stat = await lstat(join(directory, name));
    if (!stat.isFile() || !stat.size)
      throw new Error("Expected a nonempty regular release file.");
  }
  for (const pkg of macosPackages(version)) {
    const signature = (
      await readFile(join(directory, pkg.signature), "utf8")
    ).trim();
    if (!signature || signature.length > 16384 || signature.includes("\0"))
      throw new Error("Invalid updater signature.");
    manifest.platforms[pkg.target] = {
      signature,
      url: `https://github.com/${repository}/releases/download/v${version}/${pkg.update}`,
    };
  }
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  const checksums = [];
  for (const name of names) {
    checksums.push((await fileIdentity(directory, name)).sha256 + "  " + name);
  }
  await writeFile(
    join(directory, "SHA256SUMS.txt"),
    checksums.join("\n") + "\n",
  );
}

async function fileIdentity(directory, name) {
  const path = join(directory, name);
  const stat = await lstat(path);
  if (!stat.isFile() || !stat.size)
    throw new Error("Invalid release file: " + name);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return { name, size: stat.size, sha256: hash.digest("hex") };
}

export async function assembleRelease(
  directory,
  sourceDirectory,
  windows,
  version,
  repository,
  includeMacos,
) {
  const packages = macosPackages(version);
  const installer = "Corneta_" + version + "_x64-setup.exe";
  const names = [
    installer,
    installer + ".sig",
    "latest.json",
    "SHA256SUMS.txt",
    "corneta-third-party.zip",
  ];
  const existing = await readdir(directory);
  if (existing.length !== names.length || windows.length !== names.length)
    throw new Error("Unexpected Windows release inventory.");
  for (const name of names) {
    const expected = windows.find((file) => file.name === name);
    const actual = await fileIdentity(directory, name);
    if (actual.sha256 !== expected?.sha256 || actual.size !== expected.size)
      throw new Error("Windows handoff mismatch: " + name);
  }
  if (includeMacos) {
    for (const pkg of packages) {
      const source = join(sourceDirectory, pkg.target);
      const assets = await readdir(source);
      const approved = [pkg.installer, pkg.update, pkg.signature];
      if (
        assets.length !== approved.length ||
        !approved.every((name) => assets.includes(name))
      )
        throw new Error("Unexpected macOS package inventory: " + pkg.target);
      for (const name of approved) {
        const stat = await lstat(join(source, name));
        if (!stat.isFile() || !stat.size)
          throw new Error("Invalid macOS package: " + name);
        await copyFile(join(source, name), join(directory, name));
      }
    }
    await mergeMacosRelease(directory, version, repository);
    names.push(...macosNames(version));
  }
  return Promise.all(names.map((name) => fileIdentity(directory, name)));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const inventory = await assembleRelease(
    process.argv[2],
    process.argv[3],
    JSON.parse(process.env.WINDOWS_INVENTORY),
    process.env.RELEASE_TAG.slice(1),
    process.env.GITHUB_REPOSITORY,
    process.env.INCLUDE_MACOS === "1",
  );
  await writeFile(
    process.env.GITHUB_OUTPUT,
    "assets=" + JSON.stringify(inventory) + "\n",
    { flag: "a" },
  );
}
