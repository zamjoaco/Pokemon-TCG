import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/* UI icons from Lucide (ISC). */
const ICONS = {
  attack:
    'm13 19 6-6M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5M14.828 6.172l2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586M16 16l4 4M19 21l2-2M5 14l4 4M5 21l-2-2M7.5 16.5 4 20',
  cards:
    'M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83zM2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17',
  check: 'M20 6 9 17l-5-5',
  close: 'M18 6 6 18M6 6l12 12',
  coin: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8v8',
  droplet:
    'M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.500s-3.500-4-4-6.500c-.5 2.500-2 4.900-4 6.500S5 13 5 15a7 7 0 0 0 7 7',
  energy:
    'M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.500 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.560l9-9A1.5 1.5 0 0 0 18.500 10h-3.997a.5.5 0 0 1-.472-.667z',
  eye: 'M2.062 12.348a1 1 0 0 1 0-.696 10.750 10.750 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.750 10.750 0 0 1-19.876 0M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  flame:
    'M12 3q1 4 4 6.500t3 5.500a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.500-3-1.500-5q0-2 2.500-4',
  gear: 'M9.671 4.136a2.340 2.340 0 0 1 4.659 0 2.340 2.340 0 0 0 3.319 1.915 2.340 2.340 0 0 1 2.330 4.033 2.340 2.340 0 0 0 0 3.831 2.340 2.340 0 0 1-2.330 4.033 2.340 2.340 0 0 0-3.319 1.915 2.340 2.340 0 0 1-4.659 0 2.340 2.340 0 0 0-3.320-1.915 2.340 2.340 0 0 1-2.330-4.033 2.340 2.340 0 0 0 0-3.831A2.340 2.340 0 0 1 6.350 6.051a2.340 2.340 0 0 0 3.319-1.915M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6',
  help: 'M12 2a10 10 0 1 0 0 20a10 10 0 1 0 0-20M9.090 9a3 3 0 0 1 5.830 1c0 2-3 3-3 3M12 17h.01',
  moon: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.460.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401',
  plus: 'M5 12h14M12 5v14',
  swap: 'M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4',
};

export type IconName = keyof typeof ICONS;

/** A line icon. Decorative: the text next to it, or the label of its button, says the same. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      width: var(--icon-size, 18px);
      height: var(--icon-size, 18px);
    }
  `,
  template: `
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.25"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  protected readonly path = computed(() => ICONS[this.name()]);
}
