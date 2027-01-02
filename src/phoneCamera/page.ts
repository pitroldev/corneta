/** The page OBS opens to show the phone's picture. Without a phone it is empty, as it may be on air. */
import { createViewer } from "./viewer";

/** A development build serves the page from Vite, away from the server that has the socket. */
const host = import.meta.env.DEV
  ? (new URLSearchParams(location.search).get("host") ?? location.host)
  : location.host;
/** The same through every reconnection, so that the phone goes on with the picture it already sends. */
const peerId = crypto.randomUUID();
const secret = crypto.randomUUID();

let socket: WebSocket;
let retry = 0;
const send = (message: object) => {
  if (socket.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify(message));
};
const viewer = createViewer(document.body, (to, data) =>
  send({ t: "signal", to, data }),
);

/** OBS stays open while Corneta comes and goes, and the picture does not need Corneta once it is here. */
function connect() {
  socket = new WebSocket(`ws://${host}/ws`);
  socket.onopen = () => {
    retry = 0;
    send({ t: "join", room: "camera", role: "obs", name: "", peerId, secret });
  };
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data as string);
    if (message.t === "signal") viewer.hear(message.from, message.data);
  };
  socket.onclose = ({ wasClean }) => {
    // Corneta only says goodbye when the streamer turns the camera off or changes its code.
    if (wasClean) viewer.end();
    retry = Math.min(retry + 1, 6);
    setTimeout(connect, 400 * retry);
  };
}
connect();
