import { splitAtHyphenated } from "@/lib/editorial/unbroken";

/** A title or summary whose hyphenated words never split between two lines. */
export const Unbroken = ({ children }: { children: string }) =>
  splitAtHyphenated(children).map((piece, index) =>
    index % 2 ? (
      <span key={index} className="whitespace-nowrap">
        {piece}
      </span>
    ) : (
      piece
    ),
  );
