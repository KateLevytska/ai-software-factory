import { describe, it, expect, beforeEach } from 'vitest';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PRODUCT_CONFIG } from '@core/config/product.config';
import { ListView } from '@shared/models/list-view.enum';
import { buildRoomOffer, buildRoomPage } from '@shared/testing/build-room-offer';
import { toRoomOffers } from '@shared/utils/to-room-offers.util';
import { ChangeRooms } from './change-rooms';

describe('ChangeRooms', () => {
  let fixture: ComponentFixture<ChangeRooms>;
  const offers = toRoomOffers(
    buildRoomPage([buildRoomOffer(), buildRoomOffer({ id: 'r-2', name: 'Комфорт із балконом' })]),
    PRODUCT_CONFIG.identity.locale
  ).items;

  const show = async (view: ListView, inputs: Record<string, unknown> = {}) => {
    fixture.componentRef.setInput('view', view);
    fixture.componentRef.setInput('offers', offers);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ChangeRooms] }).compileComponents();
    fixture = TestBed.createComponent(ChangeRooms);
  });

  it('F-26 AC-2: offers «Обрати» on every room, named after it, and «Обрано» on the chosen one', async () => {
    const element = await show(ListView.Loaded, { chosenId: 'r-1' });
    const buttons = [...element.querySelectorAll('button')];
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual([
      'Обрано Номер із видом на ліс',
      'Обрати Комфорт із балконом',
    ]);
    expect(buttons[1]?.textContent.trim()).toBe('Обрати');
  });

  it('F-26 AC-2: reports the room that was picked', async () => {
    const element = await show(ListView.Loaded);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe(offer => picked.push(offer.id));
    element.querySelectorAll('button')[1]?.click();
    expect(picked).toEqual(['r-2']);
  });

  it('F-26 AC-4: says the room was taken, naming it, above the rooms still free @BKG-INV-001', async () => {
    const element = await show(ListView.Loaded, { takenRoom: 'Стандарт' });
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      'Номер «Стандарт» щойно зайняли'
    );
    expect(element.querySelectorAll('article').length).toBe(2);
  });

  it('F-26 AC-2: says nothing is free, and offers a retry when the read failed', async () => {
    expect((await show(ListView.Empty)).textContent).toContain('Немає вільних номерів');
    const element = await show(ListView.Error);
    let retried = 0;
    fixture.componentInstance.retried.subscribe(() => retried++);
    element.querySelector('button')?.click();
    expect(retried).toBe(1);
  });
});
