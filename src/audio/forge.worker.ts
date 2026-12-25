import { forge, type Order, type Piece } from './forge';

/** Makes sounds away from the game, so that no frame has to wait for one. */
const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Order>) => void) | null;
  postMessage(piece: Piece | null, move?: Transferable[]): void;
};

scope.onmessage = (e) => {
  for (const piece of forge(e.data))
    scope.postMessage(
      piece,
      piece.sides.map((s) => s.data.buffer as ArrayBuffer),
    );
  // Ready for the next order.
  scope.postMessage(null);
};
