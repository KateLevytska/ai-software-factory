import { Component } from '@angular/core';
import { AdminGallery } from './components/admin-gallery/admin-gallery';
import { AccountGallery } from './components/account-gallery/account-gallery';
import { AtomsGallery } from './components/atoms-gallery/atoms-gallery';
import { AuthGallery } from './components/auth-gallery/auth-gallery';
import { CardsGallery } from './components/cards-gallery/cards-gallery';
import { ChecksGallery } from './components/checks-gallery/checks-gallery';
import { ChoicesGallery } from './components/choices-gallery/choices-gallery';
import { DeskGallery } from './components/desk-gallery/desk-gallery';
import { DialogsGallery } from './components/dialogs-gallery/dialogs-gallery';
import { FieldsGallery } from './components/fields-gallery/fields-gallery';
import { FrameGallery } from './components/frame-gallery/frame-gallery';
import { HotelPageGallery } from './components/hotel-page-gallery/hotel-page-gallery';
import { InputsGallery } from './components/inputs-gallery/inputs-gallery';
import { MediaGallery } from './components/media-gallery/media-gallery';
import { MenusGallery } from './components/menus-gallery/menus-gallery';
import { OffersGallery } from './components/offers-gallery/offers-gallery';
import { ProfileGallery } from './components/profile-gallery/profile-gallery';
import { PopoversGallery } from './components/popovers-gallery/popovers-gallery';
import { SearchGallery } from './components/search-gallery/search-gallery';
import { StatesGallery } from './components/states-gallery/states-gallery';
import { TablesGallery } from './components/tables-gallery/tables-gallery';
import { DESIGN_SYSTEM_TEXT } from './models/design-system.constants';

/**
 * The gallery of the design system's shared components, in no menu (fe-design-system): per component
 * a section with its tag as the heading, then every variant and state its template draws, so the
 * design review sets it beside the designer's `components.html`.
 */
@Component({
  selector: 'ht-design-system-page',
  imports: [
    AccountGallery,
    AdminGallery,
    AtomsGallery,
    AuthGallery,
    CardsGallery,
    ChecksGallery,
    ChoicesGallery,
    DeskGallery,
    DialogsGallery,
    FieldsGallery,
    FrameGallery,
    HotelPageGallery,
    InputsGallery,
    MediaGallery,
    MenusGallery,
    OffersGallery,
    PopoversGallery,
    ProfileGallery,
    SearchGallery,
    StatesGallery,
    TablesGallery,
  ],
  templateUrl: './design-system-page.html',
  host: { class: 'flex flex-1 flex-col on-page' },
})
export class DesignSystemPage {
  protected readonly text = DESIGN_SYSTEM_TEXT;
}
