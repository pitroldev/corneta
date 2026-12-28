import { useEffect, useState } from "react";
import {
  createPictureTaker,
  recordingPictures,
  type PictureTaker,
} from "./pictures";

/** The one that takes the small pictures of a screen, and lets go of the files along with it. */
export function usePictures(): PictureTaker | null {
  const [taker, setTaker] = useState<PictureTaker | null>(null);
  useEffect(() => {
    const made = createPictureTaker(recordingPictures());
    setTaker(made);
    return made.dispose;
  }, []);
  return taker;
}
