import { createRequestHandler } from "react-router";

import { getDb } from "~/db/db.server";
import { effacerAnciennesPhotos } from "~/lib/correction/correction.server";

export { CorrectionCopie } from "./correction";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

export default {
  async fetch(request) {
    return requestHandler(request);
  },
  /** Chaque nuit : photos de copie de plus de 30 jours effacées. */
  async scheduled(_controller, _env, ctx) {
    ctx.waitUntil(effacerAnciennesPhotos(getDb()).then((n) => console.log("photos de copie effacées", n)));
  },
} satisfies ExportedHandler<Env>;
