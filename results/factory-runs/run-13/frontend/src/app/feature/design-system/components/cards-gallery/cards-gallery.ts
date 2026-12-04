import { Component } from '@angular/core';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { CardVariant } from '@shared/models/card-variant.enum';
import { ScoreVariant } from '@shared/models/score-variant.enum';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { Card } from '@shared/ui/card/card';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { Score } from '@shared/ui/score/score';
import {
  CARD_SAMPLE_AMENITIES,
  CARD_SAMPLE_FEATURES,
  CARD_SAMPLE_TEXT,
} from '../../models/card-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/** The gallery of the content pieces: `ht-card` (canvas and glass), `ht-score` and `ht-amenity-list` in every variant. */
@Component({
  selector: 'ht-cards-gallery',
  imports: [AmenityList, Card, GalleryCell, GallerySection, PhotoBackdrop, Score],
  templateUrl: './cards-gallery.html',
  host: { class: 'contents' },
})
export class CardsGallery {
  protected readonly text = CARD_SAMPLE_TEXT;
  protected readonly defaultVariant = CardVariant.Default;
  protected readonly glass = CardVariant.Glass;
  protected readonly scoreVariants = Object.values(ScoreVariant);
  protected readonly amenityVariants = Object.values(AmenityListVariant);
  protected readonly features = AmenityListVariant.Features;
  protected readonly amenities = CARD_SAMPLE_AMENITIES;
  protected readonly roomFeatures = CARD_SAMPLE_FEATURES;
}
