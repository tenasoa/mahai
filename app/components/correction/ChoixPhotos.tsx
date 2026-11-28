import { useEffect, useRef, useState } from "react";

import { Icon } from "~/components/ui/Icon";
import { LIMITES_CORRECTION } from "~/lib/correction/correction";

/**
 * Choix des photos de la copie. Sans JavaScript : un simple champ fichier (plusieurs à la fois).
 * Avec : chaque photo est redressée et réduite en JPEG (1800 px au plus, assez pour lire
 * l'écriture), les pages s'ajoutent les unes aux autres, se retirent, et le champ envoie la
 * liste compressée (DataTransfer).
 */

const COTE_MAX = 1800;

async function compresser(f: File): Promise<File> {
  try {
    const image = await createImageBitmap(f, { imageOrientation: "from-image" });
    const echelle = Math.min(1, COTE_MAX / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * echelle);
    canvas.height = Math.round(image.height * echelle);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    if (!blob || blob.size >= f.size) return f;
    return new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return f; // format que le navigateur ne sait pas lire (HEIC…) : le serveur dira s'il l'accepte
  }
}

type Page = { fichier: File; apercu: string };

export function ChoixPhotos({ id, aideId }: { id: string; aideId: string }) {
  const champ = useRef<HTMLInputElement>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [trop, setTrop] = useState(false);

  // Le champ porte toujours la liste affichée (c'est lui que le formulaire envoie).
  useEffect(() => {
    if (!champ.current) return;
    const dt = new DataTransfer();
    for (const p of pages) dt.items.add(p.fichier);
    champ.current.files = dt.files;
  }, [pages]);

  useEffect(() => () => pages.forEach((p) => URL.revokeObjectURL(p.apercu)), []); // eslint-disable-line react-hooks/exhaustive-deps

  async function ajouter(e: React.ChangeEvent<HTMLInputElement>) {
    const nouveaux = [...(e.target.files ?? [])].filter((f) => !pages.some((p) => p.fichier === f));
    if (!nouveaux.length) return;
    setEnCours(true);
    const place = LIMITES_CORRECTION.pages - pages.length;
    setTrop(nouveaux.length > place);
    const faits = await Promise.all(nouveaux.slice(0, Math.max(0, place)).map(compresser));
    setPages((avant) => [...avant, ...faits.map((fichier) => ({ fichier, apercu: URL.createObjectURL(fichier) }))]);
    setEnCours(false);
  }

  function retirer(k: number) {
    setPages((avant) => {
      URL.revokeObjectURL(avant[k]!.apercu);
      return avant.filter((_, i) => i !== k);
    });
    setTrop(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        ref={champ}
        id={id}
        name="pages"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        required
        aria-describedby={aideId}
        onChange={ajouter}
        className="text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-soft file:px-5 file:font-bold file:text-ink hover:file:bg-line"
      />
      {enCours ? (
        <p role="status" className="text-sm text-muted">
          Préparation des photos…
        </p>
      ) : null}
      {trop ? (
        <p role="alert" className="text-sm font-medium">
          {LIMITES_CORRECTION.pages} pages au maximum : les dernières n'ont pas été ajoutées.
        </p>
      ) : null}
      {pages.length ? (
        <ol className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {pages.map((p, k) => (
            <li key={p.apercu} className="flex flex-col gap-1">
              <img src={p.apercu} alt={`Page ${k + 1}`} className="aspect-[3/4] w-full rounded-chip border-2 border-line object-cover" />
              <span className="flex items-center justify-between gap-1 text-xs">
                <span className="font-bold">Page {k + 1}</span>
                <button
                  type="button"
                  onClick={() => retirer(k)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-full px-2 text-muted hover:bg-soft hover:text-ink"
                  aria-label={`Retirer la page ${k + 1}`}
                >
                  <Icon name="erreur" size={14} />
                  Retirer
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
