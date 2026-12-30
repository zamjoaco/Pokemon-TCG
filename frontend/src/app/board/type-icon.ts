import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EnergyType } from './card-types';

const SHAPES: Record<EnergyType, string> = {
  grass:
    'M21 3C11 3 4 8 4 15c0 1.6.3 3 .9 4.3L3 21l1.6 1.4 1.9-1.9C8 21.5 9.8 22 12 22c7 0 10-8 9-19zM7 17c2-4.5 5-7 10-9-3.5 3-6 6-7.5 10z',
  fire: 'M12 2c1 4.5 7 6.5 7 12.5a7 7 0 0 1-14 0c0-3 1.2-5 3-6.5 0 2 .8 3 2 3.2C11.5 8 10.5 5 12 2z',
  water: 'M12 2s7.5 8.2 7.5 13.2a7.5 7.5 0 0 1-15 0C4.5 10.2 12 2 12 2z',
  lightning: 'M14 2 4 14h6l-1.5 8L20 9h-6.5z',
  psychic:
    'M12 4.5c5.5 0 9.5 5 10.5 7.5-1 2.5-5 7.5-10.5 7.5S2.5 14.5 1.5 12C2.5 9.5 6.5 4.5 12 4.5zm0 3a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zm0 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  fighting:
    'M4 9.5A2 2 0 0 1 8 9V6a2 2 0 0 1 4 0V5a2 2 0 0 1 4 0v2a2 2 0 0 1 4 0v7c0 5-3 8-8 8s-8-3-8-8z',
  darkness: 'M14.5 2a10 10 0 1 0 7.5 15A8.5 8.5 0 0 1 14.5 2z',
  metal: 'M12 1.5 21.5 7v10L12 22.5 2.5 17V7zm0 6.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  fairy: 'M12 1c1 7 4 10 11 11-7 1-10 4-11 11-1-7-4-10-11-11C8 11 11 8 12 1z',
  dragon:
    'M2 5c9 0 14 6 13 17C12 14 8 9 2 5zm8-3c9 1 14 8 11 17-1-8-5-13-11-17zM2 12c5 1 8 5 7 10-1.5-4-3.5-7-7-10z',
  colorless: 'M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.5 5.7 21.1l1.5-7L2 9.3l7-.8z',
};

/** Round Energy icon, labelled for screen readers. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-type-icon',
  host: { role: 'img', '[attr.aria-label]': 'type()', '[attr.data-type]': 'type()' },
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      flex: none;
      width: var(--type-size, 24px);
      height: var(--type-size, 24px);
      color: var(--type-ink);
      background: var(--type-color);
      border: 1px solid rgb(0 0 0 / 0.5);
      border-radius: 50%;
    }
    svg {
      width: 64%;
      height: 64%;
    }
  `,
  template: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path fill-rule="evenodd" [attr.d]="shape()" />
    </svg>
  `,
})
export class TypeIcon {
  readonly type = input.required<EnergyType>();
  protected readonly shape = computed(() => SHAPES[this.type()]);
}
