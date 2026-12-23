/** A face in pixels of the analyzed frame. */
export interface Face {
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
}

interface Tensor {
  data: Float32Array;
  channels: number;
  width: number;
  height: number;
}

interface Convolution {
  weight: Float32Array;
  bias: Float32Array;
}

const MODEL_BYTES = 232589;
const MIN_SCORE = 0.5;
const MAX_OVERLAP = 0.3;

const sigmoid = (value: number) => 1 / (1 + Math.exp(-value));

/**
 * Convolutions in execution order. ONNX is protobuf: ModelProto.graph = 7; GraphProto.node = 1 and
 * initializer = 5; NodeProto.input = 1 and op_type = 4; TensorProto.name = 8 and raw_data = 9.
 */
function readConvolutions(model: ArrayBuffer): Convolution[] {
  const text = new TextDecoder();
  function fields(message: Uint8Array, wanted: number) {
    const found: Uint8Array[] = [];
    let at = 0;
    function varint() {
      let value = 0;
      let scale = 1;
      let byte: number;
      do {
        byte = message[at++];
        value += (byte & 127) * scale;
        scale *= 128;
      } while (byte > 127);
      return value;
    }
    while (at < message.length) {
      const tag = varint();
      const wireType = tag & 7;
      if (wireType === 0) varint();
      else if (wireType === 2) {
        const size = varint();
        if (tag >>> 3 === wanted) found.push(message.subarray(at, at + size));
        at += size;
      } else at += wireType === 5 ? 4 : 8;
    }
    return found;
  }
  const [graph] = fields(new Uint8Array(model), 7);
  const weights = new Map(
    fields(graph, 5).map((tensor) => [
      text.decode(fields(tensor, 8)[0]),
      fields(tensor, 9)[0],
    ]),
  );
  return fields(graph, 1)
    .filter((node) => text.decode(fields(node, 4)[0]) === "Conv")
    .map((node) => {
      const [, weight, bias] = fields(node, 1).map(
        (name) =>
          new Float32Array(
            // The raw bytes are not aligned for a view of floats.
            new Uint8Array(weights.get(text.decode(name)) ?? []).buffer,
          ),
      );
      return { weight, bias };
    });
}

// Nearly all of the time goes into the next four loops. As functions of their own they are optimized
// before the first frame ends; inside the nested loops, V8 recompiles them for most of a second.
function mixRow(
  out: Float32Array,
  to: number,
  source: Float32Array,
  from: number,
  plane: number,
  weight: Float32Array,
  at: number,
  width: number,
) {
  const w0 = weight[at],
    w1 = weight[at + 1],
    w2 = weight[at + 2],
    w3 = weight[at + 3],
    w4 = weight[at + 4],
    w5 = weight[at + 5],
    w6 = weight[at + 6],
    w7 = weight[at + 7];
  const p1 = from + plane,
    p2 = p1 + plane,
    p3 = p2 + plane,
    p4 = p3 + plane,
    p5 = p4 + plane,
    p6 = p5 + plane,
    p7 = p6 + plane;
  for (let x = 0; x < width; x++)
    out[to + x] +=
      w0 * source[from + x] +
      w1 * source[p1 + x] +
      w2 * source[p2 + x] +
      w3 * source[p3 + x] +
      w4 * source[p4 + x] +
      w5 * source[p5 + x] +
      w6 * source[p6 + x] +
      w7 * source[p7 + x];
}

function blendRows(
  out: Float32Array,
  to: number,
  rows: Float32Array,
  above: number,
  row: number,
  below: number,
  weight: Float32Array,
  at: number,
  width: number,
  stride: number,
) {
  const w0 = weight[at],
    w1 = weight[at + 1],
    w2 = weight[at + 2],
    w3 = weight[at + 3],
    w4 = weight[at + 4],
    w5 = weight[at + 5],
    w6 = weight[at + 6],
    w7 = weight[at + 7],
    w8 = weight[at + 8];
  for (let x = 0, i = 0; x < width; x++, i += stride)
    out[to + x] +=
      w0 * rows[above + i] +
      w1 * rows[above + i + 1] +
      w2 * rows[above + i + 2] +
      w3 * rows[row + i] +
      w4 * rows[row + i + 1] +
      w5 * rows[row + i + 2] +
      w6 * rows[below + i] +
      w7 * rows[below + i + 1] +
      w8 * rows[below + i + 2];
}

function rectify(out: Float32Array, from: number, to: number) {
  for (let x = from; x < to; x++) if (out[x] < 0) out[x] = 0;
}

function poolRow(
  out: Float32Array,
  to: number,
  source: Float32Array,
  from: number,
  width: number,
) {
  for (
    let x = 0, p = from, q = from + 2 * width;
    x < width;
    x++, p += 2, q += 2
  ) {
    const upper = source[p] > source[p + 1] ? source[p] : source[p + 1];
    const lower = source[q] > source[q + 1] ? source[q] : source[q + 1];
    out[to + x] = upper > lower ? upper : lower;
  }
}

