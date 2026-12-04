import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { BookingCardVariant } from '@shared/models/booking-card-variant.enum';
import { ButtonVariant } from '@shared/models/button-variant.enum';
import { AmenityListVariant } from '@shared/models/amenity-list-variant.enum';
import { HotelCardVariant } from '@shared/models/hotel-card-variant.enum';
import { BookingCard } from '@shared/ui/booking-card/booking-card';
import { Badge } from '@shared/ui/badge/badge';
import { BadgeVariant } from '@shared/models/badge-variant.enum';
import { Button } from '@shared/ui/button/button';
import { HotelCardView } from '@shared/ui/hotel-card/hotel-card';
import { Icon } from '@shared/ui/icon/icon';
import { LinkButton } from '@shared/ui/link-button/link-button';
import { AmenityList } from '@shared/ui/amenity-list/amenity-list';
import { PhotoBackdrop } from '@shared/ui/photo-backdrop/photo-backdrop';
import { RoomCard } from '@shared/ui/room-card/room-card';
import { Score } from '@shared/ui/score/score';
import {
  CARD_SAMPLE_AMENITIES,
  CARD_SAMPLE_FEATURES,
  CARD_SAMPLE_LINK,
  CARD_SAMPLE_STARS,
  CARD_SAMPLE_TEXT,
  CARD_SAMPLE_VALUES,
  HOTEL_CARD_SAMPLES,
  PHOTO_CARD_SAMPLES,
} from '../../models/card-samples.constants';
import { PHOTO_SAMPLE } from '../../models/frame-samples.constants';
import { GalleryCell } from '../gallery-cell/gallery-cell';
import { GallerySection } from '../gallery-section/gallery-section';

/**
 * The gallery of the cards: `ht-hotel-card` (the list's, with and without a score, and the mosaic's
 * with a photo and without), `ht-room-card` and `ht-booking-card` (the customer's and the desk's),
 * each on the photo backdrop the glass cards lie on.
 */
@Component({
  selector: 'ht-offers-gallery',
  imports: [
    AmenityList,
    Badge,
    BookingCard,
    Button,
    GalleryCell,
    GallerySection,
    HotelCardView,
    Icon,
    LinkButton,
    NgTemplateOutlet,
    PhotoBackdrop,
    RoomCard,
    Score,
  ],
  templateUrl: './offers-gallery.html',
  host: { class: 'contents' },
})
export class OffersGallery {
  protected readonly text = CARD_SAMPLE_TEXT;
  protected readonly values = CARD_SAMPLE_VALUES;
  protected readonly stars = CARD_SAMPLE_STARS;
  protected readonly amenities = CARD_SAMPLE_AMENITIES;
  protected readonly features = CARD_SAMPLE_FEATURES;
  protected readonly link = CARD_SAMPLE_LINK;
  protected readonly photo = PHOTO_SAMPLE;
  protected readonly hotelSamples = HOTEL_CARD_SAMPLES;
  protected readonly photoSamples = PHOTO_CARD_SAMPLES;
  protected readonly photoVariant = HotelCardVariant.Photo;
  protected readonly deskVariant = BookingCardVariant.Desk;
  protected readonly featuresVariant = AmenityListVariant.Features;
  protected readonly secondary = ButtonVariant.Secondary;
  protected readonly primary = ButtonVariant.Primary;
  protected readonly warning = BadgeVariant.Warning;
}
