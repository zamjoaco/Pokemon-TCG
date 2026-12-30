import {
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';

/** The arena behind the board. `boardLayout` places it through CSS custom properties. */
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-arena',
  host: { 'aria-hidden': 'true' },
  styles: `
    :host,
    .frame {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    .frame {
      left: 50%;
      right: auto;
      width: var(--frame-w);
      translate: -50% 0;
      background: url('/media/arena-still.webp') var(--arena-x) var(--arena-y) / var(--arena-w) auto
        no-repeat;
    }
    /* The arena fades into the sides instead of ending in a hard edge. */
    .frame.is-wide {
      mask-image: linear-gradient(
        90deg,
        transparent,
        #000 48px,
        #000 calc(100% - 48px),
        transparent
      );
    }
    .sides {
      position: absolute;
      inset: -60px;
      background: url('/media/arena-still.webp') center / cover;
      filter: blur(22px) brightness(0.38);
    }
    video {
      position: absolute;
      left: var(--arena-x);
      top: var(--arena-y);
      width: var(--arena-w);
      max-width: none;
    }
  `,
  template: `
    @if (wide()) {
      <div class="sides"></div>
    }
    <div class="frame" [class.is-wide]="wide()">
      <!-- Not even downloaded when motion is off: the still is the background. -->
      @if (moving()) {
        <video
          #video
          src="/media/arena-loop.mp4"
          preload="auto"
          loop
          playsinline
          [muted]="true"
        ></video>
      }
    </div>
  `,
})
export class Arena {
  readonly wide = input.required<boolean>();
  /** False under reduced motion. */
  readonly moving = input.required<boolean>();
  readonly paused = model.required<boolean>();
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');

  constructor() {
    effect(() => {
      const video = this.video()?.nativeElement;
      if (!video) return;
      if (this.paused()) video.pause?.();
      // The browser can refuse autoplay: offer Play then.
      else video.play?.()?.catch(() => this.paused.set(true));
    });
  }
}
