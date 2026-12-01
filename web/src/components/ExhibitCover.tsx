// Une boîte de l'exposition de Ma collection (et de la page d'un membre), de face sur son
// étagère, dans le sens de lecture et à ses vraies dimensions (lib/cases.ts : exhibitBox) :
// toutes les boîtes sont à la même échelle (styles.css : --mm), et l'étage est aussi haut que sa
// plus grande boîte.
import type { CSSProperties } from 'react';
import type { ExhibitBox } from '../lib/cases';
import type { StandIn } from '../lib/images';
import type { ReleaseImage } from '../lib/types';
import { Cover } from './Cover';

export function ExhibitCover({ box, images, title, platform, zone, standIn }: {
  box: ExhibitBox;
  images: ReleaseImage[];
  title: string;
  platform: string;
  zone?: string | null;
  standIn?: StandIn | null;
}) {
  return (
    <span className={box.format ? 'cover-slot' : 'cover-slot is-free'} style={{ ['--box-w' as string]: box.w, ['--box-h' as string]: box.h } as CSSProperties}>
      <Cover images={images} title={title} size="medium" platform={platform} zone={zone} box={box.format} standIn={standIn} />
    </span>
  );
}