/** The 3x3 convolution with stride 2 that reads the frame as raw blue, green and red. */
function readFrame(
  rgba: Uint8ClampedArray,
  frameWidth: number,
  frameHeight: number,
  width: number,
  height: number,
  { weight, bias }: Convolution,
): Tensor {
  const channels = bias.length;
  const span = 2 * width + 2;
  const data = new Float32Array(channels * width * height);
  const rows = new Float32Array(9 * span);
  for (let y = 0; y < height; y++) {
    rows.fill(0);
    for (let k = 0; k < 3; k++) {
      const row = 2 * y + k - 1;
      if (row < 0 || row >= frameHeight) continue;
      for (let color = 0; color < 3; color++) {
        const to = (color * 3 + k) * span + 1;
        const from = row * frameWidth * 4 + 2 - color;
        for (let x = 0; x < frameWidth; x++) rows[to + x] = rgba[from + x * 4];
      }
    }
    for (let c = 0; c < channels; c++) {
      const out = (c * height + y) * width;
      data.fill(bias[c], out, out + width);
      for (let p = 0; p < 9; p += 3)
        blendRows(
          data,
          out,
          rows,
          p * span,
          (p + 1) * span,
          (p + 2) * span,
          weight,
          c * 27 + p * 3,
          width,
          2,
        );
      rectify(data, out, out + width);
    }
  }
  return { data, channels, width, height };
}

/** A 1x1 convolution followed by a 3x3 one per channel, keeping only three mixed rows at a time. */
function separable(
  { data: source, channels: inputs, width, height }: Tensor,
  point: Convolution,
  depth: Convolution,
  rectified: boolean,
): Tensor {
  const channels = point.bias.length;
  const plane = width * height;
  const span = width + 2;
  const data = new Float32Array(channels * plane);
  const rows = new Float32Array(3 * channels * span);
  const rowAt = (y: number, c: number) => (((y + 3) % 3) * channels + c) * span;
  function mix(y: number) {
    for (let c = 0; c < channels; c++) {
      const to = rowAt(y, c) + 1;
      rows.fill(y < height ? point.bias[c] : 0, to, to + width);
      if (y < height)
        for (let i = 0; i < inputs; i += 8)
          mixRow(
            rows,
            to,
            source,
            i * plane + y * width,
            plane,
            point.weight,
            c * inputs + i,
            width,
          );
    }
  }
  mix(0);
  for (let y = 0; y < height; y++) {
    mix(y + 1);
    for (let c = 0; c < channels; c++) {
      const out = c * plane + y * width;
      data.fill(depth.bias[c], out, out + width);
      blendRows(
        data,
        out,
        rows,
        rowAt(y - 1, c),
        rowAt(y, c),
        rowAt(y + 1, c),
        depth.weight,
        c * 9,
        width,
        1,
      );
      if (rectified) rectify(data, out, out + width);
    }
  }
  return { data, channels, width, height };
}

function pool({ data: source, channels, ...size }: Tensor): Tensor {
  const width = size.width / 2;
  const height = size.height / 2;
  const data = new Float32Array(channels * width * height);
  for (let row = 0; row < channels * height; row++)
    poolRow(data, row * width, source, 4 * row * width, width);
  return { data, channels, width, height };
}

function addUpsampled(fine: Tensor, coarse: Tensor): Tensor {
  const data = new Float32Array(fine.data);
  for (let row = 0, out = 0; row < fine.channels * fine.height; row++)
    for (let x = 0; x < fine.width; x++, out++)
      data[out] += coarse.data[(row >> 1) * coarse.width + (x >> 1)];
  return { ...fine, data };
}

function overlaps(a: Face, b: Face) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return false;
  const shared = width * height;
  return (
    shared > MAX_OVERLAP * (a.width * a.height + b.width * b.height - shared)
  );
}

/** Runs YuNet on RGBA frames. The unmodified model comes from OpenCV Zoo, see THIRD_PARTY_NOTICES.md. */
export function createFaceDetector(model: ArrayBuffer) {
  if (model.byteLength !== MODEL_BYTES)
    throw new Error("Unexpected face model");
  const convolutions = readConvolutions(model);
  return (rgba: Uint8ClampedArray, width: number, height: number): Face[] => {
    let next = 1;
    const block = (input: Tensor, rectified = true) =>
      separable(input, convolutions[next++], convolutions[next++], rectified);
    // Three halvings after the first one need sides that are multiples of 32.
    const entry = readFrame(
      rgba,
      width,
      height,
      Math.ceil(width / 32) * 16,
      Math.ceil(height / 32) * 16,
      convolutions[0],
    );
    const shallow = pool(block(entry));
    const c2 = pool(block(block(block(block(shallow)))));
    const c3 = block(block(c2));
    const c4 = block(block(pool(c3)));
    const p5 = block(block(block(pool(c4))));
    const p4 = block(addUpsampled(c4, p5));
    const p3 = block(addUpsampled(c3, p4));
    const levels = [p3, p4, p5];
    const [classes, boxes, objects] = [0, 1, 2].map(() =>
      levels.map((level) => block(level, false).data),
    );
    const hits: Face[] = [];
    levels.forEach((level, k) => {
      const stride = 8 << k;
      const cells = level.width * level.height;
      const box = boxes[k];
      for (let i = 0; i < cells; i++) {
        const score = Math.sqrt(
          sigmoid(classes[k][i]) * sigmoid(objects[k][i]),
        );
        if (score < MIN_SCORE) continue;
        const w = Math.exp(box[2 * cells + i]) * stride;
        const h = Math.exp(box[3 * cells + i]) * stride;
        hits.push({
          x: ((i % level.width) + box[i]) * stride - w / 2,
          y: (Math.floor(i / level.width) + box[cells + i]) * stride - h / 2,
          width: w,
          height: h,
          score,
        });
      }
    });
    return hits
      .sort((a, b) => b.score - a.score)
      .reduce<Face[]>(
        (kept, hit) =>
          kept.some((face) => overlaps(face, hit)) ? kept : [...kept, hit],
        [],
      );
  };
}
