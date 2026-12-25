import type { Answer } from './background';
import { cutBeast, type BeastId } from './bosses';
import { cutFrame, lookOf, type LookId } from './cast';
import { paintSheet, type PlaceId } from './places';
import type { AnimId } from './poses';

/** Runs in the background. Receives the name of a picture and sends it back. */
type Order =
  | ['sheet', PlaceId, number]
  | ['frame', LookId, AnimId, number, number]
  | ['beast', BeastId, string, number];

const scope = self as unknown as {
  onmessage: (e: MessageEvent<Order>) => void;
  postMessage(m: Answer, transfer: Transferable[]): void;
};

scope.onmessage = async ({ data: order }) => {
  if (order[0] === 'sheet') {
    const s = paintSheet(order[1], order[2]);
    const pixels = new Uint8ClampedArray(s.d.buffer as ArrayBuffer);
    const img = await createImageBitmap(new ImageData(pixels, s.w, s.h));
    scope.postMessage({ img }, [img]);
    return;
  }
  const cut =
    order[0] === 'beast'
      ? cutBeast(order[1], order[2], order[3])
      : cutFrame(lookOf(order[1]), order[2], order[3], order[4]);
  scope.postMessage({ cut }, [cut.d.buffer]);
};
