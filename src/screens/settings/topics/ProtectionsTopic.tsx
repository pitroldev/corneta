import type { ReactNode } from "react";
import { ProtectionList } from "../../../components/Protections";
import { PROTECTIONS, type ProtectionId } from "../../../lib/protections";
import { BrbScreen } from "../BrbSettings";
import { LoudnessAbout, ProtectionAbout } from "../QualityPreviews";

const EXTRA: Partial<Record<ProtectionId, ReactNode>> = Object.fromEntries(
  PROTECTIONS.map(({ id, name, about }) => [
    id,
    id === "brb" ? (
      <BrbScreen />
    ) : id === "loudness" ? (
      <LoudnessAbout name={name} about={about} />
    ) : (
      <ProtectionAbout id={id} name={name} about={about} />
    ),
  ]),
);

export function ProtectionsTopic() {
  return <ProtectionList extra={EXTRA} />;
}
